-- Independent from the trading ledger. Never grant ownership or create a listing here.
create table wikitcg_live.registered_prints(
  fingerprint text primary key, subject text not null, finish text not null,
  suffix text not null, grade integer not null check(grade between 0 and 999999),
  holder text not null, first_profile text not null
);
create index registry_holder on wikitcg_live.registered_prints(holder);
create index registry_subject on wikitcg_live.registered_prints(subject,finish);
alter table wikitcg_live.registered_prints enable row level security;
revoke all on wikitcg_live.registered_prints from public,anon,authenticated;

create function public.wikitcg_live_registry(actor text,operation text,token uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wikitcg_live as $$
declare
  target text:=md5(command->>'serial');
  result jsonb;
begin
  if actor is null or actor='' then raise exception 'Sign in required'; end if;
  if operation='register' and jsonb_typeof(command->'copies')='array' then
    perform pg_advisory_xact_lock(hashtextextended(actor,3));
    with incoming as materialized (
      select distinct on (v->>0) md5(v->>0) as fingerprint,v->>1 as subject,v->>2 as finish,
        substr(v->>0,21) as suffix,(v->>3)::int as grade
      from jsonb_array_elements(command->'copies') v
      where v->>0 ~ '^[a-z0-9]{12,36}$' and v->>1 ~ '^[a-z0-9-]{1,64}$'
        and v->>3 ~ '^[0-9]{1,6}$'
    ), removed as (
      delete from registered_prints r where r.holder=actor and not exists
        (select from incoming i where i.fingerprint=r.fingerprint)
    )
    insert into registered_prints as r
      select i.*,actor,md5('profile/'||actor) from incoming i
      on conflict(fingerprint) do update set holder=actor where r.holder<>actor
        and exists(select from prints p where md5(p.serial)=r.fingerprint and p.owner_hash=actor);
    return '{"ok":true}'::jsonb;
  end if;
  if operation<>'population' then raise exception 'Unknown operation'; end if;
  -- A traded copy can be present in a binder and the ledger. Ledger state wins.
  with ledger as materialized (
    select md5(serial) fingerprint,substr(serial,21) suffix,grade,retired
    from prints where subject=command->>'subject' and finish=command->>'finish'
  ), population as (
    select fingerprint,suffix,grade from ledger where not retired
    union all
    select fingerprint,suffix,grade from registered_prints r
    where subject=command->>'subject' and finish=command->>'finish'
      and not exists(select from ledger l where l.fingerprint=r.fingerprint)
  )
  select jsonb_build_object(
    'grades',coalesce(jsonb_agg(jsonb_build_object('grade',grade,'suffix',suffix)),'[]'::jsonb),
    'included',coalesce(bool_or(fingerprint=target),false),
    'original',(select first_profile from registered_prints where fingerprint=target and holder=actor)
  ) into result from population;
  return result;
end $$;
revoke all on function public.wikitcg_live_registry(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_live_registry(text,text,uuid,jsonb) to service_role;
