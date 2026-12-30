create function wikitcg_live.collector_view(actor text,operation text,command jsonb)
returns jsonb language plpgsql set search_path=pg_catalog,wikitcg_live,pg_temp as $$
declare
 sid text:=command->>'serial'; snap jsonb:=command->'snapshot'; info jsonb;target text; who jsonb; close_friend boolean; other social_profiles%rowtype; visible boolean;
begin
  select h into target from (select owner_hash h from social_profiles union select owner_hash from profiles union select owner_hash from showcase) u
    where md5('profile/'||h)=command->>'id';
  if target is null then return '{"error":"Collector unavailable. Check their code."}'; end if;
  who:=friend_person(actor,target);
  close_friend:=who->>'relation'='friend';
  if operation='profile' then
   select * into other from social_profiles where owner_hash=target;
   select stats into info from profiles where owner_hash=target;
   visible:=actor=target or (close_friend and other.sharing);
   return who||jsonb_build_object('sharing',coalesce(other.sharing,false),'activity',coalesce(other.activity,false),
    'updatedAt',case when visible then other.updated_at end,
    'museum',coalesce(jsonb_typeof(info->'museum')='object',false),'exhibits',coalesce(info->'exhibits','[]'),
    'collection',case when target=actor then snap->'inventory' when visible then other.inventory end,
    'books',case when target=actor then snap->'books' when visible then other.books else '[]' end,
    'wishlist',case when target=actor then snap->'wishes' when visible then other.wishes else '[]' end,
    'forTrade',coalesce((select jsonb_agg(c) from jsonb_array_elements(other.inventory) c where (actor=target or close_friend) and c->>'serial'=any(other.trade_serials)),'[]'),
    'reactions',coalesce((select jsonb_object_agg(r.serial,r.summary) from
     (select x.serial,jsonb_agg(jsonb_build_object('emoji',x.emoji,'count',x.n,'mine',x.mine)) summary from
      (select serial,emoji,count(*) n,bool_or(viewer=actor) mine from friend_reactions where artist=target and (actor=target or close_friend)
       and (visible or serial=any(other.trade_serials) or exists(select from showcase s where s.owner_hash=target and s.serial=friend_reactions.serial)) group by serial,emoji) x group by x.serial) r),'{}'));
  end if;
  return '{}';
end $$;
revoke all on function wikitcg_live.collector_view(text,text,jsonb) from public,anon,authenticated,service_role;

