-- Transport only. The existing service still owns all authorization, revision
-- checks, privacy filtering, projections and writes. No table or ledger changes.
create or replace function public.wikitcg_social_wire(actor text, operation text, command jsonb)
returns jsonb language plpgsql security invoker set search_path = pg_catalog, pg_temp as $$
declare
  snap jsonb := command->'snapshot';
  valid boolean;
  expanded jsonb;
  profile jsonb;
  inventory jsonb;
  trades jsonb;
  packed jsonb;
  offers jsonb;
begin
  if snap ? 'rowsV1' then
    -- [subject, finish, serial, grade, eligible]. Every projected print is held.
    -- Preserve inventory order, including duplicate subjects and their grades.
    select bool_and(jsonb_array_length(c)=5 and jsonb_typeof(c->0)='string'
      and jsonb_typeof(c->1)='string' and jsonb_typeof(c->2)='string'
      and jsonb_typeof(c->3)='number' and jsonb_typeof(c->4)='boolean'),
      jsonb_build_object(
        'inventory', jsonb_agg(jsonb_build_object('subject',c->0,'finish',c->1,
          'serial',c->2,'grade',c->3) order by n),
        'held', jsonb_agg(c->2 order by n),
        'eligible', coalesce(jsonb_agg(c->2 order by n) filter (where c->4='true'::jsonb),'[]'))
      into valid, expanded
      from jsonb_array_elements(snap->'rowsV1') with ordinality as items(c,n);
    if valid is not true then raise exception 'Invalid Friends projection'; end if;
    command := jsonb_set(command,'{snapshot}',(snap-'rowsV1')||expanded);
  end if;

  profile := public.wikitcg_social(actor,operation,command);
  if operation <> 'profile' or profile ? 'error' then return profile; end if;

  -- Only use the authorized result. A hidden collection must stay null, even
  -- for a friend who may see a long list of individually offered prints.
  inventory := nullif(profile->'collection','null'::jsonb);
  trades := profile->'forTrade';
  if coalesce(jsonb_array_length(inventory),0)+jsonb_array_length(trades)<12000 then
    return profile;
  end if;
  if inventory is not null then
    select coalesce(jsonb_agg(jsonb_build_array(c->'subject',c->'finish',c->'serial',c->'grade')
      order by n),'[]') into packed from jsonb_array_elements(inventory) with ordinality as items(c,n);
  end if;
  -- Reuse an exact match by its one-based position. With sharing off, the
  -- same query emits literal tuples solely for the permitted offers.
  select coalesce(jsonb_agg(case when i.n is not null then to_jsonb(i.n)
    else jsonb_build_array(t.c->'subject',t.c->'finish',t.c->'serial',t.c->'grade') end
    order by t.n),'[]') into offers
    from jsonb_array_elements(trades) with ordinality as t(c,n)
    left join jsonb_array_elements(inventory) with ordinality as i(c,n) on i.c=t.c;
  return (profile-'collection'-'forTrade')||jsonb_build_object('printsV1',
    jsonb_build_object('collection',packed,'forTrade',offers));
end $$;
revoke all on function public.wikitcg_social_wire(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.wikitcg_social_wire(text,text,jsonb) to service_role;
