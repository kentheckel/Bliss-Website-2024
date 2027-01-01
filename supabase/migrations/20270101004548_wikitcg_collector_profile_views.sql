create or replace function wikitcg_live.friend_person(viewer text,who text)
returns jsonb language sql stable set search_path=pg_catalog,wikitcg_live as $$
 select jsonb_build_object('id',uid,'code',left(uid,8),'name',coalesce(nullif(p.name,''),'Collector '||left(uid,6)),
 'avatar',coalesce(p.avatar,''),'relation',case when who=viewer then 'self' when f.accepted then 'friend'
 when f.sender=viewer then 'outgoing' when f.recipient=viewer then 'incoming' else 'none' end,
 'about',coalesce(a.about,''),'theme',coalesce(a.theme,'Pine'),
 'connectedAt',f.created_at,'requestedByMe',f.sender=viewer,
 'nameRequested',case when f.accepted then exists(select from friend_events e where e.author=viewer
   and e.recipient=who and e.kind='askName' and e.created_at>=f.created_at and e.created_at>now()-interval '7 days') else false end,
 'pins',coalesce(display.pins,'[]'),'featured',display.pins->0->>'serial',
 'total',coalesce(a.totals->'total',p.stats->'total','0'),
 'packs',coalesce(a.totals->'packs',p.stats->'packs','0'),
 'completed',coalesce(a.totals->'completed',p.stats->'completed','0'))
 from (select md5('profile/'||who) as uid) ids left join profiles p on p.owner_hash=who
 left join social_profiles a on a.owner_hash=who
 left join friendships f on (f.sender=who and f.recipient=viewer) or (f.sender=viewer and f.recipient=who)
 left join lateral (
   select jsonb_agg(to_jsonb(s)-'owner_hash' order by (s.serial=a.featured_serial) desc nulls last,
       (select max(e.id) from friend_events e where e.author=who and e.kind='pin'
         and e.details->'copy'->>'serial'=s.serial) desc nulls last, s.serial) as pins
   from showcase s where s.owner_hash=who
 ) display on true
$$;

create or replace function wikitcg_live.friend_feed(viewer text) returns setof wikitcg_live.friend_events
 language sql stable set search_path=pg_catalog,wikitcg_live as $$
 select e.* from friend_events e join friendships f on f.accepted and
 ((f.sender=viewer and f.recipient=e.author) or (f.recipient=viewer and f.sender=e.author))
 left join social_profiles p on p.owner_hash=e.author
 where (e.recipient=viewer or e.recipient is null) and e.created_at>=f.created_at
 and e.created_at>now()-interval '30 days'
 and (e.kind in ('friend','reaction','askName') or (e.kind='pin' and exists(select from showcase s
 where s.owner_hash=e.author and s.serial=e.details->'copy'->>'serial')) or (e.kind in ('pull','race','binder') and p.activity))
 order by e.id desc limit 40
$$;
revoke all on function wikitcg_live.friend_person(text,text),wikitcg_live.friend_feed(text) from public,anon,authenticated;
