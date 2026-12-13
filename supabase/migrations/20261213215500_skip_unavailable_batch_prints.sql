CREATE OR REPLACE FUNCTION wikitcg_live.wikitcg_live_exchange(actor text, operation text, token uuid, command jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'wikitcg_live'
AS $function$
declare skipped bigint[]:='{}'; position_in_batch bigint:=0; item record; pr wikitcg_live.prints%rowtype; answer jsonb; cards jsonb='[]'; p int; paid bigint=0; sale jsonb; credit bigint;
begin
 if operation in ('browse','buy') then perform refresh_market();end if;
 if operation='browse' then
 if actor is not null and command ? 'packs' then update profiles set stats=command where owner_hash=actor and stats is distinct from command; end if;
 return jsonb_build_object('listings',coalesce((select jsonb_agg(to_jsonb(l) order by l.ask,l.serial) from
   (select md5('profile/'||owner_hash) as seller,serial,subject,finish,grade,ask,listed_at,expires_at,
           case when owner_hash like 'dealer:%' then substr(owner_hash,8) end as dealer,owner_hash=actor as mine
      from ((select * from prints where ask is not null and owner_hash is distinct from actor
             and (expires_at is null or expires_at>now()) order by (owner_hash='dealer:Collectors Cabinet') desc, ask,serial limit 2000)
            union all
            select * from prints where ask is not null and owner_hash=actor) inventory) l),'[]'::jsonb),
   'floors',coalesce((select jsonb_object_agg(k,price) from(select subject||'/'||finish k,min(ask) price from prints where ask is not null and (expires_at is null or expires_at>now()) and owner_hash is distinct from actor group by subject,finish) f),'{}'::jsonb),
   'profiles',coalesce((select jsonb_object_agg(md5('profile/'||owner_hash),jsonb_build_object('name',name,'avatar',avatar,'deckPins',deck_pins,'stats',stats)) from profiles),'{}'::jsonb),'profile',md5('profile/'||actor),'showcase',coalesce((select jsonb_agg(to_jsonb(c)) from (select md5('profile/'||owner_hash) as seller,serial,subject,finish,grade from showcase) c),'[]'::jsonb),
   'sales',coalesce((select jsonb_agg(to_jsonb(s) order by s.id desc) from market_sales s),'[]'::jsonb),
   'proceeds',coalesce((select cents from credits where owner_hash=actor),0)); end if;
 if actor is null or token is null then raise exception 'Sign in to trade.'; end if;
 perform pg_advisory_xact_lock(587013,2627);
 select result into answer from receipts where owner_hash=actor and receipts.token=wikitcg_live_exchange.token;
 if found then return answer; end if;
 begin
 if operation='profile' then
 insert into profiles(owner_hash,name,avatar,deck_pins) values(actor,command->>'name',command->>'avatar',coalesce(command->'deckPins','[]'::jsonb)) on conflict(owner_hash) do update set name=excluded.name,avatar=excluded.avatar,deck_pins=excluded.deck_pins;
 answer=jsonb_build_object('cash',0);
 elsif operation='showcase' then
 sale=command->'copies'->0;
 if exists(select 1 from showcase where owner_hash=actor and serial=sale->>'serial') then
 delete from showcase where owner_hash=actor and serial=sale->>'serial';
 else
 if (select count(*) from showcase where owner_hash=actor)>=12 then raise exception 'Your showcase has 12 prints. Remove one first.';end if;
 insert into showcase values(actor,sale->>'serial',sale->>'subject',sale->>'finish',(sale->>'grade')::int);
 end if;
 answer=jsonb_build_object('cash',0);
 elsif operation in ('list','bulk','batchList') then
   if jsonb_typeof(command->'copies') is distinct from 'array' or jsonb_array_length(command->'copies') not between 1 and 5000 then raise exception 'Review the selected copies.';end if;
   for sale in select value from jsonb_array_elements(command->'copies') loop
     position_in_batch:=position_in_batch+1;
     select * into pr from prints where serial=sale->>'serial';
     if found and (pr.retired or pr.owner_hash<>actor or pr.ask is not null or pr.grade<>(sale->>'grade')::int or pr.subject<>sale->>'subject' or pr.finish<>sale->>'finish' or pr.pack_purchase<>coalesce((sale->>'packPurchase')::boolean,false)) then
       if operation='batchList' then skipped:=array_append(skipped,position_in_batch);continue;end if;
       raise exception 'This copy is already committed. Refresh your binder.';end if;
     delete from showcase where owner_hash=actor and serial=sale->>'serial';
     if operation='batchList' then
       p:=(sale->>'ask')::int;
       if p is null or p not between 1 and 10000000 then raise exception 'Invalid listing price';end if;
     elsif operation='list' then p=(command->>'ask')::int;
     else
       select min(ask) into p from prints where subject=sale->>'subject' and finish=sale->>'finish' and ask is not null and owner_hash<>actor and (expires_at is null or expires_at>now());
       p=greatest(1,least(500,least(coalesce(p,(sale->>'base')::int),(sale->>'base')::int)/4));
       if p is distinct from (sale->>'quote')::int then raise exception 'The lowest listing changed. Review the price again.';end if;
       paid=paid+p;
     end if;
     insert into prints(serial,subject,finish,grade,owner_hash,ask,listed_at,retired,pack_purchase)
     values(sale->>'serial',sale->>'subject',sale->>'finish',(sale->>'grade')::int,actor,case when operation in ('list','batchList') then p end,now(),operation='bulk',coalesce((sale->>'packPurchase')::boolean,false))
     on conflict(serial) do update set ask=excluded.ask,listed_at=now(),retired=excluded.retired;
   end loop;
   if paid>9007199254740991-(command->>'balance')::bigint then raise exception 'This sale exceeds your wallet limit.';end if;
   cards:=command->'copies';
   if cardinality(skipped)>0 then
     select coalesce(jsonb_agg(value order by ord),'[]'::jsonb) into cards from jsonb_array_elements(cards) with ordinality as selected(value,ord) where ord<>all(skipped);
   end if;
   answer=jsonb_build_object('remove',cards,'cash',paid);
 elsif operation in('buy','cancel') then
   select * into pr from prints where serial=command->>'serial' and ask is not null and (expires_at is null or expires_at>now());
   if not found then raise exception 'This listing has already closed.';end if;
   if operation='buy' then
     if pr.owner_hash=actor then raise exception 'This is your own listing.';end if;
     if pr.ask<>(command->>'ask')::int or pr.ask>(command->>'balance')::bigint then raise exception 'Review the price and your game balance.';end if;
     insert into credits values(pr.owner_hash,pr.ask) on conflict(owner_hash) do update set cents=credits.cents+excluded.cents;
     paid=-pr.ask;
   elsif pr.owner_hash<>actor then raise exception 'Only the seller can cancel this listing.'; end if;
   update prints set owner_hash=actor,ask=null,listed_at=null where serial=pr.serial;
   answer=jsonb_build_object('add',jsonb_build_object('serial',pr.serial,'subject',pr.subject,'finish',pr.finish,'grade',pr.grade,'packPurchase',pr.pack_purchase),'cash',paid);
 elsif operation='claim' then
   select cents into credit from credits where owner_hash=actor;
   if coalesce(credit,0)<1 then raise exception 'There are no proceeds to collect.';end if;
   if credit>9007199254740991-(command->>'balance')::bigint then raise exception 'Spend some game cash before collecting these proceeds.';end if;
   update credits set cents=0 where owner_hash=actor;answer=jsonb_build_object('cash',credit);
 else raise exception 'Unknown exchange action.';end if;
 exception when raise_exception then answer=jsonb_build_object('error',sqlerrm);end;
 insert into receipts values(actor,token,answer);
 return answer;
end; $function$
