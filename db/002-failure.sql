create function public.f4_failure(uid uuid) returns integer language sql security invoker set search_path=pg_catalog as $$ update public.f4_users set failures=failures+1 where id=uid returning failures $$;
revoke all on function public.f4_failure(uuid) from public,anon,authenticated;
grant execute on function public.f4_failure(uuid) to service_role;
