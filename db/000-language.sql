create function public.f4_language(v integer) returns integer language plpgsql security invoker set search_path=pg_catalog as $$ begin return v + 1; end; $$;
revoke all on function public.f4_language(integer) from public,anon,authenticated;
grant execute on function public.f4_language(integer) to service_role;
