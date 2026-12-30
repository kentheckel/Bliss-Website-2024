create function wikitcg_live.friend_actions(actor text,operation text,command jsonb)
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

