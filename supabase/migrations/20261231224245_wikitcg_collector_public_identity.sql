-- Called under the existing per-collector lock, from the service role only.
create or replace function wikitcg_live.collector_settings(actor text,operation text,command jsonb)
returns jsonb language plpgsql set search_path=pg_catalog,wikitcg_live,pg_temp as $$
declare
 target text;
 current_profile jsonb;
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
   update friend_events set kind='nameResolved' where recipient=actor and kind='askName';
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
 return '{"error":"Unknown profile setting."}';
end $$;
revoke all on function wikitcg_live.collector_settings(text,text,jsonb) from public,anon,authenticated,service_role;
