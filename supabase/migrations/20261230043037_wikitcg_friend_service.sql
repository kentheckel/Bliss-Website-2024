create function public.wikitcg_social(actor text,operation text,command jsonb)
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
    'incoming',(select count(*) from friendships where recipient=actor and not accepted));
 end if;
 if operation<>'refresh' then insert into social_profiles(owner_hash) values(actor) on conflict do nothing; end if;
 select * into me from social_profiles where owner_hash=actor for update;
 if not found then return '{"ok":true}'; end if;
 if operation='privacy' then
  update social_profiles set sharing=command->'sharing'='true',activity=command->'activity'='true' where owner_hash=actor returning * into me;
  if not me.activity then delete from friend_events where author=actor and kind in ('pull','race','binder'); end if;
 end if;
 if snap is not null then
  if rev<me.revision then return '{"error":"Collection changed. Refresh and try again."}'; end if;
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
   if me.activity and rev>me.revision then
    insert into friend_events(author,kind,details) select actor,e->>'kind',e-'kind' from jsonb_array_elements(snap->'events') e;
   end if;
  end if;
 end if;
 if operation in ('mark','privacy','refresh') then return '{"ok":true}'; end if;
 if operation='profile' then return collector_view(actor,operation,command); end if;
 if operation in ('request','accept','remove','react') then return friend_actions(actor,operation,command); end if;
 return friend_directory(actor,operation,command);
end $$;
revoke all on function public.wikitcg_social(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.wikitcg_social(text,text,jsonb) to service_role;

