-- Runs against a disposable game exchange or inside a rolled-back transaction.
do $qa$
declare buyer_key text:='qa-'||gen_random_uuid(); seller_key text:='qa-'||gen_random_uuid();
  oid uuid; token uuid:=gen_random_uuid(); print_id text:=left(replace(gen_random_uuid()::text,'-',''),20);
  result jsonb; cmd jsonb:='{"slots":1,"subject":"luna","finish":"Holographic","stamp":"","ask":3401,"balance":50000}';
begin
 result:=public.wikitcg_live_collector(buyer_key,'postOffer',token,cmd);
 assert result->>'cash'='-3401' and result=public.wikitcg_live_collector(buyer_key,'postOffer',token,cmd),'Escrow/retry';
 assert public.wikitcg_live_collector(buyer_key,'postOffer',gen_random_uuid(),cmd)?'error','Slot limit';
 select id into strict oid from wikitcg_live.standing_offers where buyer=buyer_key;
 cmd:=cmd||jsonb_build_object('offer',oid);
 assert public.wikitcg_live_collector(seller_key,'withdrawOffer',gen_random_uuid(),cmd)?'error','Owner check';
 assert public.wikitcg_live_collector(buyer_key,'withdrawOffer',gen_random_uuid(),cmd)->>'cash'='3401','Full refund';
 perform public.wikitcg_live_collector(buyer_key,'postOffer',gen_random_uuid(),cmd);
 select id into strict oid from wikitcg_live.standing_offers where buyer=buyer_key;
 cmd:=cmd||jsonb_build_object('offer',oid,'copies',jsonb_build_array(jsonb_build_object('serial',print_id,'grade',123,'finish','Holographic','subject','luna','packPurchase',false)));
 assert public.wikitcg_live_collector(buyer_key,'fillOffer',gen_random_uuid(),cmd)?'error','Self trade';
 result:=public.wikitcg_live_collector(seller_key,'fillOffer',gen_random_uuid(),cmd);
 assert result->>'cash'='3401' and result->'remove'->0->>'serial'=print_id,'Seller payment';
 assert public.wikitcg_live_collector(seller_key,'fillOffer',gen_random_uuid(),cmd)?'error','Double fill';
 result:=public.wikitcg_live_collector(buyer_key,'collectOffer',gen_random_uuid(),cmd);
 assert result->>'cash'='0' and result->'add'->>'serial'=print_id,'Print delivery';
 assert public.wikitcg_live_collector(buyer_key,'collectOffer',gen_random_uuid(),cmd)?'error','Double delivery';
 assert exists(select from wikitcg_live.market_sales where serial=print_id and price=3401),'Sale history';
 print_id:=left(replace(gen_random_uuid()::text,'-',''),20)||'zmetal';
 cmd:=cmd||'{"finish":"Full Art","stamp":"metal"}';
 insert into wikitcg_live.prints(serial,subject,finish,grade,owner_hash,ask,listed_at) values(print_id,'luna','Full Art',321,'dealer:QA',1200,now());
 perform public.wikitcg_live_collector(buyer_key,'postOffer',gen_random_uuid(),cmd);
 perform public.wikitcg_live_collector(buyer_key,'browse',null,'{}');
 select id into strict oid from wikitcg_live.standing_offers where serial=print_id;
 result:=public.wikitcg_live_collector(buyer_key,'collectOffer',gen_random_uuid(),cmd||jsonb_build_object('offer',oid));
 assert result->>'cash'='2201' and result->'add'->>'serial'=print_id,'Dealer delivery and price improvement';
 for i in 1..4 loop
   cmd:=jsonb_build_object('caseSize',3,'copies',jsonb_build_array(jsonb_build_object('serial',left(replace(gen_random_uuid()::text,'-',''),20),'grade',i,'finish','Standard','subject','luna')));
   result:=public.wikitcg_live_collector(buyer_key,'showcase',gen_random_uuid(),cmd);
   assert (result?'error')=(i=4),'Showcase capacity';
 end loop;
end $qa$;
