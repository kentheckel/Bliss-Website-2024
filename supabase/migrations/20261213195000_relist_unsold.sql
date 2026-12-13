CREATE OR REPLACE FUNCTION wikitcg_live.wikitcg_pre_bounties(actor text, operation text, token uuid, command jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'wikitcg_live'
AS $function$
declare answer jsonb; l auction_lots; p prints; debit int; sale jsonb; lid uuid;
begin
 if operation='browse' then
   answer:=wikitcg_live.wikitcg_live_exchange(actor,operation,token,command);
   return answer||jsonb_build_object('auctions',coalesce((select jsonb_agg(jsonb_build_object(
    'id',a.id,'serial',s.serial,'subject',s.subject,'grade',s.grade,'finish',s.finish,'opening',a.opening,'price',a.price,
    'seller',md5('profile/'||a.seller),'ends',a.ends,'closed',a.closed,'mine',a.seller=actor,'leading',a.leader=actor,'dealer',case when a.seller like 'dealer:%' then substr(a.seller,8) end,
    'leader',case when a.leader like 'dealer:%' then substr(a.leader,8)||' · Game dealer' when a.leader is not null then 'Collector' end,
    'collect',a.closed and not a.delivered and coalesce(a.leader,a.seller)=actor) order by a.ends)
    from auction_lots a join prints s using(serial) where not a.closed or (not a.delivered and coalesce(a.leader,a.seller)=actor)
    or (a.closed and a.ends>now()-interval '30 days' and (a.seller=actor or exists(select 1 from auction_bids where lot=a.id and bidder=actor)))),'[]'::jsonb),
    'notices',coalesce((select jsonb_agg(to_jsonb(v) order by id desc) from(select id,lot,message,seen from auction_notices where recipient=actor order by id desc limit 100)v),'[]'::jsonb));
 end if;
 if operation='interest' and actor is not null then
   return jsonb_build_object('count',(select count(*) from auction_demand(command->>'subject',command->>'finish',(command->>'grade')::int,command->>'serial',(command->>'auction')::boolean,actor) where ceiling>=(command->>'ask')::int));
 end if;
 if operation not in ('auction','bid','deliver','seen','relist') then return wikitcg_live.wikitcg_live_exchange(actor,operation,token,command); end if;
 if actor is null or token is null then raise exception 'Sign in to trade'; end if;
 perform pg_advisory_xact_lock(587013,2627);
 select result into answer from receipts r where owner_hash=actor and r.token=wikitcg_pre_bounties.token;
 if found then return answer; end if;
 begin
 if operation='auction' then
   answer:=wikitcg_live.wikitcg_live_exchange(actor,'list',token,command);
   if answer ? 'error' then return answer; end if;
   sale:=command->'copies'->0;
   insert into auction_lots(serial,seller,opening,price) values(sale->>'serial',actor,(command->>'ask')::int,(command->>'ask')::int);
   update prints set ask=null,listed_at=null where serial=sale->>'serial';
   update prints set owner_hash='auction:escrow' where serial=sale->>'serial';
   return answer;
 elsif operation='seen' then
   update auction_notices set seen=true where recipient=actor and id<=(command->>'until')::bigint;
   answer:=jsonb_build_object('cash',0);
 else
   lid:=(command->>'lot')::uuid;
   select * into l from auction_lots where id=lid;
   if not found then raise exception 'Auction unavailable'; end if;
   if operation='relist' then
     if l.seller<>actor or not l.closed or l.delivered or l.leader is not null then raise exception 'Only your unclaimed unsold card can be relisted'; end if;
     debit:=(command->>'ask')::int;
     if debit is null or debit not between 1 and 10000000 then raise exception 'Invalid starting bid'; end if;
     update prints set owner_hash='auction:escrow' where serial=l.serial and owner_hash=actor and ask is null and not retired;
     if not found then raise exception 'Print unavailable'; end if;
     update auction_lots set delivered=true where id=lid;
     insert into auction_lots(serial,seller,opening,price) values(l.serial,actor,debit,debit);
     answer:=jsonb_build_object('cash',0);
   elsif operation='bid' then
     debit:=auction_bid(lid,actor,(command->>'maximum')::int,(command->>'balance')::bigint);
     answer:=jsonb_build_object('cash',-debit);
   else
     if not l.closed or l.delivered or coalesce(l.leader,l.seller)<>actor then raise exception 'No print ready to collect'; end if;
     select * into strict p from prints where serial=l.serial;
     update auction_lots set delivered=true where id=lid;
     answer:=jsonb_build_object('cash',0,'add',jsonb_build_object('serial',p.serial,'subject',p.subject,'finish',p.finish,'grade',p.grade,'packPurchase',p.pack_purchase));
   end if;
 end if;
 exception when raise_exception then answer:=jsonb_build_object('error',sqlerrm); end;
 insert into receipts values(actor,token,answer);
 return answer;
end $function$
