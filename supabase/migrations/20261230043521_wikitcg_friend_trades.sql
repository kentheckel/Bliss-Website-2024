-- Private print swaps. Never insert an ask, credit a wallet, or write to
-- another player's cloud save. Only the caller's signed hold removes/adds
-- prints. Between holds, the existing serial ledger is the escrow authority.
create table wikitcg_live.friend_offers (
  id uuid primary key default gen_random_uuid(),
  sender text not null,
  recipient text not null check (recipient <> sender),
  wanted jsonb not null,
  give jsonb not null check (jsonb_array_length(give) between 1 and 3),
  created timestamptz not null default now(),
  expires timestamptz not null default (now() + interval '24 hours'),
  closed text check (closed in ('accepted','declined','withdrawn'))
);
create index friend_offers_sender on wikitcg_live.friend_offers (sender, created desc);
create index friend_offers_recipient on wikitcg_live.friend_offers (recipient, created desc);
create table wikitcg_live.friend_pickups (
  serial text primary key references wikitcg_live.prints(serial),
  offer uuid not null references wikitcg_live.friend_offers(id),
  recipient text not null
);
create index friend_pickups_recipient on wikitcg_live.friend_pickups (recipient);
alter table wikitcg_live.friend_offers enable row level security;
alter table wikitcg_live.friend_pickups enable row level security;
revoke all on wikitcg_live.friend_offers, wikitcg_live.friend_pickups from public, anon, authenticated, service_role;

-- Ending a friendship permanently expires its open offers even if collector
-- codes are exchanged again. Senders can always recover their own escrow.
create function wikitcg_live.end_friend_offers() returns trigger
language plpgsql security definer set search_path = pg_catalog, wikitcg_live, pg_temp as $$
begin
  if old.accepted and (tg_op='DELETE' or not new.accepted) then
    update friend_offers set expires=now() where closed is null and expires>now()
      and ((sender=old.sender and recipient=old.recipient) or (sender=old.recipient and recipient=old.sender));
  end if;
  return null;
end $$;
revoke all on function wikitcg_live.end_friend_offers() from public, anon, authenticated, service_role;
create trigger friendship_ended after delete or update of accepted on wikitcg_live.friendships
for each row execute function wikitcg_live.end_friend_offers();

-- Exactly one privileged entry point in the private schema. Its caller is
-- the exchange function after checking the session and the signed save hold.
create function wikitcg_live.friend_trade_service(actor text, operation text, token uuid, command jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog, wikitcg_live, pg_temp as $$
declare
  verb text := command->>'verb';
  lot friend_offers;
  partner text;
  answer jsonb;
  card jsonb;
  wanted jsonb := command->'wanted';
  copies jsonb := command->'copies';
  serials text[];
  pending friend_pickups;
  pr prints;
begin
  if actor is null or actor !~ '^[a-f0-9]{64}$' then raise exception 'Sign in to trade.'; end if;
  if operation='friendOffers' then
    return jsonb_build_object(
      'offers', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id',o.id,'other',md5('profile/'||o.peer),'otherName',coalesce(nullif(p.name,''),'Collector '||left(md5('profile/'||o.peer),6)),
          'incoming',o.recipient=actor,'expires',o.expires,'wanted',o.wanted,'give',o.give,
          'status',coalesce(o.closed,case when o.expires<=now() then 'expired' else 'open' end))
          order by (o.closed is null) desc, o.created desc)
        from (
          select f.*,case when f.sender=actor then f.recipient else f.sender end as peer
          from friend_offers f where actor in (f.sender,f.recipient)
            and ((f.closed is null and (f.sender=actor or f.expires>now())) or f.created>now()-interval '7 days')
        ) o left join profiles p on p.owner_hash=o.peer
      ),'[]'::jsonb),
      'pickups', coalesce((
        select jsonb_agg(jsonb_build_object('subject',x.subject,'serial',x.serial,'finish',x.finish,'grade',x.grade)
                         order by x.serial)
        from friend_pickups q join prints x using (serial) where q.recipient=actor
      ),'[]'::jsonb));
  end if;
  if operation is distinct from 'friendTrade' or token is null then raise exception 'Review this trade.'; end if;

  -- Same lock as checkout, auctions and market swaps. A retried hold must
  -- return its original effect, including a rejection, even after collection.
  perform pg_advisory_xact_lock(587013,2627);
  select r.result into answer from receipts r where r.owner_hash=actor and r.token=friend_trade_service.token;
  if found then return answer; end if;
  begin
    answer:=jsonb_build_object('cash',0);
    if verb='collect' then
      delete from friend_pickups where recipient=actor and serial=command->>'serial' returning * into pending;
      if not found then raise exception 'This print is not waiting for you.'; end if;
      update prints set owner_hash=actor where serial=pending.serial and owner_hash='friend:'||pending.offer
        and ask is null and not retired returning * into pr;
      if not found then raise exception 'Print unavailable. Refresh your trades.'; end if;
      answer:=answer||jsonb_build_object('add',jsonb_build_object('serial',pr.serial,'subject',pr.subject,
        'finish',pr.finish,'grade',pr.grade,'packPurchase',pr.pack_purchase));
    else
      if verb='send' then
        select sp.owner_hash into partner from social_profiles sp
         where md5('profile/'||sp.owner_hash)=command->>'seller';
        if partner is null or actor=partner then raise exception 'Choose a friend.'; end if;
        if (select count(*) from friend_offers where sender=actor and closed is null)>=30 then
          raise exception 'Withdraw an old offer first.';
        end if;
        if jsonb_typeof(copies) is distinct from 'array' or jsonb_array_length(copies) not between 1 and 3
           or exists(select from jsonb_array_elements(copies) c where c->>'serial'=wanted->>'serial') then
          raise exception 'Offer one to three different prints.';
        end if;
      elsif verb in ('accept','decline','withdraw') then
        select * into lot from friend_offers where id=(command->>'id')::uuid and closed is null;
        if not found or actor<>(case when verb='withdraw' then lot.sender else lot.recipient end) then
          raise exception 'This offer is unavailable.';
        end if;
        partner:=case when actor=lot.sender then lot.recipient else lot.sender end;
        if verb='accept' and (lot.wanted is distinct from wanted or jsonb_array_length(copies) is distinct from 1
             or ((copies->0) - 'packPurchase') is distinct from lot.wanted) then
          raise exception 'Review the exact requested print.';
        end if;
      else raise exception 'Choose a trade action.'; end if;

      if verb in ('send','accept') then
        perform 1 from friendships f where f.accepted and
          ((f.sender=actor and f.recipient=partner) or (f.recipient=actor and f.sender=partner)) for share;
        if not found then raise exception 'Only confirmed friends can trade.'; end if;
        -- An opt-in for one physical copy cannot authorize a different
        -- edition, condition, or serial. Recheck at acceptance.
        perform 1 from social_profiles sp where sp.owner_hash=case when verb='send' then partner else actor end
          and wanted->>'serial'=any(sp.trade_serials)
          and sp.inventory @> jsonb_build_array(wanted)
          for update;
        if not found then raise exception 'Your friend is no longer offering that print.'; end if;

        if verb='send' then
          if exists(select 1 from prints x where x.serial=wanted->>'serial' and
              (x.owner_hash<>partner or x.retired or x.ask is not null or x.subject<>wanted->>'subject'
                or x.finish<>wanted->>'finish' or x.grade<>(wanted->>'grade')::int)) then
            raise exception 'This print is no longer available.';
          end if;
          insert into friend_offers(sender,recipient,wanted,give)
            values(actor,partner,wanted,(select jsonb_agg(c - 'packPurchase') from jsonb_array_elements(copies) c))
            returning * into lot;
        else
          select * into lot from friend_offers where id=(command->>'id')::uuid and closed is null
            and expires>clock_timestamp() for update;
          if not found then raise exception 'This offer has expired.'; end if;
        end if;

        -- Never call the public listings path, even temporarily. Ownership
        -- remains bound to this lot until a verified pickup releases it.
        for card in select * from jsonb_array_elements(copies) loop
          if card->>'serial' is null or card->>'serial' !~ '^[a-z0-9]{12,36}$'
             or card->>'finish' not in ('Standard','Full Art','Illustrator','Holographic')
             or exists(select from swap_pickup where serial=card->>'serial')
             or exists(select from auction_lots where serial=card->>'serial' and not delivered) then
            raise exception 'A print is already committed.';
          end if;
          insert into prints as x(serial,subject,finish,grade,owner_hash,pack_purchase)
            values(card->>'serial',card->>'subject',card->>'finish',(card->>'grade')::int,'friend:'||lot.id,
                   (card->>'packPurchase')::boolean)
            on conflict(serial) do update set owner_hash=excluded.owner_hash,expires_at=null,listed_at=null
            where x.owner_hash=actor and x.ask is null and not x.retired and x.subject=excluded.subject
              and x.finish=excluded.finish and x.grade=excluded.grade and x.pack_purchase=excluded.pack_purchase;
          if not found then raise exception 'A print is already committed. Review your collection.'; end if;
          delete from showcase where owner_hash=actor and serial=card->>'serial';
          delete from shared_cards where owner_hash=actor and serial=card->>'serial';
        end loop;
        serials:=array(select c->>'serial' from jsonb_array_elements(copies) c);
        update social_profiles sp set
          trade_serials=array(select s from unnest(sp.trade_serials) s where s<>all(serials)),
          inventory=coalesce((select jsonb_agg(i order by n) from jsonb_array_elements(sp.inventory)
                              with ordinality a(i,n) where i->>'serial'<>all(serials)),'[]'::jsonb)
          where sp.owner_hash=actor;
        -- A print sent elsewhere invalidates other pending requests. The
        -- original senders retain the right to withdraw every escrowed copy.
        update friend_offers f set expires=now() where f.recipient=actor and closed is null and id<>lot.id
          and f.wanted->>'serial'=any(serials) and expires>now();
        answer:=answer||jsonb_build_object('remove',copies);
      end if;

      if verb='send' then
        insert into auction_notices(recipient,message) values(partner,'Private offer received · Open Friends → Private trades');
      else
        update friend_offers set closed=case verb when 'accept' then 'accepted' when 'decline' then 'declined' else 'withdrawn' end
          where id=lot.id and closed is null;
        if not found then raise exception 'This offer has closed.'; end if;
        if verb='accept' then
          insert into friend_pickups values(lot.wanted->>'serial',lot.id,lot.sender);
          insert into auction_notices(recipient,message) values(actor,'Private trade complete · Collect in Friends → Private trades');
        end if;
        insert into friend_pickups(serial,offer,recipient)
          select c->>'serial',lot.id,case when verb='accept' then lot.recipient else lot.sender end
          from jsonb_array_elements(lot.give) c;
        insert into auction_notices(recipient,message) values(partner,
          case verb when 'accept' then 'Private trade accepted · Collect in Friends → Private trades'
                    when 'decline' then 'Private offer declined · Reclaim in Friends → Private trades'
                    else 'Private offer withdrawn' end);
      end if;
    end if;
  exception
    when raise_exception then answer:=jsonb_build_object('error',sqlerrm);
    when data_exception or integrity_constraint_violation then answer:=jsonb_build_object('error','Refresh and review this private trade.');
  end;
  insert into receipts(owner_hash,token,result) values(actor,token,answer);
  return answer;
end $$;
revoke all on function wikitcg_live.friend_trade_service(text,text,uuid,jsonb) from public, anon, authenticated;
grant execute on function wikitcg_live.friend_trade_service(text,text,uuid,jsonb) to service_role;

create function public.wikitcg_friend_trades(actor text, operation text, token uuid, command jsonb)
returns jsonb language sql security invoker set search_path = pg_catalog, pg_temp as $$
  select wikitcg_live.friend_trade_service(actor,operation,token,command)
$$;
revoke all on function public.wikitcg_friend_trades(text,text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.wikitcg_friend_trades(text,text,uuid,jsonb) to service_role;
