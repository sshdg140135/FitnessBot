create function public.f4_access(uid uuid, verified boolean) returns integer language plpgsql security invoker set search_path=pg_catalog as $$
begin
perform id from public.f4_users where id=uid and enabled and coalesce(retry_at,now())<=now() for update;
if not found then return 429; end if;
if verified then
update public.f4_users set failures=0,retry_at=null where id=uid;
return 200;
end if;
if public.f4_failure(uid)>=5 then
update public.f4_users set failures=0,retry_at=now()+interval '5 minutes' where id=uid;
end if;
return 401;
end; $$;
revoke all on function public.f4_access(uuid,boolean) from public,anon,authenticated;
grant execute on function public.f4_access(uuid,boolean) to service_role;
