-- Use the same service-only RPC as the rest of the market.
CREATE OR REPLACE FUNCTION public.wikitcg_live_exchange(actor text, operation text, token uuid, command jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'wikitcg_live'
AS $function$
declare
 answer jsonb; s swaps; prior swaps; p prints; shop smallint; worth integer; needed integer;
 partner text; target text; verb text:=command->>'verb'; incoming boolean;
begin
 if operation='press' and actor is null and token is null then
    return public.wikitcg_publish_issue(command);
 end if;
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
end $function$;
