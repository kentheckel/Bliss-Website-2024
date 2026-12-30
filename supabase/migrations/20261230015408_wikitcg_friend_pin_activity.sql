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

revoke all on function wikitcg_live.pin_activity() from public,anon,authenticated;
