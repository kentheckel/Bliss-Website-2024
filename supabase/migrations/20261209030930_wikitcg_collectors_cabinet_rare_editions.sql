-- One live, low-float, stamped Full Art in each of four Cabinet slots.
select pg_advisory_xact_lock(587013,2627);
create table wikitcg_live.cabinet_editions (
  slot smallint not null check (slot between 1 and 4),
  subject text not null references wikitcg_live.market_catalog(subject),
  stamp text not null check (stamp ~ '^[a-z0-9]{1,15}$'),
  guide_cents int not null check (guide_cents > 0),
  season_month smallint check (season_month between 1 and 12),
  launch_pick boolean not null default false,
  last_issued timestamptz,
  last_serial text references wikitcg_live.prints(serial),
  primary key (subject,stamp)
);
alter table wikitcg_live.cabinet_editions enable row level security;
revoke all on wikitcg_live.cabinet_editions from public,anon,authenticated;

-- All stamps are supported subject / edition combinations from WikiSpecialPrints.
insert into wikitcg_live.cabinet_editions(slot,subject,stamp,guide_cents,season_month,launch_pick) values
  (1,'lighthouse','lights',3800,12,true),
  (1,'luna','thread',4500,null,false),
  (1,'curling','ice',4200,null,false),
  (1,'origami','popup',3600,null,false),
  (1,'fortunecookie','china',3200,null,false),
  (1,'funicular','sign',4900,null,false),
  (1,'firefly','enamel',3900,null,false),
  (2,'discoball','glass',9200,null,true),
  (2,'greatwave','wood',11500,null,false),
  (2,'orrery','blueprint',9800,null,false),
  (2,'sailingstones','contour',7600,null,false),
  (2,'chladni','chalk',7000,null,false),
  (2,'hotair','popup',7800,null,false),
  (2,'voyager','window',9900,null,false),
  (3,'coelacanth','xray',17500,null,true),
  (3,'nautilus','inside',16500,null,false),
  (3,'ammonite','shale',15000,null,false),
  (3,'firefly','glow',12500,null,false),
  (3,'amber','amber',14500,null,false),
  (3,'moai','stone',18000,null,false),
  (3,'jackalope','smoke',19000,null,false),
  (4,'cube','diamond',50000,null,true),
  (4,'nautilus','xray',29500,null,false),
  (4,'greatwave','mosaic',35000,null,false),
  (4,'discoball','lights',38000,12,false),
  (4,'aurora','article',27500,null,false),
  (4,'cube','glass',44500,null,false),
  (4,'voyager','metal',34000,null,false);

create function wikitcg_live.fill_collectors_cabinet() returns void
language plpgsql set search_path = pg_catalog,wikitcg_live as $$
declare
  cabinet_owner constant text := 'dealer:Collectors Cabinet';
  dealer_number smallint;
  shelf_slot int;
  design cabinet_editions%rowtype;
  float_limit int;
  print_grade int;
  reference_price int;
  ask_price int;
  arm int;
  lifetime interval;
  serial_id text;
begin
  perform pg_advisory_xact_lock(587013,2627);
  select id into strict dealer_number from dealers where name='Collectors Cabinet';
  for shelf_slot in 1..4 loop
    if exists (
      select 1 from cabinet_editions c join prints p on p.serial=c.last_serial
      where c.slot=shelf_slot and p.owner_hash=cabinet_owner and p.ask is not null
    ) then continue; end if;
    select c.* into strict design from cabinet_editions c
    where c.slot=shelf_slot and (c.season_month is null or c.season_month=extract(month from now() at time zone 'UTC'))
      and not exists (select 1 from prints p where p.owner_hash=cabinet_owner and p.ask is not null and p.subject=c.subject)
    order by c.last_issued asc nulls first, c.launch_pick desc, random() limit 1;
    float_limit := (array[10000,5000,2000,500])[shelf_slot];
    print_grade := floor(random()*float_limit);
    reference_price := round(design.guide_cents*(1+0.25*(1-print_grade::numeric/float_limit)));
    arm := case when random()<0.5 then 90 else 110 end;
    ask_price := round(reference_price*arm/100.0);
    lifetime := (shelf_slot+random())*interval '1 hour' + interval '1 hour';
    -- End on a market tick so browsing can rotate the shelf as soon as offers expire.
    lifetime := to_timestamp(ceil(extract(epoch from now()+lifetime)/300)*300) - now();
    serial_id := left(replace(gen_random_uuid()::text,'-',''),20) || 'z' || design.stamp;
    insert into prints(serial,subject,finish,grade,owner_hash,ask,listed_at,expires_at,pack_purchase)
    values(serial_id,design.subject,'Full Art',print_grade,cabinet_owner,ask_price,now(),now()+lifetime,true);
    insert into dealer_offers(serial,dealer_id,arm_percent,reference_cents,opening_cents,opened_at,markdown_at,expires_at)
    values(serial_id,dealer_number,arm,reference_price,ask_price,now(),now()+lifetime/2,now()+lifetime);
    update cabinet_editions set last_issued=now(),last_serial=serial_id
      where subject=design.subject and stamp=design.stamp;
  end loop;
end $$;

alter function wikitcg_live.stock_dealer(wikitcg_live.dealers) rename to stock_regular_dealer;
create function wikitcg_live.stock_dealer(d wikitcg_live.dealers) returns void
language plpgsql set search_path = pg_catalog,wikitcg_live as $$
begin
  if d.name='Collectors Cabinet' then perform fill_collectors_cabinet();
  else perform stock_regular_dealer(d); end if;
end $$;

-- Only rotate the Cabinet's own listings when it changes format.
update wikitcg_live.prints set ask=null, retired=true
where owner_hash='dealer:Collectors Cabinet' and ask is not null;
select wikitcg_live.fill_collectors_cabinet();

create function wikitcg_live.replace_cabinet_print() returns trigger
language plpgsql set search_path = pg_catalog,wikitcg_live as $$
begin
  perform fill_collectors_cabinet();
  return null;
end $$;
create trigger refill_cabinet after update of ask on wikitcg_live.prints for each row
when (old.owner_hash='dealer:Collectors Cabinet' and old.ask is not null and new.ask is null)
execute function wikitcg_live.replace_cabinet_print();
revoke all on function wikitcg_live.stock_dealer(wikitcg_live.dealers),
  wikitcg_live.fill_collectors_cabinet(), wikitcg_live.replace_cabinet_print() from public,anon,authenticated;

-- Reserve room for these four offers in the capped browse query. Its JSON response
-- keeps the normal price ordering, and own listings remain outside the cap.
do $migration$
declare
  original text := pg_get_functiondef('public.wikitcg_live_exchange(text,text,uuid,jsonb)'::regprocedure);
  previous_order text := 'order by ask,serial limit 2000';
begin
  if strpos(original,previous_order)=0 then raise exception 'Unexpected exchange listing order'; end if;
  execute replace(original,previous_order,'order by (owner_hash=''dealer:Collectors Cabinet'') desc, ask,serial limit 2000');
end $migration$;
do $check$
declare
  l wikitcg_live.prints%rowtype;
  bought jsonb;
  replay jsonb;
  n int;
  ticket uuid := gen_random_uuid();
  test_owner text := 'verify:' || ticket::text;
begin
  begin
    select p.* into strict l from wikitcg_live.prints p join wikitcg_live.cabinet_editions c on p.serial=c.last_serial
      where c.slot=4 and p.ask is not null;
    bought := public.wikitcg_live_exchange(test_owner,'buy',ticket,
      jsonb_build_object('serial',l.serial,'ask',l.ask,'balance',l.ask));
    if bought->'add'->>'serial' is distinct from l.serial or (bought->>'cash')::int is distinct from -l.ask then
      raise exception 'Checkout did not preserve the offered print: %',bought;
    end if;
    replay := public.wikitcg_live_exchange(test_owner,'buy',ticket,jsonb_build_object('serial',l.serial,'ask',l.ask,'balance',l.ask));
    if replay is distinct from bought then raise exception 'Retry did not replay receipt'; end if;
    select count(*) into n from wikitcg_live.market_sales where serial=l.serial and buyer=md5('profile/'||test_owner) and game_trade;
    if n<>1 then raise exception 'Unexpected receipt count %',n; end if;
    select count(distinct c.slot) into n from wikitcg_live.prints p join wikitcg_live.cabinet_editions c on c.last_serial=p.serial
      where p.owner_hash='dealer:Collectors Cabinet' and p.ask is not null and p.finish='Full Art' and p.grade<10000 and p.serial<>l.serial;
    if n<>4 then raise exception 'Cabinet did not restock after a purchase'; end if;
    update wikitcg_live.prints set ask=null,retired=true where owner_hash='dealer:Collectors Cabinet' and ask is not null;
    select count(*) into n from jsonb_array_elements(public.wikitcg_live_exchange(null,'browse',null,'{}')->'listings') j
      where j->>'dealer'='Collectors Cabinet' and j->>'finish'='Full Art';
    if n<>4 then raise exception 'Cabinet did not restock after simultaneous expiries'; end if;
    raise exception using errcode='ZC001', message='rollback verification trades';
  exception when sqlstate 'ZC001' then null;
  end;
end $check$;
