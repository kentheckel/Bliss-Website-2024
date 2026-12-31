-- Public profile details stay separate from opt-in friend inventory.
alter table wikitcg_live.social_profiles
 add column about text not null default '' check (length(about)<=96),
 add column theme text not null default 'Pine' check (theme in ('Pine','Ocean','Claret','Ochre')),
 add column featured_serial text;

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

-- Called under the existing per-collector lock, from the service role only.
create function wikitcg_live.collector_settings(actor text,operation text,command jsonb)
returns jsonb language plpgsql set search_path=pg_catalog,wikitcg_live,pg_temp as $$
declare
 sid text:=command->>'serial'; snap jsonb:=command->'snapshot'; item jsonb; target text;
 current_profile jsonb; capacity int; requested boolean:=command->'enabled'='true';
begin
 if operation='identity' then
   if command->>'id' is distinct from md5('profile/'||actor) then
     return '{"error":"Your account changed. Reopen My profile."}';
   end if;
   perform 1 from profiles where owner_hash=actor for update;
   current_profile:=friend_person(actor,actor);
   if exists(select from unnest(array['name','avatar','about','theme']) k
       where current_profile->>k is distinct from command->'expected'->>k) then
     return '{"error":"Your profile changed on another device. Reopen it before editing."}';
   end if;
   if nullif(trim(command->>'name'),'') is null or length(command->>'name')>40
     or length(command->>'avatar')>24100 or length(command->>'about')>96
     or command->>'theme' not in ('Pine','Ocean','Claret','Ochre') then
     return '{"error":"Check your public name, picture and introduction."}';
   end if;
   insert into profiles(owner_hash,name,avatar) values(actor,command->>'name',command->>'avatar')
     on conflict(owner_hash) do update set name=excluded.name,avatar=excluded.avatar;
   update social_profiles set about=command->>'about',theme=command->>'theme' where owner_hash=actor;
   delete from friend_events where recipient=actor and kind='askName';
   return friend_person(actor,actor);
 elsif operation='askName' then
   select case when f.sender=actor then f.recipient else f.sender end into target from friendships f
     where f.accepted and (f.sender=actor or f.recipient=actor)
     and md5('profile/'||case when f.sender=actor then f.recipient else f.sender end)=command->>'id';
   if target is null then return '{"error":"Only current friends can ask for a name."}'; end if;
   if exists(select from profiles where owner_hash=target and nullif(trim(name),'') is not null
     and name !~* '^(unnamed collector|collector([ _#-]*[a-f0-9]{6,32})?|[a-f0-9]{32})$') then
     return '{"error":"Your friend has chosen a name. Refresh Friends."}';
   end if;
   if not exists(select from friend_events where author=actor and recipient=target and kind='askName'
                 and created_at>now()-interval '7 days') then
     insert into friend_events(author,recipient,kind) values(actor,target,'askName');
   end if;
   return '{"ok":true}';
 end if;
 if operation='pin' and not requested then
   delete from showcase where owner_hash=actor and serial=sid;
   update social_profiles set featured_serial=null where owner_hash=actor and featured_serial=sid;
   return '{"ok":true}';
 end if;
 select c into item from jsonb_array_elements(snap->'inventory') c where c->>'serial'=sid;
 if item is null then return '{"error":"Sync this print before displaying it."}'; end if;
 if operation='feature' then
   if not exists(select from showcase where owner_hash=actor and serial=sid) then
     return '{"error":"That print is no longer pinned. Refresh your profile."}';
   end if;
   update social_profiles set featured_serial=sid where owner_hash=actor;
 elsif operation='pin' and requested then
   if exists(select from showcase where owner_hash=actor and serial=sid) then return '{"ok":true}'; end if;
   capacity:=least(12,3+3*(coalesce((snap->'totals'->>'completed')::int,0)/3));
   if (select count(*) from showcase where owner_hash=actor)>=capacity then
     return '{"error":"Your display case is full. Unpin a print first."}';
   end if;
   insert into showcase(owner_hash,serial,subject,finish,grade)
     values(actor,sid,item->>'subject',item->>'finish',(item->>'grade')::int);
 else return '{"error":"Choose a display action."}'; end if;
 return '{"ok":true}';
end $$;
revoke all on function wikitcg_live.collector_settings(text,text,jsonb) from public,anon,authenticated,service_role;

create or replace function public.wikitcg_social(actor text,operation text,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wikitcg_live,pg_temp as $$
declare
sid text:=command->>'serial'; snap jsonb:=command->'snapshot'; info jsonb;
 me social_profiles%rowtype; rev bigint:=(snap->>'revision')::bigint; can_trade text[];
begin
 if actor is null or actor !~ '^[a-f0-9]{64}$' then return '{"error":"Sign in first."}'; end if;
 if operation='shared' then
  select jsonb_build_object('name',friend_person(actor,owner_hash)->>'name','copy',piece) into info
    from shared_cards where token::text=command->>'token';
  return coalesce(info,'{"error":"This link has expired or was withdrawn."}');
 end if;
 if operation='summary' then
  return jsonb_build_object('unread',(select count(*) from friend_feed(actor) where id>coalesce((select through_id from social_profiles where owner_hash=actor),0)),
    'incoming',(select count(*) from friendships where recipient=actor and not accepted),
    'sender',(select jsonb_build_object('name',p.name,'code',left(md5('profile/'||f.sender),8))
      from friendships f left join profiles p on p.owner_hash=f.sender
      where f.recipient=actor and not f.accepted order by f.created_at desc limit 1),
    'needsName',not exists(select from profiles where owner_hash=actor and nullif(trim(name),'') is not null
     and name !~* '^(unnamed collector|collector([ _#-]*[a-f0-9]{6,32})?|[a-f0-9]{32})$'));
 end if;
 if operation<>'refresh' then insert into social_profiles(owner_hash) values(actor) on conflict do nothing; end if;
 select * into me from social_profiles where owner_hash=actor for update;
 if not found then return '{"ok":true}'; end if;
 if snap is not null and rev<me.revision then return '{"error":"Collection changed. Refresh and try again."}'; end if;
 if operation='privacy' then
  update social_profiles set sharing=command->'sharing'='true',activity=command->'activity'='true' where owner_hash=actor returning * into me;
  if not me.activity then delete from friend_events where author=actor and kind in ('pull','race','binder'); end if;
 end if;
 if snap is not null then
  if operation='mark' and command->'enabled'='true' then
   if not (snap->'eligible' ? sid) then return '{"error":"Choose an unfiled, unprotected tradeable print."}'; end if;
   me.trade_serials:=array_append(array_remove(me.trade_serials,sid),sid);
  elsif operation='mark' then me.trade_serials:=array_remove(me.trade_serials,sid); end if;
  if rev>me.revision or operation in ('mark','privacy') then
   can_trade:=array(select val from unnest(me.trade_serials) as val where snap->'eligible' ? val);
   update social_profiles set revision=rev,updated_at=now(),trade_serials=can_trade,totals=snap->'totals',
    inventory=case when me.sharing then snap->'inventory' else coalesce((select jsonb_agg(c) from jsonb_array_elements(snap->'inventory') c where c->>'serial'=any(can_trade)),'[]') end,
    wishes=case when me.sharing then snap->'wishes' else '[]' end, books=case when me.sharing then snap->'books' else '[]' end
    where owner_hash=actor;
   delete from shared_cards where owner_hash=actor and not (snap->'held' ? serial);
   if jsonb_typeof(snap->'exhibits')='array' and jsonb_typeof(snap->'held')='array' then
    delete from showcase where owner_hash=actor and not (snap->'held' ? serial);
    update social_profiles set featured_serial=null where owner_hash=actor and featured_serial is not null
     and not (snap->'held' ? featured_serial);
    update profiles set stats=jsonb_set(coalesce(stats,'{}'),'{exhibits}',snap->'exhibits')
     where owner_hash=actor and stats->'exhibits' is distinct from snap->'exhibits';
   end if;
   if me.activity and rev>me.revision then
    insert into friend_events(author,kind,details) select actor,e->>'kind',e-'kind' from jsonb_array_elements(snap->'events') e;
   end if;
  end if;
 end if;
 if operation in ('mark','privacy','refresh') then return '{"ok":true}'; end if;
 if operation in ('identity','feature','askName','pin') then return collector_settings(actor,operation,command); end if;
 if operation='status' then return friend_directory(actor,operation,command)||'{"setPin":true}'::jsonb; end if;
 if operation='profile' then return collector_view(actor,operation,command); end if;
 if operation in ('request','accept','remove','react') then return friend_actions(actor,operation,command); end if;
 return friend_directory(actor,operation,command);
end $$;
revoke all on function public.wikitcg_social(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_social(text,text,jsonb) to service_role;
