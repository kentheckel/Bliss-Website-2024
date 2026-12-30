-- Run the migration and this test in one transaction with all three objects qualified pg_temp.
-- These fixtures assume an empty database and never touch collector tables.
begin;
do $test$
declare
  item jsonb;
  t bigint:=floor(extract(epoch from now())*1000);
  r record;
begin
  if to_regclass('wikitcg_live.red_link_discovery') is distinct from to_regclass('pg_temp.red_link_discovery') then
    raise exception 'Use temporary objects for synthetic counts';
  end if;
  perform public.wikitcg_record_discovery('{"check":true}');
  assert not exists(select from wikitcg_live.red_link_discovery);
  for i in 1..20 loop
    item:=jsonb_build_object('id',gen_random_uuid(),'start',t-8*86400000,'entry',0,
      'limit',15,'route','none','clue','none','sent',false,'opened',false,'packs',3);
    perform public.wikitcg_record_discovery(item);
    if i<=4 then
      perform public.wikitcg_record_discovery(item||jsonb_build_object('entry',t-86400001,
         'route','search','clue','eighth','sent',true,'opened',true));
      perform public.wikitcg_record_discovery(item);
      perform public.wikitcg_record_discovery(item||jsonb_build_object('entry',t-86400000,'route','friend'));
    elsif i=5 then
      perform public.wikitcg_record_discovery(item||jsonb_build_object('entry',t-86400000,'route','friend'));
    end if;
  end loop;
  -- Simulate on-time arrivals eight days ago, including a non-finder.
  update wikitcg_live.red_link_discovery set observed_at=started_at,packs=5;
  select * into strict r from wikitcg_live.red_link_report(15,now()-interval '30 days');
  assert r.collections=20 and r.found=4 and r.after_week=1 and r.flips=4 and r.decision='earlier';
  assert r.routes='{"search":4}'::jsonb and r.search_leads='{"eighth":4}'::jsonb;
  update wikitcg_live.red_link_discovery set packs=1;
  assert (select decision='hold' from wikitcg_live.red_link_report(15,now()-interval '30 days'));
  update wikitcg_live.red_link_discovery set entered_at=started_at+interval '1 hour',route='friend',packs=7;
  assert (select decision='later' and by_day_one=20 from wikitcg_live.red_link_report(15,now()-interval '30 days'));
  update wikitcg_live.red_link_discovery set observed_at=now() where cohort=(item->>'id')::uuid;
  assert (select decision='observe' and collections=19 from wikitcg_live.red_link_report(15,now()-interval '30 days') where segment='mature');
  perform public.wikitcg_record_discovery(item||jsonb_build_object('id',gen_random_uuid(),'start',0,'route','friend','entry',t));
  perform public.wikitcg_record_discovery(item||jsonb_build_object('id',gen_random_uuid(),'start',t-1));
  assert (select count(*)=4 from wikitcg_live.red_link_report(15,now()-interval '30 days'));
  assert (select count(*)=0 from wikitcg_live.red_link_report(13,now()-interval '30 days') where segment='mature');
  assert (select count(*)=0 from wikitcg_live.red_link_report(15,now()-interval '3 days') where segment='mature');
end
$test$;
select segment,collections,found,decision from wikitcg_live.red_link_report(15,now()-interval '30 days');
rollback;
