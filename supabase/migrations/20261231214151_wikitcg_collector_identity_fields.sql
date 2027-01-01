-- Public profile details stay separate from opt-in friend inventory.
alter table wikitcg_live.social_profiles
 add column about text not null default '' check (length(about)<=96),
 add column theme text not null default 'Pine' check (theme in ('Pine','Ocean','Claret','Ochre')),
 add column featured_serial text;
