-- The two Vercel variables for this service are scoped to its preview branch.
-- Provision only the SHA-256 digest of that token into service_key after migration.
create schema bliss_field_preview;
revoke all on schema bliss_field_preview from public, anon, authenticated;

create table bliss_field_preview.service_key (
  singleton boolean primary key default true check (singleton),
  digest bytea not null check (octet_length(digest) = 32)
);
create table bliss_field_preview.finishers (
  rank integer primary key check (rank > 0),
  run_id uuid not null unique,
  name text not null check (char_length(name) between 1 and 32),
  message text not null check (char_length(message) between 1 and 140),
  signed_at timestamptz not null default clock_timestamp()
);
create table bliss_field_preview.rate_limits (
  sender_tag text primary key check (sender_tag ~ '^[0-9a-f]{64}$'),
  since timestamptz not null,
  writes integer not null
);
alter table bliss_field_preview.service_key enable row level security;
alter table bliss_field_preview.finishers enable row level security;
alter table bliss_field_preview.rate_limits enable row level security;
revoke all on all tables in schema bliss_field_preview from public, anon, authenticated;

create function public.bliss_finishers_preview(
  access_token text, before_rank integer default null, completion_id uuid default null,
  visitor_name text default null, visitor_message text default null, sender_tag text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  person bliss_field_preview.finishers%rowtype;
  rate bliss_field_preview.rate_limits%rowtype;
  moment timestamptz := clock_timestamp();
  rows_json jsonb;
  more integer;
  existing boolean;
begin
  if access_token is null or not exists (
    select from bliss_field_preview.service_key k
    where k.digest = extensions.digest(access_token, 'sha256')
  ) then
    raise insufficient_privilege using message = 'Board credential required';
  end if;

  if completion_id is null then
    select coalesce(jsonb_agg(to_jsonb(page) order by page.rank desc), '[]'::jsonb),
           min(page.rank)
      into rows_json, more
      from (
        select f.rank, f.name, f.message, f.signed_at as "createdAt"
        from bliss_field_preview.finishers f where before_rank is null or f.rank < before_rank
        order by f.rank desc limit 40
      ) page;
    return jsonb_build_object('entries',rows_json,
      'total',(select count(*) from bliss_field_preview.finishers),
      'nextBefore',case when more > 1 then more else null end);
  end if;

  if visitor_name is null or visitor_message is null or sender_tag is null
     or char_length(btrim(visitor_name)) not between 1 and 32
     or char_length(btrim(visitor_message)) not between 1 and 140
     or sender_tag !~ '^[0-9a-f]{64}$' then
    raise invalid_parameter_value using message = 'Invalid visitor entry';
  end if;

  -- One short transaction decides receipt, rate window and finish order. The
  -- same run can therefore be retried by concurrent devices without a duplicate.
  perform pg_advisory_xact_lock(1651272051, 10403);
  select * into person from bliss_field_preview.finishers f where f.run_id = completion_id;
  existing := found;
  if not existing then
    delete from bliss_field_preview.rate_limits l where l.since <= moment - interval '1 hour';
    select * into rate from bliss_field_preview.rate_limits l
      where l.sender_tag = bliss_finishers_preview.sender_tag;
    if found and rate.writes >= 25 then
      return jsonb_build_object('error','rate_limited');
    end if;
    insert into bliss_field_preview.rate_limits as limits(sender_tag, since, writes)
      values(sender_tag, moment, 1)
      on conflict on constraint rate_limits_pkey do update set writes = limits.writes + 1;
    insert into bliss_field_preview.finishers(rank, run_id, name, message, signed_at)
      select coalesce(max(f.rank),0) + 1, completion_id, btrim(visitor_name), btrim(visitor_message), moment
        from bliss_field_preview.finishers f
      returning * into person;
  end if;
  return jsonb_build_object('created',not existing, 'entry',
    jsonb_build_object('rank',person.rank,'name',person.name,'message',person.message,'createdAt',person.signed_at));
end;
$$;
revoke all on function public.bliss_finishers_preview(text,integer,uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.bliss_finishers_preview(text,integer,uuid,text,text,text) to anon;
