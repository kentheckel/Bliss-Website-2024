select pg_advisory_xact_lock(587013,2627);
set local search_path=wikitcg_live,pg_catalog;
create table bounty_catalog (
 lane smallint, rotation smallint, dealer text not null references dealers(name),
 subject text not null references market_catalog(subject), finish text not null,
 stamp text, max_grade int not null check(max_grade between 1 and 1000000),
 amount int not null check(amount>0), original_only boolean not null,
 primary key(lane,rotation)
);
insert into bounty_catalog values
(1,0,'Planetarium Gift Shop','q1615','Full Art',null,1000000,12500,false),
(2,0,'Midnight Aquarium','nautilus','Full Art','inside',100000,45000,true),
(3,0,'Puzzle Table','cube','Full Art','diamond',1000,250000,true),
(1,1,'Print Room','greatwave','Full Art','wood',1000000,16000,false),
(2,1,'Planetarium Gift Shop','aurora','Full Art','article',50000,55000,true),
(3,1,'Midnight Aquarium','coelacanth','Full Art','xray',1000,220000,true),
(1,2,'Penalty Box','curling','Full Art','ice',1000000,17500,false),
(2,2,'Darkroom Editions','discoball','Full Art','glass',75000,48000,true),
(3,2,'Clockwork Counter','orrery','Full Art','blueprint',1000,240000,true);
create table bounty_weeks(starts date primary key, unallocated int not null check(unallocated>=0));
create table collector_bounties(id uuid primary key default gen_random_uuid(),starts date references bounty_weeks, lane smallint, rotation smallint,
 reserved int not null check(reserved>=0), filled_serial text references prints(serial),unique(starts,lane),
 foreign key(lane,rotation) references bounty_catalog);
alter table bounty_catalog enable row level security;
alter table bounty_weeks enable row level security;
alter table collector_bounties enable row level security;
revoke all on bounty_catalog,bounty_weeks,collector_bounties from public,anon,authenticated;
create function refresh_bounties() returns void language plpgsql set search_path=pg_catalog,wikitcg_live as $$
declare week_start date:=date_trunc('week',now() at time zone 'UTC')::date;
 turn int:=mod((week_start-date '2026-12-07')/7,3); allocated int;
begin
 perform pg_advisory_xact_lock(587013,2627);
 insert into bounty_weeks values(week_start,310000) on conflict do nothing;
 if not found then return;end if;
 insert into collector_bounties(starts,lane,rotation,reserved) select week_start,lane,rotation,amount from bounty_catalog where rotation=turn;
 select sum(reserved) into allocated from collector_bounties where starts=week_start;
 update bounty_weeks set unallocated=unallocated-allocated where starts=week_start;
end $$;
select refresh_bounties();
select cron.schedule('wikitcg-weekly-bounties','0 0 * * 1','select wikitcg_live.refresh_bounties()');

alter function public.wikitcg_live_exchange(text,text,uuid,jsonb) rename to wikitcg_pre_bounties;
alter function public.wikitcg_pre_bounties(text,text,uuid,jsonb) set schema wikitcg_live;
do $rename$ begin
 execute replace(pg_get_functiondef('wikitcg_live.wikitcg_pre_bounties(text,text,uuid,jsonb)'::regprocedure),'wikitcg_live_exchange.token','wikitcg_pre_bounties.token');
end $rename$;
create function public.wikitcg_live_exchange(actor text,operation text,token uuid,command jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,wikitcg_live as $$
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
 select r.result into answer from receipts r where r.token=wikitcg_live_exchange.token and owner_hash=actor;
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
end $$;
revoke all on function public.wikitcg_live_exchange(text,text,uuid,jsonb),refresh_bounties() from public,anon,authenticated;
grant execute on function public.wikitcg_live_exchange(text,text,uuid,jsonb) to service_role;
do $test$
declare b collector_bounties; cmd jsonb; result jsonb; t uuid:=gen_random_uuid(); s text:=replace(gen_random_uuid()::text,'-','');
begin
 begin
 if not exists(select 1 from collector_bounties where lane=1 and rotation=0 and reserved>0 and starts=date_trunc('week',now() at time zone 'UTC')::date) then return;end if;
 select * into strict b from collector_bounties where lane=1 and rotation=0 and reserved>0 limit 1;
 cmd:=jsonb_build_object('bounty',b.id,'ask',b.reserved,'balance',0,'copies',jsonb_build_array(jsonb_build_object('serial',s,'subject','q1615','finish','Full Art','grade',675773,'packPurchase',true)));
 result:=public.wikitcg_live_exchange('bounty-test','bounty',t,cmd);
 if (result->>'cash')::int is distinct from 12500 or not result?'remove' or public.wikitcg_live_exchange('bounty-test','bounty',t,cmd) is distinct from result then raise exception 'Bounty settlement/replay failed %',result;end if;
 if (select count(*) from market_sales where serial=s and price=12500 and game_trade)<>1 then raise exception 'Missing sale';end if;
 if not public.wikitcg_live_exchange('other','bounty',gen_random_uuid(),cmd)?'error' then raise exception 'Bounty paid twice';end if;
 select * into strict b from collector_bounties where lane=3 and rotation=0 and reserved>0 limit 1;
 cmd:=cmd||jsonb_build_object('bounty',b.id,'ask',b.reserved,'copies',jsonb_build_array(jsonb_build_object('serial',left(s,20)||'zdiamond','subject','cube','finish','Full Art','grade',1000,'packPurchase',false)));
 if not public.wikitcg_live_exchange('other','bounty',gen_random_uuid(),cmd)?'error' or exists(select 1 from prints where serial=left(s,20)||'zdiamond') then raise exception 'Grade validation/rollback failed';end if;
 perform public.wikitcg_live_exchange('bounty-test','seen',gen_random_uuid(),'{"until":1}');
 raise exception using errcode='ZB002',message='Undo successful checks';
 exception when sqlstate 'ZB002' then null;end;
end $test$;
