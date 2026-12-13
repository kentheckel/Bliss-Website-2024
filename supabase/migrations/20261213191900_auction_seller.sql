do $migration$
declare definition text; amended text;
begin
 select pg_get_functiondef('wikitcg_live.wikitcg_pre_bounties(text,text,uuid,jsonb)'::regprocedure) into definition;
 amended:=replace(definition,'''ends'',a.ends,''closed'',a.closed','''seller'',md5(''profile/''||a.seller),''ends'',a.ends,''closed'',a.closed');
 if amended=definition then raise exception 'Auction browse projection changed'; end if;
 execute amended;
end $migration$;