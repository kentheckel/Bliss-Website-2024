-- Preserve the original sharing, search and link behavior. Dispatch new settings only
-- after the existing authenticated RPC has locked the caller and checked the revision.
alter function wikitcg_live.friend_directory(text,text,jsonb) rename to friend_directory_base;
create function wikitcg_live.friend_directory(actor text,operation text,command jsonb)
returns jsonb language plpgsql set search_path=pg_catalog,wikitcg_live,pg_temp as $$
begin
 if operation in ('identity','askName') then return collector_settings(actor,operation,command); end if;
 if operation='inbox' then return collector_inbox(actor); end if;
 if operation in ('display','home','status','pin','feature') and command ? 'snapshot' then
   perform refresh_display(actor,command->'snapshot');
 end if;
 if operation='display' then return '{"ok":true}'; end if;
 if operation in ('feature','pin') then return collector_pin(actor,operation,command); end if;
 if operation='status' then return friend_directory_base(actor,operation,command)||'{"setPin":true}'::jsonb; end if;
 return friend_directory_base(actor,operation,command);
end $$;
revoke all on function wikitcg_live.friend_directory(text,text,jsonb) from public,anon,authenticated,service_role;
