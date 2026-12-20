-- Only listed copies can change hands. The existing exchange already holds these off-save.
create table wikitcg_live.swaps(
 id uuid primary key default gen_random_uuid(), sender text not null, recipient text not null,
 wanted text not null, give text[] not null, created timestamptz not null default now(),
 expires timestamptz not null default now()+interval '24 hours', closed text,
 check(sender<>recipient and cardinality(give) between 1 and 3)
);
create index swaps_in on wikitcg_live.swaps(recipient,expires) where closed is null;
create index swaps_out on wikitcg_live.swaps(sender,expires) where closed is null;
create table wikitcg_live.swap_pickup(serial text primary key references wikitcg_live.prints, recipient text not null);
alter table wikitcg_live.swaps enable row level security;
alter table wikitcg_live.swap_pickup enable row level security;
revoke all on wikitcg_live.swaps,wikitcg_live.swap_pickup from public,anon,authenticated;

create function wikitcg_live.swap_ready(s wikitcg_live.swaps) returns boolean
language sql stable set search_path=pg_catalog,wikitcg_live as $$
 select s.closed is null and s.expires>now() and
 (select count(*) from prints p where p.serial=any(array_append(s.give,s.wanted))
 and p.ask is not null and not p.retired and p.listed_at<=s.created
 and (p.expires_at is null or p.expires_at>now())
 and p.owner_hash=case when p.serial=s.wanted then s.recipient else s.sender end)=cardinality(s.give)+1
$$;

create function wikitcg_live.swap_value(p wikitcg_live.prints,shop smallint) returns integer
language sql stable set search_path=pg_catalog,wikitcg_live as $$
 select greatest(1, floor(c.cents * condition_factor(p.grade) *
   case p.finish when 'Full Art' then 30 when 'Illustrator' then 20 when 'Holographic' then 5 else 1 end *
   case when exists(select 1 from dealer_picks d where d.dealer_id=shop and d.subject=p.subject) then 1.5 else 1 end))::integer
 from market_catalog c where c.subject=p.subject
$$;

-- Preserve the existing bounty and auction dispatch, ACLs and all older clients.
create function wikitcg_live.before_swaps(actor text, operation text, token uuid, command jsonb)
 returns jsonb language plpgsql security definer set search_path=pg_catalog,wikitcg_live as $old$

declare b collector_bounties; c bounty_catalog; p prints; answer jsonb; s text; copy jsonb;
begin
 if operation='browse' then
   if not exists(select 1 from bounty_weeks where starts=date_trunc('week',now() at time zone 'UTC')::date) then perform refresh_bounties();end if;
   return wikitcg_pre_bounties(actor,operation,token,command)||jsonb_build_object('bounties',
    coalesce((select jsonb_agg(jsonb_build_object('id',bty.id,'dealer',cat.dealer,'subject',cat.subject,'finish',cat.finish,'stamp',cat.stamp,'maxGrade',cat.max_grade,'amount',cat.amount,'originalOnly',cat.original_only,'expires',(bty.starts+7)::timestamp at time zone 'UTC','filled',bty.filled_serial is not null) order by cat.lane) from collector_bounties bty join bounty_catalog cat using(lane,rotation) where bty.starts=date_trunc('week',now() at time zone 'UTC')::date),'[]'));
 end if;
 if operation<>'bounty' then return wikitcg_pre_bounties(actor,operation,token,command);end if;
 if actor is null or token is null then raise exception 'Sign in to sell a print.';end if;
 perform pg_advisory_xact_lock(587013,2627);
 select r.result into answer from receipts r where r.token=before_swaps.token and owner_hash=actor;
 if found then return answer;end if;
 begin
 select * into b from collector_bounties where id=(command->>'bounty')::uuid for update;
 if not found or b.reserved<=0 or b.starts<>date_trunc('week',now() at time zone 'UTC')::date then raise exception 'This bounty has closed.';end if;
 select * into strict c from bounty_catalog where lane=b.lane and rotation=b.rotation;
 if (command->>'ask')::int is distinct from b.reserved then raise exception 'Review the funded price.';end if;
 if command->>'listed'='true' then
   s:=command->>'serial'; answer:=jsonb_build_object('cash',0);
 else
   copy:=command->'copies'->0; s:=copy->>'serial';
   answer:=wikitcg_live.wikitcg_live_exchange(actor,'list',token,command);
   if answer?'error' then return answer;end if;
 end if;
 select * into p from prints where serial=s and owner_hash=actor and ask is not null and not retired;
 if not found or p.subject<>c.subject or p.finish<>c.finish or p.grade>=c.max_grade
 or (c.stamp is not null and substring(p.serial from 21)<>('z'||c.stamp))
 or (c.original_only and (exists(select 1 from dealer_offers where serial=s) or exists(select 1 from market_sales where serial=s))) then raise exception 'This print does not qualify for this bounty.';end if;
 if (command->>'balance')::bigint+b.reserved>9007199254740991 then raise exception 'Wallet limit reached.';end if;
 update prints set ask=b.reserved where serial=s;
 update prints set owner_hash='dealer:'||c.dealer,ask=null,listed_at=null where serial=s;
 answer:=answer||jsonb_build_object('cash',b.reserved);
 update collector_bounties set filled_serial=s,reserved=0 where id=b.id;
 exception when raise_exception then answer:=jsonb_build_object('error',sqlerrm);end;
 insert into receipts values(actor,token,answer) on conflict on constraint receipts_pkey do update set result=excluded.result;
 return answer;
end $old$;
revoke all on function wikitcg_live.before_swaps(text,text,uuid,jsonb) from public,anon,authenticated;

create or replace function public.wikitcg_live_exchange(actor text,operation text,token uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wikitcg_live as $$
declare
 answer jsonb; s swaps; prior swaps; p prints; shop smallint; worth integer; needed integer;
 partner text; target text; verb text:=command->>'verb'; incoming boolean;
begin
 if operation='browse' and actor is not null then
   answer:=before_swaps(actor,operation,token,command);
   return answer || jsonb_build_object('swaps',coalesce((
     select jsonb_agg(jsonb_build_object('id',x.id,'incoming',x.recipient=actor,'expires',x.expires,
       'wanted',x.wanted,'give',x.give,'other',md5('profile/'||case when actor=x.sender then x.recipient else x.sender end),
       'prints',(select jsonb_agg(jsonb_build_object('serial',pr.serial,'subject',pr.subject,'grade',pr.grade,'finish',pr.finish,'ask',pr.ask,'seller',md5('profile/'||pr.owner_hash),'mine',pr.owner_hash=actor))
         from prints pr where pr.serial=any(array_append(x.give,x.wanted)))) order by x.created desc)
       from swaps x where (x.recipient=actor or x.sender=actor) and x.closed is null and x.expires>now() and swap_ready(x)),'[]'::jsonb),
     'pickups',coalesce((select jsonb_agg(jsonb_build_object('serial',pr.serial,'subject',pr.subject,'grade',pr.grade,'finish',pr.finish))
        from swap_pickup q join prints pr using(serial) where q.recipient=actor),'[]'::jsonb));
 end if;
 if operation<>'swap' then return before_swaps(actor,operation,token,command);end if;
 if actor is null or token is null then raise exception 'Sign in to trade.';end if;
 perform pg_advisory_xact_lock(587013,2627);
 select r.result into answer from receipts r where r.token=wikitcg_live_exchange.token and r.owner_hash=actor;
 if found then return answer;end if;
 begin
 answer:=jsonb_build_object('cash',0);
 if verb='collect' then
   delete from swap_pickup where serial=command->>'serial' and recipient=actor returning serial into target;
   if not found then raise exception 'This trade has already been collected.';end if;
   select * into strict p from prints where serial=target and owner_hash=actor and ask is null;
   answer:=answer||jsonb_build_object('add',jsonb_build_object('serial',p.serial,'subject',p.subject,'finish',p.finish,'grade',p.grade,'packPurchase',p.pack_purchase));
 else
   if verb in ('accept','decline','counter','withdraw') then
     select * into prior from swaps where id=(command->>'id')::uuid and closed is null and expires>now() for update;
     if not found or actor<>(case when verb='withdraw' then prior.sender else prior.recipient end)
       or not swap_ready(prior) then raise exception 'Offer unavailable. Refresh your trades.';end if;
     partner:=case when actor=prior.sender then prior.recipient else prior.sender end;
     update swaps set closed=verb where id=prior.id;
     s:=prior;
   end if;
   if verb in ('send','counter') then
     select * into p from prints where serial=command->>'wanted' and ask is not null;
     if not found or p.owner_hash=actor or md5('profile/'||p.owner_hash) is distinct from command->>'seller'
        or (verb='counter' and p.owner_hash<>partner) then raise exception 'Review the other collector’s listing.';end if;
     if (select count(*) from swaps where sender=actor and closed is null and expires>now())>=30 then raise exception 'Withdraw a pending offer first.';end if;
     partner:=p.owner_hash;
     insert into swaps(sender,recipient,wanted,give) values(actor,partner,p.serial,array(select jsonb_array_elements_text(command->'give'))) returning * into s;
     if not swap_ready(s) then raise exception 'One of these listings has closed. Refresh your trades.';end if;
     if partner like 'dealer:%' then
       select id into shop from dealers where 'dealer:'||name=partner;
       if shop is null then raise exception 'This dealer does not trade.';end if;
       needed:=greatest(p.ask,swap_value(p,null));
       select coalesce(sum(swap_value(pr,shop)),0) into worth from prints pr where pr.serial=any(s.give);
       if worth<needed then raise exception 'Dealer values your cards at % points and wants %. Try another bundle.',worth,needed;end if;
       update swaps set closed='accept' where id=s.id;
       verb:='accept';
     end if;
   elsif verb is null or verb not in ('accept','decline','withdraw') then raise exception 'Choose a trade action.';end if;
   if verb='accept' then
     -- Clear asks first so cash-sale triggers never manufacture prices or credits.
     update prints set ask=null,listed_at=null,expires_at=null where serial=any(array_append(s.give,s.wanted));
     update prints set owner_hash=case when serial=s.wanted then s.sender else s.recipient end where serial=any(array_append(s.give,s.wanted));
     insert into swap_pickup values(s.wanted,s.sender);
     if s.recipient not like 'dealer:%' then insert into swap_pickup select unnest(s.give),s.recipient;end if;
     insert into auction_notices(recipient,message) values(s.sender,'Trade accepted · Collect your card in Trades');
     if s.recipient not like 'dealer:%' then insert into auction_notices(recipient,message) values(s.recipient,'Trade complete · Collect your cards in Trades');end if;
   else
     insert into auction_notices(recipient,message) values(partner,case verb when 'decline' then 'Trade declined' when 'withdraw' then 'Trade withdrawn' when 'counter' then 'Trade counteroffer received' else 'Trade offer received' end);
   end if;
 end if;
 exception when raise_exception then answer:=jsonb_build_object('error',sqlerrm);end;
 insert into receipts values(actor,token,answer);
 return answer;
end $$;
revoke all on function wikitcg_live.swap_ready(wikitcg_live.swaps),wikitcg_live.swap_value(wikitcg_live.prints,smallint) from public,anon,authenticated;
