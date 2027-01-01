-- Snapshot of collector prints. Never issue a print, settle a trade, or
-- expose a serial, owner hash, or stable handle for a private collection.
create function public.wikitcg_registry(actor text,operation text,token uuid,command jsonb)
returns jsonb language sql stable security definer set search_path=pg_catalog,wikitcg_live as $$
  with scope as (
    select command->>'subject' as subject
    where operation='registry' and actor ~ '^[a-f0-9]{64}$'
  ), ledger as materialized (
    select md5(p.serial) as fingerprint,p.subject,p.finish,p.grade,substr(p.serial,21) as suffix,
      case when p.ask>0 and (p.expires_at is null or p.expires_at>now()) then p.ask end as ask,
      case when p.owner_hash='auction:escrow' then
        (select coalesce(a.leader,a.seller) from auction_lots a
          where a.serial=p.serial and not a.delivered and a.closed order by a.ends desc limit 1)
      else p.owner_hash end as holder,
      p.retired, p.owner_hash='auction:escrow' and exists (
        select from auction_lots a where a.serial=p.serial and not a.closed and a.seller ~ '^[a-f0-9]{64}$'
      ) as on_block
    from prints p join scope s on s.subject is null or p.subject=s.subject
  ), population as materialized (
    select subject,finish,grade,suffix,ask,holder from ledger
      where not retired and (holder ~ '^[a-f0-9]{64}$' or on_block)
    union all
    select r.subject,r.finish,r.grade,r.suffix,null,r.holder
    from registered_prints r join scope s on s.subject is null or r.subject=s.subject
    where r.suffix<>'ztwelve' and r.holder ~ '^[a-f0-9]{64}$'
      and not exists (select from ledger l where l.fingerprint=r.fingerprint)
  ), friends as (
    select sp.owner_hash,coalesce(nullif(p.name,''),'Friend') as name
    from social_profiles sp left join profiles p using(owner_hash)
    where sp.sharing and exists (
      select from friendships f where f.accepted and
        ((f.sender=actor and f.recipient=sp.owner_hash) or (f.recipient=actor and f.sender=sp.owner_hash))
    )
  ), sales as (
    select m.subject,m.finish,m.grade,substr(m.serial,21) as suffix,m.price,m.sold_at
    from market_sales m join scope s on s.subject is null or m.subject=s.subject
    where m.game_trade=false and m.price>0 and m.sold_at is not null
    order by m.price desc,m.sold_at desc limit 250
  )
  select jsonb_build_object(
    'rows',coalesce((select jsonb_agg(jsonb_build_array(subject,finish,grade,
      case when suffix ~ '^z[a-z0-9]{1,15}$' then suffix else '' end,ask,coalesce(holder=actor,false),f.name))
      from population left join friends f on f.owner_hash=holder),'[]'),
    'collectors',coalesce((select jsonb_object_agg(subject,n) from
      (select subject,count(distinct holder) n from population group by subject) counts),'{}'),
    'sales',coalesce((select jsonb_agg(jsonb_build_array(subject,finish,grade,
      case when suffix ~ '^z[a-z0-9]{1,15}$' then suffix else '' end,price,sold_at) order by price desc,sold_at desc)
      from sales),'[]'))
$$;
revoke all on function public.wikitcg_registry(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_registry(text,text,uuid,jsonb) to service_role;
