select pg_advisory_xact_lock(587013,2627);
set local search_path=wikitcg_live,pg_catalog;
create table wikitcg_live.auction_lots(
 id uuid primary key default gen_random_uuid(), serial text references prints not null,
 seller text not null, opening int not null check(opening>0), price int not null,
 ends timestamptz not null default now()+interval '24 hours', leader text,
 closed boolean not null default false, delivered boolean not null default false
);
create unique index auction_open_serial on auction_lots(serial) where not delivered;
create table auction_bids(lot uuid references auction_lots, bidder text, maximum int not null, placed timestamptz not null default clock_timestamp(), primary key(lot,bidder));
create table auction_notices(id bigint generated always as identity primary key, recipient text not null, lot uuid references auction_lots, message text not null, seen boolean default false);
create index auction_inbox on auction_notices(recipient,id desc);
alter table auction_lots enable row level security;
alter table auction_bids enable row level security;
alter table auction_notices enable row level security;
revoke all on auction_lots,auction_bids,auction_notices from public,anon,authenticated;

create function auction_credit(person text, amount int) returns void language sql set search_path=pg_catalog,wikitcg_live as $$
 insert into credits values(person,amount) on conflict(owner_hash) do update set cents=credits.cents+excluded.cents
$$;
-- A losing proxy is refunded immediately. Only the leader's maximum remains held.
create function auction_bid(lid uuid, person text, offer int, balance bigint) returns int
language plpgsql set search_path=pg_catalog,wikitcg_live as $$
declare l auction_lots; prior int; charge int; runner int; winner text; best int;
begin
 select * into strict l from auction_lots where id=lid for update;
 if l.closed or l.ends<=clock_timestamp() or l.seller=person then raise exception 'This auction is unavailable for bidding.'; end if;
 select maximum into prior from auction_bids where lot=lid and bidder=person;
 if offer is null or offer>10000000 or offer<l.opening or offer<=coalesce(prior,0)
 or (l.leader is not null and l.leader<>person and offer<=l.price) then raise exception 'Increase your maximum bid.'; end if;
 charge:=offer-case when l.leader=person then prior else 0 end;
 if charge>balance then raise exception 'Insufficient available game cash.'; end if;
 insert into auction_bids values(lid,person,offer,clock_timestamp()) on conflict(lot,bidder) do update set maximum=excluded.maximum,placed=excluded.placed;
 select bidder,maximum into winner,best from auction_bids where lot=lid order by maximum desc,placed,bidder limit 1;
 select max(maximum) into runner from auction_bids where lot=lid and bidder<>winner;
 if winner<>person then
   charge:=0;
   insert into auction_notices(recipient,lot,message) values(person,lid,'Outbid');
 elsif l.leader is not null and l.leader<>person then
   perform auction_credit(l.leader,(select maximum from auction_bids where lot=lid and bidder=l.leader));
   insert into auction_notices(recipient,lot,message) values(l.leader,lid,'Outbid');
 end if;
 update auction_lots set leader=winner,price=least(best,greatest(opening,coalesce(runner+1,opening))),
 ends=case when person is distinct from l.leader then greatest(ends,clock_timestamp()+interval '2 minutes') else ends end where id=lid;
 return charge;
end $$;

create function auction_demand(subject_id text, edition text, float_grade int, print_id text, auction boolean, seller_key text)
returns table(dealer text, ceiling int) language sql stable set search_path=pg_catalog,wikitcg_live as $$
 select 'dealer:'||d.name,least(cr.cents,
 case when auction then 10000000 else least(400-coalesce((select sum(s.price) from market_sales s join dealers h on s.buyer=md5('profile/dealer:'||h.name) where s.game_trade and s.seller=md5('profile/'||seller_key) and s.sold_at>=date_trunc('day',now(),'UTC')),0),
 1200-coalesce((select sum(s.price) from market_sales s join dealers h on s.buyer=md5('profile/dealer:'||h.name) where s.game_trade and s.sold_at>=date_trunc('day',now(),'UTC')),0)) end,
 greatest(1,floor(c.cents*condition_factor(float_grade)*case edition when 'Full Art' then 30 when 'Illustrator' then 20 when 'Holographic' then 5 else 1 end*
 case when pref.subject is null then 0.75 else 0.95 end)))::int
 from dealers d join credits cr on cr.owner_hash='dealer:'||d.name cross join market_catalog c
 left join dealer_picks pref on pref.subject=c.subject and pref.dealer_id=d.id
 where c.subject=subject_id and (pref.subject is not null or c.cents<=d.base_ceiling or (auction and subject_id='q1615' and d.name='Planetarium Gift Shop'))
 and not exists(select 1 from dealer_offers where serial=print_id)
 and not exists(select 1 from prints p where p.owner_hash=cr.owner_hash and p.subject=subject_id and p.finish=edition and not p.retired)
$$;

create function auction_tick() returns void language plpgsql set search_path=pg_catalog,wikitcg_live as $$
declare l auction_lots; p prints; h record; debit int; high_bid int;
begin
 perform pg_advisory_xact_lock(587013,2627);
 for l in select * from auction_lots where not closed and ends<=now() order by ends loop
   if l.leader is not null then
     select maximum into high_bid from auction_bids where lot=l.id and bidder=l.leader;
     perform auction_credit(l.leader,high_bid-l.price);
     perform auction_credit(l.seller,l.price);
     update prints set owner_hash=l.leader where serial=l.serial;
     insert into market_sales(serial,subject,finish,grade,price,sold_at,game_trade,buyer,seller)
     select serial,subject,finish,grade,l.price,now(),l.seller like 'dealer:%' or l.leader like 'dealer:%',md5('profile/'||l.leader),md5('profile/'||l.seller) from prints where serial=l.serial;
     insert into auction_notices(recipient,lot,message) select bidder,l.id,case when bidder=l.leader then 'You won' else 'Auction lost' end from auction_bids where lot=l.id;
   else update prints set owner_hash=l.seller where serial=l.serial; end if;
   insert into auction_notices(recipient,lot,message) values(l.seller,l.id,case when l.leader is null then 'No bids' else 'Your card sold' end);
   update auction_lots set closed=true,delivered=coalesce(leader,seller) like 'dealer:%' where id=l.id;
 end loop;
 if not exists(select 1 from auction_lots where seller='dealer:Collectors Cabinet' and not closed) then
   select s.* into p from prints s join cabinet_editions c on c.last_serial=s.serial where c.slot=4 and s.ask is not null and s.owner_hash='dealer:Collectors Cabinet' limit 1;
   if found then
     insert into auction_lots(serial,seller,opening,price) values(p.serial,p.owner_hash,greatest(1,p.ask/4),greatest(1,p.ask/4));
     update prints set ask=null,listed_at=null,expires_at=null where serial=p.serial;
     update prints set owner_hash='auction:escrow' where serial=p.serial;
   end if;
 end if;
 for l in select * from auction_lots where not closed and seller not like 'dealer:%' and ends>now()+interval '2 minutes' loop
   select * into p from prints where serial=l.serial;
   select * into h from auction_demand(p.subject,p.finish,p.grade,p.serial,true,l.seller) d where ceiling>=l.opening and (l.leader is null or ceiling>l.price) and not exists(select 1 from auction_bids where lot=l.id and bidder=d.dealer) order by random() limit 1;
   if found then
     debit:=auction_bid(l.id,h.dealer,h.ceiling,h.ceiling);
     update credits set cents=cents-debit where owner_hash=h.dealer;
   end if;
 end loop;
end $$;
alter function public.wikitcg_live_exchange(text,text,uuid,jsonb) set schema wikitcg_live;
create function public.wikitcg_live_exchange(actor text, operation text, token uuid, command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wikitcg_live as $$
declare answer jsonb; l auction_lots; p prints; debit int; sale jsonb; lid uuid;
begin
 if operation='browse' then
   answer:=wikitcg_live.wikitcg_live_exchange(actor,operation,token,command);
   return answer||jsonb_build_object('auctions',coalesce((select jsonb_agg(jsonb_build_object(
    'id',a.id,'serial',s.serial,'subject',s.subject,'grade',s.grade,'finish',s.finish,'opening',a.opening,'price',a.price,
    'ends',a.ends,'closed',a.closed,'mine',a.seller=actor,'leading',a.leader=actor,'dealer',case when a.seller like 'dealer:%' then substr(a.seller,8) end,
    'leader',case when a.leader like 'dealer:%' then substr(a.leader,8)||' · Game dealer' when a.leader is not null then 'Collector' end,
    'collect',a.closed and not a.delivered and coalesce(a.leader,a.seller)=actor) order by a.ends)
    from auction_lots a join prints s using(serial) where not a.closed or (not a.delivered and coalesce(a.leader,a.seller)=actor)
    or (a.closed and a.ends>now()-interval '30 days' and (a.seller=actor or exists(select 1 from auction_bids where lot=a.id and bidder=actor)))),'[]'::jsonb),
    'notices',coalesce((select jsonb_agg(to_jsonb(v) order by id desc) from(select id,lot,message,seen from auction_notices where recipient=actor order by id desc limit 100)v),'[]'::jsonb));
 end if;
 if operation='interest' and actor is not null then
   return jsonb_build_object('count',(select count(*) from auction_demand(command->>'subject',command->>'finish',(command->>'grade')::int,command->>'serial',(command->>'auction')::boolean,actor) where ceiling>=(command->>'ask')::int));
 end if;
 if operation not in ('auction','bid','deliver','seen') then return wikitcg_live.wikitcg_live_exchange(actor,operation,token,command); end if;
 if actor is null or token is null then raise exception 'Sign in to trade'; end if;
 perform pg_advisory_xact_lock(587013,2627);
 select result into answer from receipts r where owner_hash=actor and r.token=wikitcg_live_exchange.token;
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
   if operation='bid' then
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
end $$;
revoke all on function public.wikitcg_live_exchange(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_live_exchange(text,text,uuid,jsonb) to service_role;
revoke all on function auction_tick(),auction_bid(uuid,text,int,bigint),auction_demand(text,text,int,text,boolean,text),auction_credit(text,int),wikitcg_live.wikitcg_live_exchange(text,text,uuid,jsonb) from public,anon,authenticated;
select cron.schedule('wikitcg-auction-settlement','* * * * *','select wikitcg_live.auction_tick()');
select wikitcg_live.auction_tick();
do $test$
declare a uuid; r jsonb; s text:=replace(gen_random_uuid()::text,'-',''); t uuid:=gen_random_uuid(); c jsonb;
begin
 begin
 c:=jsonb_build_object('ask',1,'balance',500,'copies',jsonb_build_array(jsonb_build_object('subject','cube','finish','Standard','grade',25000,'serial',s,'packPurchase',false)));
 r:=public.wikitcg_live_exchange('test/seller','auction',t,c);
 if not r?'remove' then raise exception 'Listing failed: %',r;end if;
 select id into strict a from auction_lots where serial=s;
 perform auction_tick();
 if (select leader from auction_lots where id=a) not like 'dealer:%' or (select leader from auction_lots where id=a) is null then raise exception 'Missing dealer bid';end if;
 c:=jsonb_build_object('lot',a,'balance',2000,'maximum',1900);
 t:=gen_random_uuid();
 r:=public.wikitcg_live_exchange('test/winner','bid',t,c);
 if r->>'cash'<>'-1900' or r is distinct from public.wikitcg_live_exchange('test/winner','bid',t,c) then raise exception 'Reserve or replay failed: %',r;end if;
 perform public.wikitcg_live_exchange('test/runner','bid',gen_random_uuid(),c||'{"maximum":1500}'::jsonb);
 update auction_lots set ends=now()-interval '1 minute' where id=a;
 perform auction_tick();
 if (select price from market_sales where serial=s) is distinct from 1501 or (select cents from credits where owner_hash='test/winner') is distinct from 399 then raise exception 'Settlement failed';end if;
 r:=public.wikitcg_live_exchange('test/winner','deliver',gen_random_uuid(),c);
 if r->'add'->>'serial' is distinct from s then raise exception 'Delivery failed';end if;
 if not exists(select 1 from auction_notices where recipient='test/runner' and message='Auction lost') then raise exception 'Loss notification missing';end if;
 perform public.wikitcg_live_exchange('test/winner','browse',null,'{}');
 raise exception using errcode='ZB001',message='rollback successful test';
 exception when sqlstate 'ZB001' then null; end;
end $test$;
