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


