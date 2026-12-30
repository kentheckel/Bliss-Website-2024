-- Private, rolling first-week counts. No joins to account or trading records.
create table wikitcg_live.red_link_discovery (
  cohort uuid primary key,
  started_at timestamptz,
  observed_at timestamptz not null default now(),
  draw_cap smallint not null check (draw_cap between 9 and 21),
  entered_at timestamptz,
  route text not null check (route in ('none','search','friend','note','fallback','other')),
  clue text not null check (clue in ('none','eighth','note','fallback','merchant','dealer','stamp','friend','gazette','receipt')),
  delivered boolean not null,
  flipped boolean not null,
  packs smallint not null check (packs between 0 and 1000),
  check (started_at is not null or entered_at is not null),
  check ((entered_at is null) = (route='none')),
  check (entered_at >= started_at)
);
create index red_link_observed on wikitcg_live.red_link_discovery(observed_at);
alter table wikitcg_live.red_link_discovery enable row level security;
revoke all on wikitcg_live.red_link_discovery from public, anon, authenticated, service_role;

create function public.wikitcg_record_discovery(reading jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  began timestamptz;
  entered timestamptz;
  in_week boolean;
begin
  if reading='{"check":true}'::jsonb then return; end if;
  began:=to_timestamp(nullif((reading->>'start')::bigint,0)/1000.0);
  entered:=to_timestamp(nullif((reading->>'entry')::bigint,0)/1000.0);
  -- Ignore old restores and implausible clocks. Clients may report late after offline play.
  if coalesce(began,entered) < now()-interval '63 days'
    or greatest(began,entered)>now()+interval '10 minutes' then return; end if;
  in_week:=began is null or coalesce(entered,now())<began+interval '168 hours';
  insert into wikitcg_live.red_link_discovery as prior
    (cohort,started_at,draw_cap,entered_at,route,clue,delivered,flipped,packs)
  values ((reading->>'id')::uuid,began,(reading->>'limit')::smallint,entered,
    reading->>'route',reading->>'clue',in_week and (reading->>'sent')::boolean,
    in_week and (reading->>'opened')::boolean,case when in_week then (reading->>'packs')::smallint else 0 end)
  on conflict (cohort) do update set
    entered_at=least(prior.entered_at,excluded.entered_at),
    route=case when prior.entered_at is null or excluded.entered_at<prior.entered_at then excluded.route else prior.route end,
    clue=case when prior.entered_at is null or excluded.entered_at<prior.entered_at then excluded.clue else prior.clue end,
    delivered=prior.delivered or excluded.delivered,
    flipped=prior.flipped or excluded.flipped,
    packs=greatest(prior.packs,excluded.packs)
  where prior.started_at is not distinct from excluded.started_at and prior.draw_cap=excluded.draw_cap;
  -- Trim only this measurement table, including abandoned saves.
  delete from wikitcg_live.red_link_discovery where observed_at < now()-interval '90 days';
end
$$;
revoke all on function public.wikitcg_record_discovery(jsonb) from public, anon, authenticated;
grant execute on function public.wikitcg_record_discovery(jsonb) to service_role;

-- Start at the current tuning release to avoid mixing repeated uses of one cap.
-- Mature and pending are disjoint. Offline starts arriving over 24h late, other
-- settings and pre-measurement players are reported separately and never tune.
create function wikitcg_live.red_link_report(current_cap integer, since_release timestamptz)
returns table (segment text, collections bigint, found bigint, by_day_one bigint,
  after_week bigint, three_packs bigint, inserts bigint, flips bigint,
  median_hours numeric, routes jsonb, search_leads jsonb, decision text)
language sql stable security invoker set search_path = '' as $$
with observed as (
  select *, case
    when started_at is null then 'legacy'
    when draw_cap<>current_cap or started_at<since_release then 'previous'
    when observed_at>started_at+interval '24 hours' then 'delayed'
    when started_at>now()-interval '168 hours' then 'pending'
    else 'mature' end as grp,
    entered_at is not null and (started_at is null or entered_at<started_at+interval '168 hours') as hit
  from wikitcg_live.red_link_discovery
  where coalesce(started_at,entered_at)>=now()-interval '49 days'
), totals as (
  select grp,count(*) n,count(*) filter(where hit) k,
    count(*) filter(where entered_at<started_at+interval '24 hours') early,
    count(*) filter(where entered_at is not null and not hit) late,
    count(*) filter(where packs>=3) active,
    count(*) filter(where delivered) sent,count(*) filter(where flipped) opened,
    round((percentile_cont(0.5) within group(order by extract(epoch from (entered_at-started_at))/3600)
      filter(where hit))::numeric,1) med
  from observed group by grp
), bounds as (
  -- 90% Wilson interval. Don't chase isolated visits in a small game.
  select *, (k+1.645^2/2)/(n+1.645^2) as mid,
    1.645*sqrt(k::float8*(n-k)/n+1.645^2/4)/(n+1.645^2) as margin from totals
)
select grp,n,k,early,late,active,sent,opened,med,
  coalesce((select jsonb_object_agg(route,ct) from (
    select route,count(*) ct from observed o where o.grp=b.grp and hit group by route
  ) a),'{}'::jsonb),
  coalesce((select jsonb_object_agg(clue,ct) from (
    select clue,count(*) ct from observed o where o.grp=b.grp and hit and route='search' group by clue
  ) a),'{}'::jsonb),
  case when grp<>'mature' or n<20 then 'observe'
       when mid+margin<0.60 and active*2>=n and current_cap>9 then 'earlier'
       when mid-margin>0.80 and early*5>=n*2 and current_cap<21 then 'later'
       else 'hold' end
from bounds b order by grp
$$;
revoke all on function wikitcg_live.red_link_report(integer,timestamptz) from public, anon, authenticated, service_role;
