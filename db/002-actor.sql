create function public.f4_actor(token_hash text) returns uuid language sql security invoker set search_path=pg_catalog as $$ select u.id from public.f4_users u join public.f4_sessions s on s.owner=u.id where s.digest=token_hash and not s.revoked and s.expires>now() and u.enabled $$;
revoke all on function public.f4_actor(text) from public, anon, authenticated;
grant execute on function public.f4_actor(text) to service_role;
