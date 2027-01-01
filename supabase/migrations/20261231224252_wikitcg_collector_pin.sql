create function wikitcg_live.collector_pin(actor text,operation text,command jsonb)
returns jsonb language plpgsql set search_path=pg_catalog,wikitcg_live,pg_temp as $$
declare
 sid text:=command->>'serial'; snap jsonb:=command->'snapshot'; item jsonb;
 capacity int; requested boolean:=command->'enabled'='true';
begin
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
revoke all on function wikitcg_live.collector_pin(text,text,jsonb) from public,anon,authenticated,service_role;
