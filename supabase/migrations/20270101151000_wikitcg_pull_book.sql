-- Observed pack openings, independent of the current collector inventory.
-- Only the save service supplies copies. Day is the UTC date first recorded.
create table wikitcg_live.pull_book (
  fingerprint text primary key,
  subject text not null check (subject ~ '^[a-z0-9-]{1,64}$'),
  finish text not null check (finish in ('Standard','Holographic','Illustrator','Archive','Full Art')),
  grade integer not null check (grade between 0 and 999999),
  suffix text not null check (suffix ~ '^(z[a-z0-9]{1,15})?$'),
  day date not null default (now() at time zone 'UTC')::date
);
alter table wikitcg_live.pull_book enable row level security;
revoke all on wikitcg_live.pull_book from public,anon,authenticated,service_role;
-- Both ends of each leaderboard can use the same btree in opposite directions.
create index pull_book_grade on wikitcg_live.pull_book(grade,day,fingerprint);
create index pull_book_subject_grade on wikitcg_live.pull_book(subject,grade,day,fingerprint);

create function public.wikitcg_pull_book(actor text,operation text,token uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wikitcg_live,pg_temp as $$
declare
  chosen text:=command->>'subject';
  inserted integer;
begin
  if actor is null or actor !~ '^[a-f0-9]{64}$' then raise exception 'Sign in required'; end if;
  if operation='recordPulls' then
    if jsonb_typeof(command->'copies') is distinct from 'array' then raise exception 'Invalid copies'; end if;
    insert into pull_book(fingerprint,subject,finish,grade,suffix)
      select md5(v->>0),v->>1,v->>2,(v->>3)::integer,substr(v->>0,21)
      from jsonb_array_elements(command->'copies') v
      where case when jsonb_typeof(v)='array' then jsonb_array_length(v)=4 else false end
        and v->>0 ~ '^p[a-z0-9]{19}(z[a-z0-9]{1,15})?$'
        and jsonb_typeof(v->1)='string' and v->>1 ~ '^[a-z0-9-]{1,64}$'
        and v->>2 in ('Standard','Holographic','Illustrator','Archive','Full Art')
        and jsonb_typeof(v->3)='number' and v->>3 ~ '^[0-9]{1,6}$'
      on conflict(fingerprint) do nothing;
    get diagnostics inserted=row_count;
    return jsonb_build_object('ok',true,'inserted',inserted);
  end if;
  if operation is distinct from 'pullBook' then raise exception 'Unknown operation'; end if;
  if chosen is not null and chosen !~ '^[a-z0-9-]{1,64}$' then raise exception 'Invalid subject'; end if;

  -- Do not include fingerprints in the response, even as tiebreakers.
  return (
    with pool as not materialized (
      select * from pull_book where chosen is null or subject=chosen
    ), low as (
      select * from pool order by grade,day,fingerprint limit 100
    ), high as (
      select * from pool order by grade desc,day desc,fingerprint desc limit 100
    )
    select jsonb_build_object(
      'total',(select count(*) from pool),
      'low',coalesce((select jsonb_agg(jsonb_build_array(subject,finish,grade,suffix,day)
        order by grade,day,fingerprint) from low),'[]'),
      'high',coalesce((select jsonb_agg(jsonb_build_array(subject,finish,grade,suffix,day)
        order by grade desc,day desc,fingerprint desc) from high),'[]'))
  );
end $$;
revoke all on function public.wikitcg_pull_book(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_pull_book(text,text,uuid,jsonb) to service_role;
