create table wikitcg_live.headlines (
  subject text primary key references wikitcg_live.market_catalog(subject), issue date not null
);
alter table wikitcg_live.headlines enable row level security;
revoke all on wikitcg_live.headlines from anon,authenticated,public;
create function public.wikitcg_issue(publication date, subjects text[]) returns integer
language plpgsql security definer set search_path=pg_catalog,wikitcg_live as $$
declare today date:=(now() at time zone 'UTC')::date;
begin
  if publication is null or publication not between today-3 and today-1 or
    coalesce(cardinality(subjects),0) not between 1 and 12 then return 0; end if;
  perform pg_advisory_xact_lock(587013,2627);
  if exists(select 1 from headlines where issue>publication) then return 0;end if;
  if not exists(select 1 from headlines where issue=publication) then
    delete from headlines;
    insert into headlines select subject,publication from market_catalog where subject=any(subjects);
  end if;
  return (select count(*) from headlines where subject=any(subjects));
end $$;
revoke all on function public.wikitcg_issue(date,text[]) from public,anon,authenticated;
grant execute on function public.wikitcg_issue(date,text[]) to service_role;

CREATE OR REPLACE FUNCTION wikitcg_live.refresh_market()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'wikitcg_live'
AS $function$
declare
  tick bigint := floor(extract(epoch from now()) / 300);
  day_start timestamptz := date_trunc('day', now(), 'UTC');
  initial_stock boolean;
  d dealers%rowtype;
  dealer_key text;
  stock_count int;
  batch int;
  purchases integer := 0;
  market_allowance bigint;
  spending_limit bigint;
  listing prints%rowtype;
begin
  if exists (select 1 from market_clock where slot = tick) then return; end if;
  perform pg_advisory_xact_lock(587013, 2627); -- shared with player checkout and withdrawals
  insert into market_clock values (tick) on conflict do nothing;
  if not found then return; end if;
  initial_stock := not exists (select 1 from dealer_offers);

  update prints set ask = null, retired = true
  where owner_hash like 'dealer:%' and ask is not null and expires_at <= now();
  update prints s set ask = greatest(1, floor(o.opening_cents * 0.85))
  from dealer_offers o join dealers h on h.id = o.dealer_id
  where s.serial = o.serial and s.owner_hash = 'dealer:' || h.name and s.ask = o.opening_cents
    and s.ask > 1 and o.markdown_at <= now() and o.expires_at > now();

  -- Cap game-funded buying across the entire market at $36/day and each player at $12/day.
  select 3600 - coalesce(sum(s.price), 0) into market_allowance from market_sales s
  join dealers h on s.buyer = md5('profile/dealer:' || h.name)
  where s.game_trade and s.sold_at >= day_start;

  for d in select h.* from dealers h
    where initial_stock or mod(h.id - 1, 4) = mod(tick, 4)
    order by mod((h.id - 1) / 4 + tick / 4, 6), h.id
  loop
    dealer_key := 'dealer:' || d.name;
    select count(*) into stock_count from prints where owner_hash = dealer_key and ask is not null;
    for batch in 1..least(4 - stock_count, case when initial_stock then 4 else 1 end) loop
      perform stock_dealer(d);
    end loop;

    -- A dealer's small operating allowance only tops up low balances. Sale receipts stay theirs.
    update credits set cents = least(500, cents + 10) where owner_hash = dealer_key and cents < 500;
    if initial_stock or purchases >= 3 or market_allowance <= 0 then continue; end if;
    select least(cents, market_allowance, 1200) into spending_limit from credits where owner_hash = dealer_key;

    select p.* into listing from prints p join market_catalog c using (subject)
    left join headlines hot on hot.subject=p.subject and hot.issue>=(now() at time zone 'UTC')::date-3
    left join dealer_picks pref on pref.dealer_id = d.id and pref.subject = p.subject
    where p.ask between 1 and spending_limit and not p.retired
      and p.owner_hash not like 'dealer:%' and p.owner_hash not like 'collector:%'
      and p.listed_at <= now() - interval '30 minutes' and (p.expires_at is null or p.expires_at > now())
      and (hot.subject is not null or pref.subject is not null or c.cents <= d.base_ceiling)
      and (d.id<>28 or pref.subject is not null)
      and (d.id<>29 or p.ask<=10)
      and (d.id<>30 or p.finish<>'Standard')
      and not exists (select 1 from dealer_offers issued where issued.serial = p.serial)
      and not exists (select 1 from prints owned where owned.owner_hash = dealer_key
        and owned.subject = p.subject and owned.finish = p.finish and not owned.retired)
      and p.ask <= greatest(1, floor(c.cents * condition_factor(p.grade) * case when hot.subject is null then 1 else 1.25 end *
        case p.finish when 'Full Art' then 30 when 'Illustrator' then 20 when 'Holographic' then 5 else 1 end *
        case when d.id=30 then 1.5 when d.id between 21 and 24 then 1.30 when pref.subject is null then 0.75 else 0.95 end))
      and p.ask + (select coalesce(sum(s.price), 0) from market_sales s
        join dealers h on s.buyer = md5('profile/dealer:' || h.name)
        where s.game_trade and s.sold_at >= day_start and s.seller = md5('profile/' || p.owner_hash)) <= 1200
    order by (hot.subject is not null) desc, (pref.subject is not null) desc, case when d.id=29 then p.ask end, p.listed_at, p.ask, p.serial limit 1;

    if found then
      update credits set cents = cents - listing.ask where owner_hash = dealer_key;
      insert into credits values (listing.owner_hash, listing.ask)
        on conflict (owner_hash) do update set cents = credits.cents + excluded.cents;
      update prints set owner_hash = dealer_key, ask = null, listed_at = null where serial = listing.serial;
      purchases := purchases + 1;
      market_allowance := market_allowance - listing.ask;
    end if;
  end loop;
end $function$;
