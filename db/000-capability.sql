create function public.f4_capability(v integer) returns integer language sql security invoker set search_path = pg_catalog as $$ select v + 1 $$;
revoke all on function public.f4_capability(integer) from public, anon, authenticated;
grant execute on function public.f4_capability(integer) to service_role;
