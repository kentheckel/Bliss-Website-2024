-- Last twelve off the press. One server clock and one draw for the entire
-- exchange. A subject leaves the schedule permanently after its one issue.
create table wikitcg_live.twelve_issues (
  issue integer primary key check (issue between 1 and 999999),
  subject text not null unique check (subject ~ '^q[0-9]+$'),
  opens timestamptz not null,
  ends timestamptz not null check (ends-opens=interval '168 hours'),
  exclude using gist (tstzrange(opens,ends,'[)') with &&)
);
create table wikitcg_live.twelve_entries (
  issue integer references wikitcg_live.twelve_issues,
  owner_hash text check (owner_hash ~ '^[a-f0-9]{64}$'),
  -- One hidden, random draw key per account. No account can supply its key,
  -- redraw by entering again or see its rank before entries close.
  draw_key uuid not null default gen_random_uuid(),
  primary key (issue,owner_hash)
);
create index twelve_draw on wikitcg_live.twelve_entries(issue,draw_key,owner_hash);
create table wikitcg_live.twelve_impressions (
  issue integer,
  number integer check (number between 1 and 12),
  buyer text not null,
  serial text not null unique references wikitcg_live.prints(serial) deferrable initially deferred,
  wave smallint not null check (wave between 1 and 3),
  issued_at timestamptz not null,
  primary key (issue,number),
  unique (issue,buyer),
  foreign key (issue,buyer) references wikitcg_live.twelve_entries(issue,owner_hash),
  check (serial ~ ('^t'||lpad(issue::text,6,'0')||'[0-9a-f]{11}'||lpad(number::text,2,'0')||'ztwelve$'))
);
alter table wikitcg_live.twelve_issues enable row level security;
alter table wikitcg_live.twelve_entries enable row level security;
alter table wikitcg_live.twelve_impressions enable row level security;
revoke all on wikitcg_live.twelve_issues,wikitcg_live.twelve_entries,wikitcg_live.twelve_impressions
  from public,anon,authenticated,service_role;

-- The first year uses photographed world-catalog articles supported by the
-- exchange. Future calendars must append fresh subjects, never loop this one.
with start_at as (
  select date_trunc('hour',statement_timestamp()+interval '10 minutes') + interval '1 hour' as epoch
), subjects as (
  select * from unnest(array[
    'q48584','q48475','q2056552','q459173', -- Rosetta Stone, Voyager 2, Silver Swan, Challenger Deep
    'q972417','q43513','q3387426','q227467',
    'q12516','q845304','q854836','q401',
    'q80378','q192988','q1400734','q43244',
    'q3887','q34735','q42070','q313742',
    'q1063512','q161524','q43653','q134546',
    'q635','q1172965','q51','q132659',
    'q2620078','q937854','q7559','q184356',
    'q596','q211043','q179904','q128910',
    'q34221','q1811550','q8864','q239304',
    'q768575','q625161','q34201','q4526',
    'q1547342','q988689','q190804','q2111',
    'q12506','q4928259','q957543','q130832'
  ]) with ordinality s(subject,n)
)
insert into wikitcg_live.twelve_issues(issue,subject,opens,ends)
  select n,subject,epoch+(n-1)*interval '168 hours',epoch+n*interval '168 hours'
  from start_at cross join subjects;

-- An attempted first listing, private offer or auction cannot bootstrap a
-- counterfeit. AFTER INSERT preserves legitimate ON CONFLICT ownership moves.
-- The impression stays spent even if the issued card is resold or retired.
create function wikitcg_live.check_impression() returns trigger
language plpgsql security definer set search_path=pg_catalog,wikitcg_live,pg_temp as $$
begin
  if tg_op='UPDATE' then
    if (old.serial,old.subject,old.finish,old.grade,old.pack_purchase) is distinct from
       (new.serial,new.subject,new.finish,new.grade,new.pack_purchase) then
      raise exception 'A numbered print cannot be altered.';
    end if;
  elsif new.finish<>'Full Art' or new.grade<>12 or not new.pack_purchase or not exists (
    select from twelve_impressions x join twelve_issues i using(issue)
      where x.serial=new.serial and x.buyer=new.owner_hash and i.subject=new.subject
  ) then raise exception 'This numbered print was never issued.';
  end if;
  return null;
end $$;
revoke all on function wikitcg_live.check_impression() from public,anon,authenticated,service_role;
create trigger twelve_origin after insert on wikitcg_live.prints
  for each row when (substr(new.serial,21)='ztwelve') execute function wikitcg_live.check_impression();
create trigger twelve_identity after update of serial,subject,finish,grade,pack_purchase on wikitcg_live.prints
  for each row when (substr(old.serial,21)='ztwelve' or substr(new.serial,21)='ztwelve')
  execute function wikitcg_live.check_impression();

-- Population reports union the optional binder registry with the trading
-- ledger. Only record a numbered binder sighting if its real copy matches.
create function wikitcg_live.register_impression() returns trigger
language plpgsql security definer set search_path=pg_catalog,wikitcg_live,pg_temp as $$
begin
  if exists(select from twelve_impressions x join prints p using(serial)
      where x.issue=(select issue from twelve_issues where subject=new.subject)
        and md5(x.serial)=new.fingerprint and p.owner_hash=new.holder
        and p.grade=new.grade and p.finish=new.finish and not p.retired) then return new; end if;
  return null;
end $$;
revoke all on function wikitcg_live.register_impression() from public,anon,authenticated,service_role;
create trigger twelve_sighting before insert or update on wikitcg_live.registered_prints
  for each row when (new.suffix='ztwelve') execute function wikitcg_live.register_impression();

create function wikitcg_live.twelve_service(actor text,operation text,token uuid,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wikitcg_live,pg_temp as $$
declare
  run twelve_issues;
  mine twelve_impressions;
  stamp timestamptz;
  first_opens timestamptz;
  deadline timestamptz;
  phase text;
  entered boolean;
  issued integer;
  wave_no integer;
  slots integer[];
  position_no integer;
  slot_no integer;
  stamp_id text;
  answer jsonb;
  buying boolean := operation='twelveBuy';
begin
  if operation is null or operation not in ('twelveStatus','twelveEnter','twelveBuy') then
    raise exception 'Unknown press request.';
  end if;
  if (actor is null and operation<>'twelveStatus') or actor !~ '^[a-f0-9]{64}$' then
    raise exception 'Sign in to the press.';
  end if;
  if buying then
    if token is null then raise exception 'Missing signed purchase hold.'; end if;
    -- Same receipt lock as market checkout, private trades and auctions.
    perform pg_advisory_xact_lock(587013,2627);
    select r.result into answer from receipts r where r.owner_hash=actor and r.token=twelve_service.token;
    if found then return answer; end if;
  end if;
  if operation='twelveStatus' then perform pg_advisory_xact_lock_shared(587013,2639);
  else perform pg_advisory_xact_lock(587013,2639); end if;
  -- Sample after waiting. Even a request queued on the deadline cannot
  -- change a draw once another caller has seen its result.
  stamp:=clock_timestamp();
  select min(opens) into first_opens from twelve_issues;
  begin
    if command ? 'issue' then
      select * into run from twelve_issues i where i.issue=(command->>'issue')::int
        and i.opens<=greatest(stamp,first_opens);
    elsif operation='twelveStatus' then
      select * into run from twelve_issues i where i.opens<=greatest(stamp,first_opens)
        order by i.opens desc limit 1;
    end if;
    if run.issue is null then raise exception 'Refresh the press to see the current issue.'; end if;
    if operation='twelveEnter' then
      if stamp<run.opens or stamp>=run.opens+interval '48 hours' then
        raise exception 'This issue is not open for entries.';
      end if;
      insert into twelve_entries(issue,owner_hash) values(run.issue,actor) on conflict do nothing;
    end if;

    select exists(select from twelve_entries e where e.issue=run.issue and e.owner_hash=actor) into entered;
    select count(*) into issued from twelve_impressions x where x.issue=run.issue;
    select * into mine from twelve_impressions x where x.issue=run.issue and x.buyer=actor;
    slot_no:=mine.number;
    if stamp<run.opens then phase:='upcoming';deadline:=run.opens;
    elsif stamp<run.opens+interval '48 hours' then phase:='entry';deadline:=run.opens+interval '48 hours';
    elsif stamp>=run.ends then phase:='closed';
    elsif issued=12 then phase:='sold';
    else
      phase:='draw';
      wave_no:=floor(extract(epoch from stamp-run.opens)/172800)::integer;
      deadline:=least(run.ends,run.opens+(wave_no+1)*interval '48 hours');
      if entered and mine.number is null then
        -- No scheduled jobs or first-come race. Reconstruct every wave from
        -- the frozen draw order and purchases made in *earlier* waves only.
        -- Within a wave, other checkouts never move the remaining numbers.
        select r.pos into position_no from (
          select e.owner_hash,row_number() over(order by e.draw_key,e.owner_hash) pos
          from twelve_entries e where e.issue=run.issue order by e.draw_key,e.owner_hash limit 36
        ) r where r.owner_hash=actor;
        for w in 1..wave_no loop
          slots:=array(select n from generate_series(1,12) n
            where not exists(select from twelve_impressions x
              where x.issue=run.issue and x.number=n and x.wave<w) order by n);
          if position_no<=cardinality(slots) then
            if w=wave_no then slot_no:=slots[position_no]; end if;
            exit;
          end if;
          position_no:=position_no-cardinality(slots);
        end loop;
      end if;
    end if;
    if buying then
      if mine.number is not null then raise exception 'You already bought this issue.'; end if;
      if phase<>'draw' or slot_no is null then raise exception 'No number is reserved for you right now.'; end if;
      if (command->>'ask')::int is distinct from 1200 or coalesce((command->>'balance')::bigint,0)<1200 then
        raise exception 'Review the $12 price and your game balance.';
      end if;
      stamp_id:='t'||lpad(run.issue::text,6,'0')||left(replace(gen_random_uuid()::text,'-',''),11)
                   ||lpad(slot_no::text,2,'0')||'ztwelve';
      insert into twelve_impressions(issue,number,buyer,serial,wave,issued_at)
        values(run.issue,slot_no,actor,stamp_id,wave_no,stamp);
      insert into prints(serial,subject,finish,grade,owner_hash,pack_purchase)
        values(stamp_id,run.subject,'Full Art',12,actor,true);
      answer:=jsonb_build_object('cash',-1200,'add',jsonb_build_object(
        'serial',stamp_id,'subject',run.subject,'finish','Full Art','grade',12,'packPurchase',true));
    else
      answer:=jsonb_build_object(
        'issue',run.issue,'subject',run.subject,'finish','Full Art','grade',12,'price',1200,
        'firstOpens',(extract(epoch from first_opens)*1000)::bigint,
        'opens',(extract(epoch from run.opens)*1000)::bigint,
        'closes',(extract(epoch from run.opens+interval '48 hours')*1000)::bigint,
        'ends',(extract(epoch from run.ends)*1000)::bigint,
        'now',floor(extract(epoch from stamp)*1000)::bigint,
        'until',(extract(epoch from deadline)*1000)::bigint,
        'entrants',(select count(*) from twelve_entries e where e.issue=run.issue),
        'issued',issued,'entered',entered,'number',slot_no,'phase',phase,
        'purchased',mine.number is not null,'serial',mine.serial);
    end if;
  exception
    when raise_exception then answer:=jsonb_build_object('error',sqlerrm);
    when data_exception or integrity_constraint_violation then
      answer:=jsonb_build_object('error','Refresh the press and review your reservation.');
  end;
  if buying then insert into receipts(owner_hash,token,result) values(actor,token,answer); end if;
  return answer;
end $$;
revoke all on function wikitcg_live.twelve_service(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function wikitcg_live.twelve_service(text,text,uuid,jsonb) to service_role;
create function public.wikitcg_twelve(actor text,operation text,token uuid,command jsonb)
returns jsonb language sql security invoker set search_path=pg_catalog,pg_temp as $$
  select wikitcg_live.twelve_service(actor,operation,token,command)
$$;
revoke all on function public.wikitcg_twelve(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_twelve(text,text,uuid,jsonb) to service_role;
