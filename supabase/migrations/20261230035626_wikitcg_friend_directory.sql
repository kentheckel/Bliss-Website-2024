create function wikitcg_live.friend_directory(actor text,operation text,command jsonb)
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
     left join profiles p on p.owner_hash=h where h<>actor and length(q)>=2 and
      (strpos(lower(p.name),q)>0 or q=left(md5('profile/'||h),8) or q=md5('profile/'||h))
      order by (q=left(md5('profile/'||h),8)) desc,lower(p.name) limit 20) matches),'[]')); 
 end if;
 return '{"ok":true}';
end $$;
revoke all on function wikitcg_live.friend_directory(text,text,jsonb) from public,anon,authenticated,service_role;

