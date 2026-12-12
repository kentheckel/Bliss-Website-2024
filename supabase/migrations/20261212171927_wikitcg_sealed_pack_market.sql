create schema wikitcg_sealed;
revoke all on schema wikitcg_sealed from public, anon, authenticated;

create table wikitcg_sealed.stock (
  realm text not null, pack text not null, ends bigint not null,
  sold integer not null check (sold >= 0), primary key (realm, pack, ends)
);
create table wikitcg_sealed.listings (
  id uuid primary key default gen_random_uuid(), realm text not null, seller text not null,
  pack text not null, qty integer not null check (qty between 0 and 1000),
  paid integer not null check (paid between 0 and qty), unit integer not null check (unit between 1 and 10000000),
  opened timestamptz not null default now()
);
create index sealed_active on wikitcg_sealed.listings(realm,pack,unit) where qty>0;
create table wikitcg_sealed.sales (
  id bigint generated always as identity primary key, lot uuid not null references wikitcg_sealed.listings,
  realm text not null, pack text not null, unit integer not null, qty integer not null, sold_at timestamptz not null default now()
);
create index sealed_sales_pack on wikitcg_sealed.sales(realm,pack,id desc);
create table wikitcg_sealed.receipts (
  realm text not null, actor text not null, token uuid not null, result jsonb not null,
  primary key (realm,actor,token)
);
alter table wikitcg_sealed.stock enable row level security;
alter table wikitcg_sealed.listings enable row level security;
alter table wikitcg_sealed.sales enable row level security;
alter table wikitcg_sealed.receipts enable row level security;

create function public.wikitcg_pack_exchange(realm text,actor text,operation text,token uuid,command jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,wikitcg_sealed as $$
declare
  market alias for $1; person alias for $2; receipt_id alias for $4;
  lot listings; answer jsonb; offer jsonb:=command->'offer';
  sku text:=command->>'pack'; quantity integer:=(command->>'qty')::integer;
  price integer:=(command->>'unit')::integer; balance bigint:=(command->>'balance')::bigint;
  moved_paid integer; amount bigint:=0; credit bigint; expires bigint; batch_limit integer;
begin
  if market not in ('live','preview') or market is null then raise exception 'Unknown market'; end if;
  if operation='packBrowse' then
    if market='live' then select cents into credit from wikitcg_live.credits where owner_hash=person;
    else select cents into credit from wikitcg_preview.credits where owner_hash=person; end if;
    return jsonb_build_object(
      'retail',coalesce((select jsonb_agg(o||jsonb_build_object('left',(o->>'limit')::int-coalesce(s.sold,0)) order by i)
        from jsonb_array_elements(command->'offers') with ordinality as x(o,i)
        left join stock s on s.realm=market and s.pack=o->>'pack' and s.ends=(o->>'ends')::bigint),'[]'),
      'listings',coalesce((select jsonb_agg(jsonb_build_object('lot',id,'pack',pack,'unit',unit,'qty',qty,
        'mine',coalesce(seller=person,false)) order by unit,opened,id) from listings l where l.realm=market and qty>0),'[]'),
      'lastSales',coalesce((select jsonb_object_agg(t.pack,t.unit) from
        (select distinct on (s.pack) s.pack,s.unit from sales s where s.realm=market order by s.pack,s.id desc) t),'{}'),
      'proceeds',coalesce(credit,0));
  end if;
  if person is null or receipt_id is null then raise exception 'Sign in to trade packs.'; end if;
  -- Serialize the stock decrement, seller credit and durable replay result in one transaction.
  perform pg_advisory_xact_lock(587013,2627);
  select r.result into answer from receipts r where r.realm=market and r.actor=person and r.token=receipt_id;
  if found then return answer; end if;
  begin
    if sku is null or quantity is null or quantity not between 1 and 1000 or balance is null or balance<0
      then raise exception 'Review the pack and quantity.'; end if;
    if operation='packRetail' then
      batch_limit:=(offer->>'limit')::integer; expires:=(offer->>'ends')::bigint;
      if offer is null or expires is null or expires<=extract(epoch from clock_timestamp())*1000
        or (offer->>'pack') is distinct from sku or (offer->>'unit')::integer is distinct from price
        or quantity not in (1,20) or batch_limit is null or quantity>batch_limit then raise exception 'This shop offer has expired.'; end if;
      amount:=price::bigint*(case quantity when 20 then 17 else 1 end);
      if amount>balance then raise exception 'You need more game cash.'; end if;
      insert into stock values(market,sku,expires,quantity)
        on conflict on constraint stock_pkey do update set sold=stock.sold+excluded.sold
          where stock.sold+excluded.sold<=batch_limit;
      if not found then raise exception 'There are fewer packs left in this shop drop.'; end if;
      moved_paid:=quantity;
    elsif operation='packList' then
      moved_paid:=(command->>'paid')::integer;
      insert into listings(realm,seller,pack,qty,paid,unit) values(market,person,sku,quantity,moved_paid,price);
      quantity:=-quantity; moved_paid:=-moved_paid;
    elsif operation in ('packBuy','packWithdraw') then
      select * into lot from listings l where l.realm=market and l.id=(command->>'lot')::uuid for update;
      if not found or lot.pack<>sku or quantity>lot.qty then raise exception 'This quantity is no longer available.'; end if;
      moved_paid:=greatest(0,quantity-(lot.qty-lot.paid));
      if operation='packBuy' then
        if lot.seller=person or lot.unit is distinct from price then raise exception 'Review this seller and price.'; end if;
        amount:=lot.unit::bigint*quantity;
        if amount>balance then raise exception 'You need more game cash.'; end if;
        if market='live' then
          insert into wikitcg_live.credits values(lot.seller,amount) on conflict(owner_hash) do update set cents=credits.cents+excluded.cents;
        else
          insert into wikitcg_preview.credits values(lot.seller,amount) on conflict(owner_hash) do update set cents=credits.cents+excluded.cents;
        end if;
        insert into sales(lot,realm,pack,unit,qty) values(lot.id,market,sku,price,quantity);
      elsif lot.seller<>person then raise exception 'Only the seller can withdraw this listing.'; end if;
      update listings set qty=qty-quantity,paid=paid-moved_paid where id=lot.id;
      if operation='packBuy' then moved_paid:=quantity; end if;
    else raise exception 'Unknown pack trade.'; end if;
    answer:=jsonb_build_object('cash',-amount,'pack',jsonb_build_object('pack',sku,'delta',quantity,'paid',moved_paid,'at',command->'at'));
  exception when raise_exception then answer:=jsonb_build_object('error',sqlerrm); end;
  insert into receipts values(market,person,receipt_id,answer);
  return answer;
end $$;

-- Only the authenticated game gateway can submit signed inventory facts to this RPC.
revoke all on function public.wikitcg_pack_exchange(text,text,text,uuid,jsonb) from public,anon,authenticated;
grant usage on schema wikitcg_sealed,wikitcg_live,wikitcg_preview to service_role;
grant select,insert,update on wikitcg_sealed.stock,wikitcg_sealed.listings to service_role;
grant select,insert on wikitcg_sealed.receipts,wikitcg_sealed.sales to service_role;
grant usage on sequence wikitcg_sealed.sales_id_seq to service_role;
grant select,insert,update on wikitcg_live.credits,wikitcg_preview.credits to service_role;
grant execute on function public.wikitcg_pack_exchange(text,text,text,uuid,jsonb) to service_role;
