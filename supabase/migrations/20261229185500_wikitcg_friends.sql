-- Social data stays outside the market's public profiles.stats projection.
create table wikitcg_live.social_profiles(
 owner_hash text primary key, revision bigint not null default -1, updated_at timestamptz,
 sharing boolean not null default false, activity boolean not null default false,
 inventory jsonb not null default '[]', trade_serials text[] not null default '{}',
 books jsonb not null default '[]', wishes jsonb not null default '[]', totals jsonb not null default '{}',
 through_id bigint not null default 0
);
create table wikitcg_live.friendships(
 sender text not null, recipient text not null, accepted boolean not null default false,
 created_at timestamptz not null default now(), check(sender<>recipient),primary key(sender,recipient)
);
create unique index friends_once on wikitcg_live.friendships(least(sender,recipient),greatest(sender,recipient));
create index friend_inbox on wikitcg_live.friendships(recipient,accepted);
create table wikitcg_live.shared_cards(
 owner_hash text not null, serial text not null, token uuid not null unique default gen_random_uuid(),
 piece jsonb not null, primary key(owner_hash,serial)
);
create table wikitcg_live.friend_events(
 id bigint generated always as identity primary key, author text not null, recipient text,
 kind text not null, details jsonb not null default '{}', created_at timestamptz not null default now()
);
create index friend_recent on wikitcg_live.friend_events(author,id desc);
create table wikitcg_live.friend_reactions(
 viewer text not null, artist text not null, serial text not null, emoji text not null,
 primary key(viewer,artist,serial), check(viewer<>artist)
);
alter table wikitcg_live.social_profiles enable row level security;
alter table wikitcg_live.friendships enable row level security;
alter table wikitcg_live.shared_cards enable row level security;
alter table wikitcg_live.friend_events enable row level security;
alter table wikitcg_live.friend_reactions enable row level security;
revoke all on wikitcg_live.social_profiles,wikitcg_live.friendships,wikitcg_live.shared_cards,
 wikitcg_live.friend_events,wikitcg_live.friend_reactions from public,anon,authenticated;

create function wikitcg_live.friend_person(viewer text,who text)
returns jsonb language sql stable set search_path=pg_catalog,wikitcg_live as $$
 select jsonb_build_object('id',uid,'code',left(uid,8),'name',coalesce(nullif(p.name,''),'Collector '||left(uid,6)),
 'avatar',coalesce(p.avatar,''),'relation',case when who=viewer then 'self' when f.accepted then 'friend'
 when f.sender=viewer then 'outgoing' when f.recipient=viewer then 'incoming' else 'none' end,
 'pins',coalesce((select jsonb_agg(to_jsonb(s)-'owner_hash') from showcase s where s.owner_hash=who),'[]'),
 'total',coalesce(a.totals->'total',p.stats->'total','0'),
 'packs',coalesce(a.totals->'packs',p.stats->'packs','0'),
 'completed',coalesce(a.totals->'completed',p.stats->'completed','0'))
 from (select md5('profile/'||who) as uid) ids left join profiles p on p.owner_hash=who
 left join social_profiles a on a.owner_hash=who
 left join friendships f on (f.sender=who and f.recipient=viewer) or (f.sender=viewer and f.recipient=who)
$$;

create function wikitcg_live.friend_feed(viewer text) returns setof wikitcg_live.friend_events
 language sql stable set search_path=pg_catalog,wikitcg_live as $$
 select e.* from friend_events e join friendships f on f.accepted and
 ((f.sender=viewer and f.recipient=e.author) or (f.recipient=viewer and f.sender=e.author))
 left join social_profiles p on p.owner_hash=e.author
 where (e.recipient=viewer or e.recipient is null) and e.created_at>=f.created_at
 and e.created_at>now()-interval '30 days'
 and (e.kind in ('friend','reaction') or (e.kind='pin' and exists(select from showcase s
 where s.owner_hash=e.author and s.serial=e.details->'copy'->>'serial')) or (e.kind in ('pull','race','binder') and p.activity))
 order by e.id desc limit 40
$$;
create function wikitcg_live.pin_activity() returns trigger language plpgsql set search_path=pg_catalog,wikitcg_live as $$
begin
 if tg_op='DELETE' then
  delete from friend_events where author=old.owner_hash and kind='pin' and details->'copy'->>'serial'=old.serial;
  return old;
 end if;
 insert into friend_events(author,kind,details) values(new.owner_hash,'pin',jsonb_build_object('copy',to_jsonb(new)-'owner_hash'));
 return new;
end $$;
create trigger friend_pin after insert or delete on wikitcg_live.showcase for each row execute function wikitcg_live.pin_activity();

create function public.wikitcg_social(actor text,operation text,command jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,wikitcg_live as $$
declare
 target text; me social_profiles%rowtype; other social_profiles%rowtype; who jsonb; visible boolean; close_friend boolean;
 q text:=lower(trim(command->>'q')); sid text:=command->>'serial'; item jsonb; info jsonb; card_link uuid;
 snap jsonb:=command->'snapshot'; rev bigint:=(snap->>'revision')::bigint; can_trade text[]; em text:=command->>'emoji';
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
 else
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
   if not close_friend or em is null or em not in ('🔥','❤️','😂','👀') then return '{"error":"Only friends can react."}'; end if;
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
  else return '{"error":"Unknown social action."}'; end if;
 end if;
 return '{"ok":true}';
end $$;
revoke all on function public.wikitcg_social(text,text,jsonb),wikitcg_live.friend_person(text,text),wikitcg_live.friend_feed(text),wikitcg_live.pin_activity() from public,anon,authenticated;
grant execute on function public.wikitcg_social(text,text,jsonb) to service_role;
