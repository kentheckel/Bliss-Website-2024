create table if not exists wikitcg_live.standing_offers(
 id uuid primary key default gen_random_uuid(), buyer text not null, subject text not null, finish text not null,
 stamp text not null, amount int not null check(amount between 1 and 10000000), placed timestamptz not null default now(),
 serial text, paid int check(paid between 1 and amount), collected boolean not null default false, check((serial is null)=(paid is null))
);
alter table wikitcg_live.standing_offers enable row level security;
revoke all on wikitcg_live.standing_offers from public, anon, authenticated;
create index if not exists open_standing_offers on wikitcg_live.standing_offers(subject,finish,amount desc,placed) where serial is null;
create or replace function wikitcg_live.collector(actor text,operation text,token uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wikitcg_live as $body$
declare
 o standing_offers; p prints; effect jsonb; item jsonb; amount_due int; changed boolean:=false;
begin
 if operation='browse' then
   effect:=public.wikitcg_live_exchange(actor,operation,token,command);
   if exists(select from standing_offers where serial is null) then
     perform pg_advisory_xact_lock(587013,2627);
     for o in select * from standing_offers where serial is null order by amount desc,placed,id loop
       select * into p from prints where owner_hash like 'dealer:%' and not retired and subject=o.subject and finish=o.finish
         and ask<=o.amount and (o.stamp='' or substring(serial from 21)='z'||o.stamp)
         and (expires_at is null or expires_at>now()) order by ask,listed_at,serial limit 1 for update;
       if not found then continue;end if;
       update standing_offers set serial=p.serial,paid=p.ask where id=o.id;
       insert into credits values(p.owner_hash,p.ask) on conflict(owner_hash) do update set cents=credits.cents+excluded.cents;
       update prints set owner_hash=o.buyer,ask=null,listed_at=null where serial=p.serial;
       changed:=true;
     end loop;
     if changed then effect:=public.wikitcg_live_exchange(actor,operation,token,command);end if;
   end if;
   return effect||jsonb_build_object('offers',coalesce((select jsonb_agg(jsonb_build_object(
     'id',s.id,'subject',s.subject,'finish',s.finish,'stamp',s.stamp,'amount',s.amount,'paid',s.paid,
     'mine',coalesce(s.buyer=actor,false),'ready',s.serial is not null,'buyer',md5('profile/'||s.buyer)) order by s.placed desc)
     from standing_offers s where s.serial is null or (s.buyer=actor and not s.collected)),'[]'::jsonb));
 end if;
 if actor is null or token is null then raise exception 'Sign in to trade.';end if;
 perform pg_advisory_xact_lock(587013,2627);
 select r.result into effect from receipts r where r.owner_hash=actor and r.token=$3;
 if found then return effect;end if;
 begin
   if operation='showcase' then
     if not exists(select from showcase where owner_hash=actor and serial=command->'copies'->0->>'serial')
        and (select count(*) from showcase where owner_hash=actor)>=least(12,greatest(3,(command->>'caseSize')::int)) then
       raise exception 'Your display case is full. Complete more decks or unpin a print.';
     end if;
     return public.wikitcg_live_exchange(actor,operation,token,command);
   elsif operation='postOffer' then
     amount_due:=(command->>'ask')::int;
     if (select count(*) from standing_offers where buyer=actor and serial is null)>=coalesce((command->>'slots')::int,0) then raise exception 'No free offer slots.';end if;
     if amount_due not between 1 and 10000000 or amount_due>(command->>'balance')::bigint then raise exception 'Insufficient game cash.';end if;
     insert into standing_offers(buyer,subject,finish,stamp,amount) values(actor,command->>'subject',command->>'finish',command->>'stamp',amount_due);
     effect:=jsonb_build_object('cash',-amount_due);
   else
     select * into o from standing_offers where id=(command->>'offer')::uuid for update;
     if not found then raise exception 'Offer unavailable.';end if;
     case operation
     when 'withdrawOffer' then
       if o.buyer<>actor or o.serial is not null then raise exception 'This offer cannot be withdrawn.';end if;
       delete from standing_offers where id=o.id;
       effect:=jsonb_build_object('cash',o.amount);
     when 'fillOffer' then
       item:=command->'copies'->0;
       if o.buyer=actor or o.serial is not null or (command->>'ask')::int is distinct from o.amount or item->>'subject' is distinct from o.subject or item->>'finish' is distinct from o.finish
         or (o.stamp<>'' and substring(item->>'serial' from 21) is distinct from 'z'||o.stamp) then raise exception 'This print cannot fill that offer.';end if;
       effect:=public.wikitcg_live_exchange(actor,'list',token,command);
       if effect?'error' then return effect;end if;
       update prints set owner_hash=o.buyer,ask=null,listed_at=null where serial=item->>'serial' and owner_hash=actor;
       if not found then raise exception 'Print unavailable.';end if;
       update standing_offers set serial=item->>'serial',paid=amount where id=o.id;
       effect:=effect||jsonb_build_object('cash',o.amount);
     when 'collectOffer' then
       if o.buyer<>actor or o.serial is null or o.collected then raise exception 'No print available.';end if;
       select * into strict p from prints where serial=o.serial and owner_hash=actor;
       update standing_offers set collected=true where id=o.id;
       effect:=jsonb_build_object('cash',o.amount-o.paid,'add',jsonb_build_object('serial',p.serial,'subject',p.subject,'finish',p.finish,'grade',p.grade,'packPurchase',p.pack_purchase));
     else raise exception 'Unknown collector action.';
     end case;
   end if;
   if (effect->>'cash')::bigint+(command->>'balance')::bigint>9007199254740991 then raise exception 'Wallet limit reached.';end if;
 exception when raise_exception then effect:=jsonb_build_object('error',sqlerrm);end;
 insert into receipts values(actor,token,effect) on conflict on constraint receipts_pkey do update set result=excluded.result;
 return effect;
end $body$;
revoke all on function wikitcg_live.collector(text,text,uuid,jsonb) from public,anon,authenticated;
grant usage on schema wikitcg_live to service_role;
grant execute on function wikitcg_live.collector(text,text,uuid,jsonb) to service_role;
create or replace function public.wikitcg_live_collector(actor text,operation text,token uuid,command jsonb)
returns jsonb language sql security invoker set search_path=pg_catalog as 'select wikitcg_live.collector($1,$2,$3,$4)';
revoke all on function public.wikitcg_live_collector(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_live_collector(text,text,uuid,jsonb) to service_role;
