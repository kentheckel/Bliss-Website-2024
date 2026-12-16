-- Instant buybacks retire prints instead of transferring them. They have a
-- settled receipt with a quote per copy, but never a market_sales event.
-- Keep these summaries inside the existing authenticated actor's response.
create function wikitcg_live.collector_buybacks(who text)
returns jsonb language sql stable strict security invoker
set search_path = pg_catalog, wikitcg_live as $stats$
  with sold as materialized (
    select item->>'subject' subject, (item->>'quote')::int cents, item->>'serial' serial
    from receipts r cross join lateral jsonb_array_elements(r.result->'remove') item
    where r.owner_hash = who and (r.result->>'cash')::bigint > 0
      and r.result->'remove'->0 ? 'quote' and not (r.result ? 'error')
  )
  select jsonb_build_object(
    'cards',coalesce((select jsonb_object_agg(subject,jsonb_build_object(
      'copies',copies,'cents',cents,'best',best)) from (
      select subject,count(*) copies,sum(cents) cents,max(cents) best
      from sold group by subject
    ) by_card),'{}'::jsonb),
    -- Only the day and pack code are needed for historical pack counts.
    -- Traded prints already have a first seller in market_sales.
    'origins',coalesce((select jsonb_object_agg(stamp,n) from (
      select left(s.serial,8) stamp,count(*) n from sold s
      where s.serial ~ '^p[a-z0-9]{19}(z[a-z0-9]+)?$'
        and not exists (select 1 from market_sales m where m.serial=s.serial)
      group by left(s.serial,8)
    ) by_stamp),'{}'::jsonb)
  );
$stats$;
revoke all on function wikitcg_live.collector_buybacks(text) from public, anon, authenticated;

-- Extend only the browse projection. Preserve the deployed listing limit,
-- every existing trade branch, the function owner and all existing grants.
do $migration$
declare
  fn text := pg_get_functiondef('wikitcg_live.wikitcg_live_exchange(text,text,uuid,jsonb)'::regprocedure);
  anchor text := $a$return jsonb_build_object('listings',$a$;
begin
  if array_length(string_to_array(fn,anchor),1) <> 2 or position('collector_buybacks' in fn)>0 then
    raise exception 'Unexpected exchange browse definition';
  end if;
  execute replace(fn,anchor,$a$return jsonb_build_object('buybacks',wikitcg_live.collector_buybacks(actor),'listings',$a$);
end;
$migration$;
