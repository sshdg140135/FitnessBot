create function public.f4_login(uid uuid, verified boolean, token_hash text, lifetime integer)
returns integer language plpgsql security invoker set search_path=pg_catalog as $$
declare status integer;
begin
 status:=public.f4_access(uid,verified);
 if status=200 then perform public.f4_session(uid,token_hash,now()+lifetime*interval '1 second'); end if;
 return status;
end; $$;
revoke all on function public.f4_login(uuid,boolean,text,integer) from public,anon,authenticated;
grant execute on function public.f4_login(uuid,boolean,text,integer) to service_role;
