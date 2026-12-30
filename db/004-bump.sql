create function public.f4_bump(actor uuid, expected bigint) returns bigint language sql security invoker set search_path=pg_catalog as $$ update public.f4_users set revision=revision+1 where id=actor and revision=expected returning revision $$;
revoke all on function public.f4_bump(uuid,bigint) from public,anon,authenticated;
grant execute on function public.f4_bump(uuid,bigint) to service_role;
