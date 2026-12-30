create function public.f4_session(uid uuid, token_hash text, expiration timestamptz) returns uuid language sql security invoker set search_path=pg_catalog as $$ insert into public.f4_sessions(owner,digest,expires) values(uid,token_hash,expiration) returning owner $$;
revoke all on function public.f4_session(uuid,text,timestamptz) from public,anon,authenticated;
grant execute on function public.f4_session(uuid,text,timestamptz) to service_role;
