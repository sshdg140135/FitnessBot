create function public.f4_commit(token_hash text, actor uuid, expected bigint, rid uuid, payload_hash text, changes jsonb, object_id text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare item jsonb; prior jsonb;
begin
 if actor is distinct from public.f4_actor(token_hash) then return jsonb_build_object('error',401); end if;
 perform id from public.f4_users where id=actor for update;
 prior:=public.f4_status(actor,rid);
 if prior->>'hash'=payload_hash then return prior->'result'; end if;
 if prior is not null or public.f4_bump(actor,expected) is null then return jsonb_build_object('error',409); end if;
 for item in select value from jsonb_array_elements(changes) loop perform public.f4_store(actor,item); end loop;
 return public.f4_log(actor,rid,payload_hash,jsonb_build_object('id',object_id,'version',expected+1));
end; $$;
revoke all on function public.f4_commit(text,uuid,bigint,uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.f4_commit(text,uuid,bigint,uuid,text,jsonb,text) to service_role;
