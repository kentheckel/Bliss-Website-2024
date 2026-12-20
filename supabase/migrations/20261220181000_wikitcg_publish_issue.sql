-- Keep the date and array conversion inside Postgres. The gateway sends a JSON object.
create function public.wikitcg_publish_issue(packet jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare ids text[]; matched integer;
begin
 if jsonb_typeof(packet->'subjects') is distinct from 'array' then return jsonb_build_object('active',false);end if;
 select array_agg(value) into ids from jsonb_array_elements_text(packet->'subjects');
 matched:=public.wikitcg_issue((packet->>'publication')::date,ids);
 return jsonb_build_object('active',matched>0 and matched=cardinality(ids));
end $$;
revoke all on function public.wikitcg_publish_issue(jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_publish_issue(jsonb) to service_role;
notify pgrst, 'reload schema';
