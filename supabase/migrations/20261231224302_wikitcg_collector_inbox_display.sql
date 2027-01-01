create function wikitcg_live.collector_inbox(actor text) returns jsonb
 language plpgsql stable set search_path=pg_catalog,wikitcg_live,pg_temp as $$
begin
  return jsonb_build_object('unread',(select count(*) from friend_feed(actor) where id>coalesce((select through_id from social_profiles where owner_hash=actor),0)),
    'incoming',(select count(*) from friendships where recipient=actor and not accepted),
    'sender',(select jsonb_build_object('name',p.name,'code',left(md5('profile/'||f.sender),8))
      from friendships f left join profiles p on p.owner_hash=f.sender
      where f.recipient=actor and not f.accepted order by f.created_at desc limit 1),
    'needsName',not exists(select from profiles where owner_hash=actor and nullif(trim(name),'') is not null
     and name !~* '^(unnamed collector|collector([ _#-]*[a-f0-9]{6,32})?|[a-f0-9]{32})$'));
end $$;

-- Refresh only from a committed inventory at a verified revision.
create function wikitcg_live.refresh_display(actor text,snap jsonb) returns void
 language plpgsql set search_path=pg_catalog,wikitcg_live,pg_temp as $$
begin
   if jsonb_typeof(snap->'exhibits')='array' and jsonb_typeof(snap->'held')='array' then
    delete from showcase where owner_hash=actor and not (snap->'held' ? serial);
    update social_profiles set featured_serial=null where owner_hash=actor and featured_serial is not null
     and not (snap->'held' ? featured_serial);
    update profiles set stats=jsonb_set(coalesce(stats,'{}'),'{exhibits}',snap->'exhibits')
     where owner_hash=actor and stats->'exhibits' is distinct from snap->'exhibits';
   end if;
end $$;

revoke all on function wikitcg_live.collector_inbox(text),wikitcg_live.refresh_display(text,jsonb)
 from public,anon,authenticated,service_role;
