-- Only aggregate edition statistics are public through the game gateway.
-- A print may appear in a saved binder, in escrow or both. Count it once.
create or replace function public.wikitcg_owl_ledger(actor text,operation text,token uuid,command jsonb)
returns jsonb language sql stable security definer set search_path=pg_catalog,wikitcg_live as $$
  with edition as materialized (
    select serial,md5(serial) fingerprint,retired,
      (ask is not null and (expires_at is null or expires_at>now())) listed,ask
    from prints
    where subject=command->>'subject' and finish='Full Art'
      and substr(serial,21)='z'||(command->>'edition')
  ), binder as (
    select count(*) as n from registered_prints r
    where command->>'edition'<>'twelve' and r.subject=command->>'subject' and r.finish='Full Art' and r.suffix='z'||(command->>'edition')
      and not exists (select from edition e where e.fingerprint=r.fingerprint)
  ), sales as materialized (
    select price,sold_at,id,game_trade from market_sales
    where subject=command->>'subject' and finish='Full Art'
      and substr(serial,21)='z'||(command->>'edition') and price>0
  )
  select jsonb_build_object(
    'known',(select n from binder)+count(*) filter(where not retired),
    'listed',count(*) filter(where listed and not retired),
    'lowest',min(ask) filter(where listed and not retired),
    'auctions',(select count(*) from auction_lots a join edition e using(serial)
      where not a.closed and a.ends>now() and not e.retired),
    'sales',(select count(*) from sales),
    'last',(select jsonb_build_object('price',price,'date',sold_at,'dealer',game_trade)
      from sales order by sold_at desc,id desc limit 1)
  ) from edition
$$;
revoke all on function public.wikitcg_owl_ledger(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_owl_ledger(text,text,uuid,jsonb) to service_role;
