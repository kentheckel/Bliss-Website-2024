-- Each dealer uses the existing exchange identity, inventory and credit ledger.
create table wikitcg_live.dealers (
  id smallint primary key,
  name text not null unique,
  base_ceiling int not null check (base_ceiling > 0),
  foil_percent int not null check (foil_percent between 0 and 100)
);
create table wikitcg_live.dealer_picks (
  dealer_id smallint references wikitcg_live.dealers not null,
  subject text references wikitcg_live.market_catalog not null,
  special_finish text not null,
  primary key (dealer_id, subject)
);
-- Keep the opening quote after a sale or expiry, so unsold offers count in price tests.
create table wikitcg_live.dealer_offers (
  serial text primary key references wikitcg_live.prints,
  dealer_id smallint not null references wikitcg_live.dealers,
  arm_percent smallint not null check (arm_percent in (90,110)),
  reference_cents int not null,
  opening_cents int not null,
  opened_at timestamptz not null,
  markdown_at timestamptz not null,
  expires_at timestamptz not null
);
alter table wikitcg_live.dealers enable row level security;
alter table wikitcg_live.dealer_picks enable row level security;
alter table wikitcg_live.dealer_offers enable row level security;
revoke all on wikitcg_live.dealers, wikitcg_live.dealer_picks, wikitcg_live.dealer_offers from public, anon, authenticated;
create index dealer_inventory on wikitcg_live.prints (owner_hash, subject, finish) where owner_hash like 'dealer:%';
create index market_game_sales_by_time on wikitcg_live.market_sales (sold_at, buyer) where game_trade;
create index market_sales_serial on wikitcg_live.market_sales (serial);

insert into wikitcg_live.dealers (id, name, base_ceiling, foil_percent) values
  (1, 'Oddities Desk', 120, 15),
  (2, 'Print Room', 120, 45),
  (3, 'Collectors Cabinet', 800, 28),
  (4, 'Penalty Box', 250, 20),
  (5, 'Signal & Static', 250, 18),
  (6, 'Midnight Aquarium', 120, 35),
  (7, 'Planetarium Gift Shop', 500, 30),
  (8, 'The Flag Drawer', 250, 18),
  (9, 'Corner Cinema', 250, 26),
  (10, 'Clockwork Counter', 120, 22),
  (11, 'Fern & Fossil', 120, 20),
  (12, 'Puzzle Table', 120, 14),
  (13, 'Sleeve Notes', 250, 32),
  (14, 'Lost Map Office', 250, 20),
  (15, 'The Mineral Case', 120, 30),
  (16, 'Museum Bookshop', 250, 16),
  (17, 'Penny Drawer', 22, 5),
  (18, 'Blueprint Bureau', 250, 24),
  (19, 'Darkroom Editions', 500, 50),
  (20, 'Night Shift Newsstand', 120, 18);

insert into wikitcg_live.dealer_picks (dealer_id, special_finish, subject)
select id, finish, unnest(string_to_array(subjects, ' ')) from (values
  (1, 'Standard', 'firefly wombat cube jackalope amber funicular curling labyrinth origami chladni fortunecookie paperclip sailingstones bubblewrap q7969044'),
  (1, 'Full Art', 'q54168 q213626 q484265 coelacanth opal astrolabe hotair discoball lavalamp slinky cyanotype q201510 q1065180 q724303'),
  (1, 'Illustrator', 'aurora nautilus luna orrery'),
  (2, 'Standard', 'q208460 q47228 q428858 q1339580 q18068 q40591 q6034 q5994 q188621 q57965 q220330 q1142040 q972417 q490049 q593995 q190568 q691783 q313742'),
  (2, 'Full Art', 'q12506 q128910 q11841 q43244 q133274 q62408 q215548 q11425 q1501341 q1172965 q854836 q669700 q1365218 q201898 q3924909 q116434 q20077126 q191890'),
  (3, 'Standard', 'firefly wombat cube jackalope q152255 amber funicular curling labyrinth origami chladni q427293 fortunecookie q1365673 paperclip q192988 q28997 q213926'),
  (3, 'Full Art', 'greatwave moai coelacanth opal q34735 pulsar q947351 q1547342 discoball lavalamp slinky q179430 q14978 q179904 q988689 q173343 astrolabe'),
  (3, 'Illustrator', 'aurora nautilus luna'),
  (4, 'Standard', 'q529207 q48892 q721948 q159821 q731168 q163770 q737645 q43450 q467557 q696920 q5386 q7707 q452291 q606777 q842284 q213796'),
  (4, 'Full Art', 'q179051 q345004 q189336 q191448 q187916 q3325289 q273842 q1042490 q1274732 q180910 q274079 q53390 q229503 q1551693 q1390562 q31083 q185027 q45782'),
  (5, 'Standard', 'q167096 q18822 q401 q80911 q173725 q80831 q4439 q11461 q37501 q48475 q34396 q173517 q184356 q412 q4096924 q845304 q8860000 q580230 q59103'),
  (5, 'Full Art', 'q35127 q48584 q132659 q161238 q121117 q40056 q1797842 q260 q181260 q4928259 q188519 q190102 q169545 q124072 q227467'),
  (6, 'Standard', 'q80378 q7367 q187704 q157875 q334422 q26283 q14384 q39624 q3387426 q1164536 q133055 q867648 q937854 q810826 q199372'),
  (6, 'Full Art', 'q11721 q26018 q459173 q93208 q13676 q1223829 q40994 q27485 q185237 q16529344 q1346261 q134546 q150870 q120490 q1975704 q208532 q102778 q449016'),
  (7, 'Standard', 'q596 q50081 q128207 q3115080 q102656 q8864'),
  (7, 'Full Art', 'q333 q3169 q136407 q76250 q338 q18325885 q13029 q14273'),
  (8, 'Standard', 'q1033 q711 q813 q244 q664609 q771405 q1371 q1546 q19770 q1105893 q2110 q173407'),
  (8, 'Full Art', 'q96 q889 q782 q227 q1191 q3908 q6256 q27407 q188096 q132751'),
  (9, 'Standard', 'q13909 q125106 q41871 q80966 q56016 q272923 q37001 q3595529 q157191 q220330 q1142040 q972417 q490049 q593995 q190568 q691783 q313742'),
  (9, 'Full Art', 'q38222 q347879 q173158 q136209 q555578 q116434 q62558 q235103 q3924909 q1501341 q1172965 q854836 q669700 q1365218 q201898 q20077126'),
  (10, 'Standard', 'q167096 q18822 q80911 q173725 q80831 q4439 q37501 q34396 q173517 q12800 q787116 q12516 q80728 q263040 q495933 q378445 q1280719 q1798093 q256964'),
  (10, 'Full Art', 'q35127 q161238 q121117 q40056 q169545 q2936154 q454589 q2872607 q15089865 q752638 q339401 q1400734 q208103 q2056552 q124072 q227467 q208187 q40089 q11464'),
  (11, 'Standard', 'q80378 q7367 q187704 q157875 q334422 q26283 q14384 q5194627 q196 q10589 q300698 q3029797 q134179 q265485 q2587160 q3065538 q132405 q157991 q14677 q81 q1277255'),
  (11, 'Full Art', 'q11575 q11721 q26018 q12104 q93208 q13676 q257106 q1223829 q40994 q2716301 q739565 q139014 q2731469 q13189 q25400 q25367 q27485'),
  (12, 'Standard', 'q159821 q163770 q725944 q43450 q467557 q696920 q5386 q7707 q213796 q92552 q465274 q842284 q606777 q184743 q44528'),
  (12, 'Full Art', 'q189336 q226995 q40112 q191448 q187916 q3325289 q1042490 q230967 q180910 q274079 q648995 q1551693 q223683 q127840 q193796 q193756'),
  (13, 'Standard', 'q151892 q251287 q7315 q1511 q103767 q7304 q128746 q13894 q744237 q7317 q357301 q132232 q232783 q3350235 q2280558 q208375 q44323 q185002'),
  (13, 'Full Art', 'q15920 q5603 q23543 q152929 q296 q5432 q75854 q3519351 q84287 q212499 q172505 q110714 q1151'),
  (14, 'Standard', 'q612 q48 q51 q34863 q1462 q16555 q97 q36091 q18097 q34221 q427293 q1365673 q192988 q213926 q28997 q152255'),
  (14, 'Full Art', 'q1854 q34374 q174 q5484 q9259 q1774 q14112 q34932 q947351 q1547342 q173343 q110283 q14978 q179904 q988689 q34735 q179430 q3311985 q35493'),
  (15, 'Standard', 'q104085 q153 q4087 q81809 q192470 q34095 q43513 q1103 q36933 q8074 q13996 q80250 q11157129 q119490 q413380 q141712735 q76014098 q188651 q5309 q131189'),
  (15, 'Full Art', 'q627 q208273 q1096 q24384 q8068 q42320 q40861 q419087 q304213 q105131 q1109 q1507383 q7094 q40157 q1087'),
  (16, 'Standard', 'q34670 q127751 q230744 q6882 q80330 q12490507 q5690 q131964 q32768 q93343 q3237019 q3299156 q318998 q311480 q314212 q326403 q216904 q4373383 q3067991 q1362457 q37327'),
  (16, 'Full Art', 'q23434 q34981 q42937 q1108445 q19526 q39212 q131110 q41513 q384293 q664640 q334818 q79025 q19686631 q172613'),
  (17, 'Standard', 'q1854639 q223642 q1045910 q318763 q107198 q843389 q7969044 q6033084 q17126303 q599312 q876776'),
  (17, 'Full Art', 'q842392 q130964 q1265170 q275650 q869660 q170486 q484092 q180225 q201510 q40050 q1065180 q161524 q724303 q620565'),
  (18, 'Standard', 'q208460 q47228 q167096 q18822 q428858 q80911 q1339580 q18068 q173725 q263040 q495933 q378445 q1280719 q1798093 q787116 q256964'),
  (18, 'Full Art', 'q12506 q128910 q35127 q11841 q43244 q133274 q161238 q62408 q215548 q2936154 q454589 q2872607 q15089865 q752638 q339401 q1400734 q208103 q2056552 q11425'),
  (19, 'Standard', 'q208460 q47228 q428858 q1339580 q18068 q40591 q6034 q5994 q188621 q57965 q220330 q1142040 q972417 q490049 q593995 q190568 q691783 q313742'),
  (19, 'Full Art', 'q12506 q128910 q11841 q43244 q133274 q62408 q215548 q11425 q1501341 q1172965 q854836 q669700 q1365218 q201898 q3924909 q116434 q20077126 q191890'),
  (20, 'Standard', 'q9168 q34670 q230744 q1617 q6882 q93343 q7838 q401 q184356 q11461 q412 q33732 q318998 q311480 q314212 q48475 q59103'),
  (20, 'Full Art', 'q23434 q34981 q708290 q48584 q19526 q39212 q752297 q41513 q132659 q41662 q1797842 q260 q181260 q4928259 q188519 q190102')
) as picks(id, finish, subjects);

insert into wikitcg_live.profiles (owner_hash, name)
select 'dealer:' || name, name from wikitcg_live.dealers on conflict (owner_hash) do nothing;

insert into wikitcg_live.credits (owner_hash, cents)
select 'dealer:' || name, 500 from wikitcg_live.dealers on conflict (owner_hash) do nothing;

create or replace function wikitcg_live.record_sale() returns trigger
language plpgsql set search_path = pg_catalog, wikitcg_live as $$
begin
  insert into market_sales(serial, subject, finish, grade, price, sold_at, game_trade, buyer, seller)
  values (old.serial, old.subject, old.finish, old.grade, old.ask, now(),
    old.owner_hash like 'dealer:%' or new.owner_hash like 'dealer:%' or new.owner_hash like 'collector:%',
    md5('profile/' || new.owner_hash), md5('profile/' || old.owner_hash));
  new.expires_at := null;
  return new;
end $$;

create function wikitcg_live.stock_dealer(d wikitcg_live.dealers) returns void
language plpgsql set search_path = pg_catalog, wikitcg_live as $$
declare
  dealer_key text := 'dealer:' || d.name;
  pick record;
  themed boolean := random() < 0.82;
  finish_name text := 'Standard';
  float_grade int := floor(random() * 1000000);
  arm int := case when random() < 0.5 then 90 else 110 end;
  reference_price int;
  ask_price int;
  shelf_life interval := interval '3 hours' + random() * interval '7 hours';
  print_id text := replace(gen_random_uuid()::text, '-', '');
begin
  select c.subject, c.cents, p.special_finish into pick
  from dealer_picks p join market_catalog c using (subject)
  where themed and p.dealer_id = d.id and not exists (
    select 1 from prints s where s.owner_hash = dealer_key and s.subject = c.subject and s.ask is not null)
  order by random() limit 1;
  if not found then
    select c.subject, c.cents, 'Standard'::text as special_finish into pick from market_catalog c
    where c.cents <= d.base_ceiling and not exists (
      select 1 from prints s where s.owner_hash = dealer_key and s.subject = c.subject and s.ask is not null)
    order by random() limit 1;
  end if;
  if pick is null then return; end if;
  if pick.special_finish <> 'Standard' and pick.cents <= 65 and random() < 0.16 then
    finish_name := pick.special_finish;
  elsif random() * 100 < d.foil_percent and pick.cents <= 250 then
    finish_name := 'Holographic';
  end if;
  reference_price := greatest(1, round(pick.cents * condition_factor(float_grade) *
    case finish_name when 'Holographic' then 5 when 'Illustrator' then 20 when 'Full Art' then 30 else 1 end));
  ask_price := greatest(1, round(reference_price * arm / 100.0));
  insert into prints (serial, subject, finish, grade, owner_hash, ask, listed_at, expires_at, pack_purchase)
  values (print_id, pick.subject, finish_name, float_grade, dealer_key, ask_price, now(), now() + shelf_life, true);
  insert into dealer_offers values (print_id, d.id, arm, reference_price, ask_price, now(), now() + shelf_life / 2, now() + shelf_life);
end $$;

create or replace function wikitcg_live.refresh_market() returns void
language plpgsql set search_path = pg_catalog, wikitcg_live as $$
declare
  tick bigint := floor(extract(epoch from now()) / 300);
  day_start timestamptz := date_trunc('day', now(), 'UTC');
  initial_stock boolean;
  d dealers%rowtype;
  dealer_key text;
  stock_count int;
  batch int;
  bought boolean := false;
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

  -- Cap game-funded buying across the entire market at $12/day and each player at $4/day.
  select 1200 - coalesce(sum(s.price), 0) into market_allowance from market_sales s
  join dealers h on s.buyer = md5('profile/dealer:' || h.name)
  where s.game_trade and s.sold_at >= day_start;

  for d in select h.* from dealers h
    where initial_stock or mod(h.id - 1, 4) = mod(tick, 4)
    order by mod((h.id - 1) / 4 + tick / 4, 5), h.id
  loop
    dealer_key := 'dealer:' || d.name;
    select count(*) into stock_count from prints where owner_hash = dealer_key and ask is not null;
    for batch in 1..least(4 - stock_count, case when initial_stock then 4 else 1 end) loop
      perform stock_dealer(d);
    end loop;

    -- A dealer's small operating allowance only tops up low balances. Sale receipts stay theirs.
    update credits set cents = least(500, cents + 10) where owner_hash = dealer_key and cents < 500;
    if initial_stock or bought or market_allowance <= 0 then continue; end if;
    select least(cents, market_allowance, 400) into spending_limit from credits where owner_hash = dealer_key;

    select p.* into listing from prints p join market_catalog c using (subject)
    left join dealer_picks pref on pref.dealer_id = d.id and pref.subject = p.subject
    where p.ask between 1 and spending_limit and not p.retired
      and p.owner_hash not like 'dealer:%' and p.owner_hash not like 'collector:%'
      and p.listed_at <= now() - interval '30 minutes' and (p.expires_at is null or p.expires_at > now())
      and (pref.subject is not null or c.cents <= d.base_ceiling)
      and not exists (select 1 from dealer_offers issued where issued.serial = p.serial)
      and not exists (select 1 from prints owned where owned.owner_hash = dealer_key
        and owned.subject = p.subject and owned.finish = p.finish and not owned.retired)
      and p.ask <= greatest(1, floor(c.cents * condition_factor(p.grade) *
        case p.finish when 'Full Art' then 30 when 'Illustrator' then 20 when 'Holographic' then 5 else 1 end *
        case when pref.subject is null then 0.75 else 0.95 end))
      and p.ask + (select coalesce(sum(s.price), 0) from market_sales s
        join dealers h on s.buyer = md5('profile/dealer:' || h.name)
        where s.game_trade and s.sold_at >= day_start and s.seller = md5('profile/' || p.owner_hash)) <= 400
    order by (pref.subject is not null) desc, p.listed_at, p.ask, p.serial limit 1;

    if found then
      update credits set cents = cents - listing.ask where owner_hash = dealer_key;
      insert into credits values (listing.owner_hash, listing.ask)
        on conflict (owner_hash) do update set cents = credits.cents + excluded.cents;
      update prints set owner_hash = dealer_key, ask = null, listed_at = null where serial = listing.serial;
      bought := true;
    end if;
  end loop;
end $$;

revoke all on function wikitcg_live.stock_dealer(wikitcg_live.dealers), wikitcg_live.refresh_market() from public, anon, authenticated;

-- Only compare offers that have had a full shelf life. Opening-price sales exclude markdown purchases.
create view wikitcg_live.dealer_price_results with (security_invoker = true) as
select o.dealer_id, o.arm_percent, count(*) as completed_offers,
  count(s.id) as sold, count(s.id) filter (where s.sold_at < o.markdown_at) as sold_before_markdown,
  coalesce(sum(s.price), 0) as revenue_cents
from wikitcg_live.dealer_offers o join wikitcg_live.dealers d on o.dealer_id = d.id
left join wikitcg_live.market_sales s on s.serial = o.serial and s.seller = md5('profile/dealer:' || d.name)
  and s.sold_at between o.opened_at and o.expires_at
where o.expires_at <= now()
group by o.dealer_id, o.arm_percent;
revoke all on wikitcg_live.dealer_price_results from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('wikitcg-dealer-market', '*/5 * * * *', 'select wikitcg_live.refresh_market()');
select wikitcg_live.refresh_market();
