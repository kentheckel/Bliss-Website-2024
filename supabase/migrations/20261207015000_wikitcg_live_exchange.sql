CREATE SCHEMA wikitcg_live;
REVOKE ALL ON SCHEMA wikitcg_live FROM PUBLIC, anon, authenticated;
CREATE TABLE wikitcg_live.prints (
  serial text PRIMARY KEY, subject text NOT NULL, finish text NOT NULL,
  grade integer NOT NULL CHECK (grade BETWEEN 0 AND 999999), owner_hash text NOT NULL,
  ask integer CHECK (ask BETWEEN 1 AND 10000000), listed_at timestamptz,
  retired boolean NOT NULL DEFAULT false, pack_purchase boolean NOT NULL DEFAULT false
);
CREATE INDEX listing_floor ON wikitcg_live.prints (subject, finish, ask) WHERE ask IS NOT NULL;
CREATE TABLE wikitcg_live.credits (owner_hash text PRIMARY KEY, cents bigint NOT NULL DEFAULT 0);
CREATE TABLE wikitcg_live.receipts (owner_hash text NOT NULL, token uuid NOT NULL, result jsonb NOT NULL, PRIMARY KEY (owner_hash, token));
ALTER TABLE wikitcg_live.prints ENABLE ROW LEVEL SECURITY;
ALTER TABLE wikitcg_live.credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE wikitcg_live.receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA wikitcg_live FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.wikitcg_live_exchange(actor text, operation text, token uuid, command jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'wikitcg_live'
AS $function$
declare item record; pr wikitcg_live.prints%rowtype; answer jsonb; cards jsonb='[]'; p int; paid bigint=0; sale jsonb; credit bigint;
begin
 if operation='browse' then return jsonb_build_object('listings',coalesce((select jsonb_agg(to_jsonb(l) order by l.ask,l.serial) from
   (select serial,subject,finish,grade,ask,owner_hash=actor as mine from prints where ask is not null order by ask,serial limit 2000) l),'[]'::jsonb),
   'floors',coalesce((select jsonb_object_agg(k,price) from(select subject||'/'||finish k,min(ask) price from prints where ask is not null and owner_hash is distinct from actor group by subject,finish) f),'{}'::jsonb),
   'proceeds',coalesce((select cents from credits where owner_hash=actor),0)); end if;
 if actor is null or token is null then raise exception 'Sign in to trade.'; end if;
 perform pg_advisory_xact_lock(587013,2627);
 select result into answer from receipts where owner_hash=actor and receipts.token=wikitcg_live_exchange.token;
 if found then return answer; end if;
 begin
 if operation in ('list','bulk') then
   if jsonb_typeof(command->'copies') is distinct from 'array' or jsonb_array_length(command->'copies') not between 1 and 5000 then raise exception 'Review the selected copies.';end if;
   for sale in select value from jsonb_array_elements(command->'copies') loop
     select * into pr from prints where serial=sale->>'serial';
     if found and (pr.retired or pr.owner_hash<>actor or pr.ask is not null or pr.grade<>(sale->>'grade')::int or pr.subject<>sale->>'subject' or pr.finish<>sale->>'finish' or pr.pack_purchase<>coalesce((sale->>'packPurchase')::boolean,false)) then raise exception 'This copy is already committed. Refresh your binder.';end if;
     if operation='list' then p=(command->>'ask')::int;
     else
       select min(ask) into p from prints where subject=sale->>'subject' and finish=sale->>'finish' and ask is not null and owner_hash<>actor;
       p=greatest(1,least(500,least(coalesce(p,(sale->>'base')::int),(sale->>'base')::int)/4));
       if p is distinct from (sale->>'quote')::int then raise exception 'The lowest listing changed. Review the price again.';end if;
       paid=paid+p;
     end if;
     insert into prints(serial,subject,finish,grade,owner_hash,ask,listed_at,retired,pack_purchase)
     values(sale->>'serial',sale->>'subject',sale->>'finish',(sale->>'grade')::int,actor,case when operation='list' then p end,now(),operation='bulk',coalesce((sale->>'packPurchase')::boolean,false))
     on conflict(serial) do update set ask=excluded.ask,listed_at=now(),retired=excluded.retired;
   end loop;
   if paid>9007199254740991-(command->>'balance')::bigint then raise exception 'This sale exceeds your wallet limit.';end if;
   answer=jsonb_build_object('remove',command->'copies','cash',paid);
 elsif operation in('buy','cancel') then
   select * into pr from prints where serial=command->>'serial' and ask is not null;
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
;
REVOKE ALL ON FUNCTION public.wikitcg_live_exchange(text,text,uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wikitcg_live_exchange(text,text,uuid,jsonb) TO service_role;
