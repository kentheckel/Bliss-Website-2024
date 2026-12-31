-- Public identities for Friends. Do not derive names from account credentials.
-- Use all current pins for ordering, including those older than the activity feed.
create or replace function wikitcg_live.friend_person(viewer text,who text)
returns jsonb language sql stable set search_path=pg_catalog,wikitcg_live as $$
 select jsonb_build_object('id',uid,'code',left(uid,8),'name',coalesce(nullif(p.name,''),'Collector '||left(uid,6)),
 'avatar',coalesce(p.avatar,''),'relation',case when who=viewer then 'self' when f.accepted then 'friend'
 when f.sender=viewer then 'outgoing' when f.recipient=viewer then 'incoming' else 'none' end,
 'connectedAt',f.created_at,
 'pins',coalesce((
   select jsonb_agg(to_jsonb(s)-'owner_hash' order by pin.latest desc nulls last,s.serial)
   from showcase s left join lateral (
     select e.id as latest from friend_events e where e.author=who and e.kind='pin'
       and e.details->'copy'->>'serial'=s.serial order by e.id desc limit 1
   ) pin on true where s.owner_hash=who
 ),'[]'),
 'total',coalesce(a.totals->'total',p.stats->'total','0'),
 'packs',coalesce(a.totals->'packs',p.stats->'packs','0'),
 'completed',coalesce(a.totals->'completed',p.stats->'completed','0'))
 from (select md5('profile/'||who) as uid) ids left join profiles p on p.owner_hash=who
 left join social_profiles a on a.owner_hash=who
 left join friendships f on (f.sender=who and f.recipient=viewer) or (f.sender=viewer and f.recipient=who)
$$;

create or replace function wikitcg_live.friend_directory(actor text,operation text,command jsonb)
returns jsonb language plpgsql set search_path=pg_catalog,wikitcg_live,pg_temp as $$
declare
 sid text:=command->>'serial'; snap jsonb:=command->'snapshot'; info jsonb;q text:=lower(trim(command->>'q'));item jsonb;card_link uuid;
begin
 if operation='status' then
  return jsonb_build_object('pinned',exists(select from showcase where owner_hash=actor and serial=sid),
   'forTrade',(select sid=any(trade_serials) from social_profiles where owner_hash=actor),
   'token',(select token from shared_cards where owner_hash=actor and serial=sid));
 elsif operation='share' then
  select c into item from jsonb_array_elements(snap->'inventory') c where c->>'serial'=sid;
  if item is null then return '{"error":"Sync this print before sharing it."}'; end if;
  insert into shared_cards(owner_hash,serial,piece) values(actor,sid,item) on conflict(owner_hash,serial) do update set piece=excluded.piece returning token into card_link;
  return jsonb_build_object('token',card_link);
 elsif operation='unshare' then
  delete from shared_cards where owner_hash=actor and serial=sid;
 elsif operation='seen' then
  update social_profiles set through_id=greatest(through_id,least((command->>'through')::bigint,coalesce((select max(id) from friend_feed(actor)),0))) where owner_hash=actor;
 elsif operation='home' then
  with people as (select friend_person(actor,case when sender=actor then recipient else sender end) as person from friendships where sender=actor or recipient=actor)
  select jsonb_build_object('me',friend_person(actor,actor),
   'friends',coalesce(jsonb_agg(person) filter(where person->>'relation'='friend'),'[]'),
   'incoming',coalesce(jsonb_agg(person) filter(where person->>'relation'='incoming'),'[]'),
   'outgoing',coalesce(jsonb_agg(person) filter(where person->>'relation'='outgoing'),'[]'),
   'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'person',friend_person(actor,e.author)-'avatar'-'pins','kind',e.kind,'at',e.created_at)||e.details order by e.id desc) from friend_feed(actor) e),'[]'))
   into info from people;
  return info;
 elsif operation='search' then
  return jsonb_build_object('people',coalesce((select jsonb_agg(friend_person(actor,h)) from
    (select h from (select owner_hash h from profiles union select owner_hash from social_profiles union select owner_hash from showcase) u
     left join profiles p on p.owner_hash=h where h<>actor and h ~ '^[a-f0-9]{64}$' and length(q)>=2 and
      (strpos(lower(p.name),q)>0 or q=left(md5('profile/'||h),8) or q=md5('profile/'||h))
      order by (q=left(md5('profile/'||h),8)) desc,lower(p.name) limit 20) matches),'[]')); 
 end if;
 return '{"ok":true}';
end $$;
revoke all on function wikitcg_live.friend_directory(text,text,jsonb) from public,anon,authenticated,service_role;


create or replace function wikitcg_live.friend_actions(actor text,operation text,command jsonb)
returns jsonb language plpgsql set search_path=pg_catalog,wikitcg_live,pg_temp as $$
declare
 target text; who jsonb; close_friend boolean; sid text:=command->>'serial'; item jsonb; em text:=command->>'emoji';
begin
  select h into target from (select owner_hash h from social_profiles union select owner_hash from profiles union select owner_hash from showcase) u
    where md5('profile/'||h)=command->>'id';
  if target is null then return '{"error":"Collector unavailable. Check their code."}'; end if;
  who:=friend_person(actor,target);
  close_friend:=who->>'relation'='friend';
  if target=actor then return '{"error":"Choose another collector."}'; end if;
  -- Only human collectors can receive requests. Deleting an older
  -- pending request stays available regardless of the names on file.
  if operation in ('request','accept') then
   if target !~ '^[a-f0-9]{64}$' then return '{"error":"Choose a player instead of a market dealer."}'; end if;
   if not exists(
     select from profiles p where p.owner_hash=actor and length(btrim(p.name)) between 1 and 40
       and btrim(p.name) !~* '^(unnamed collector|collector([ _#-]*[a-f0-9]{6,32})?|[a-f0-9]{32})$'
       and p.name !~* '[^[:space:]]@[^[:space:]]|https?://|www[.]|[<>[:cntrl:]]'
       and p.name ~ '[^[:punct:][:space:]]'
   ) then return '{"error":"Choose a display name in Friends → My profile first."}'; end if;
  end if;
  if operation='request' then
   if (select count(*) from friendships where sender=actor and not accepted)>=30 then return '{"error":"Too many pending requests."}'; end if;
   insert into friendships(sender,recipient) values(actor,target) on conflict do nothing;
  elsif operation='accept' then
   update friendships set accepted=true,created_at=now() where sender=target and recipient=actor and not accepted;
   if not found then return '{"error":"This request is no longer pending."}'; end if;
   insert into friend_events(author,recipient,kind) values(actor,target,'friend');
  elsif operation='remove' then
   delete from friendships where (sender=actor and recipient=target) or (sender=target and recipient=actor);
   delete from friend_reactions where (viewer=actor and artist=target) or (viewer=target and artist=actor);
  elsif operation='react' then
   if not close_friend or em is null or em not in (chr(128293),chr(10084)||chr(65039),chr(128514),chr(128064)) then return '{"error":"Only friends can react."}'; end if;
   select to_jsonb(s)-'owner_hash' into item from showcase s where s.owner_hash=target and s.serial=sid;
   if item is null then
    select c into item from social_profiles a cross join lateral jsonb_array_elements(a.inventory) c where a.owner_hash=target and c->>'serial'=sid;
   end if;
   if item is null then return '{"error":"This card is no longer shared."}'; end if;
   delete from friend_events where author=actor and recipient=target and kind='reaction' and details->'copy'->>'serial'=sid;
   delete from friend_reactions where viewer=actor and artist=target and serial=sid and emoji=em;
   if not found then
    insert into friend_reactions values(actor,target,sid,em) on conflict(viewer,artist,serial) do update set emoji=excluded.emoji;
    insert into friend_events(author,recipient,kind,details) values(actor,target,'reaction',jsonb_build_object('copy',item,'emoji',em));
   end if;
  else return '{"error":"Unknown social action."}'; end if;  return '{"ok":true}';
end $$;
revoke all on function wikitcg_live.friend_actions(text,text,jsonb) from public,anon,authenticated,service_role;


revoke all on function wikitcg_live.friend_person(text,text) from public,anon,authenticated,service_role;
