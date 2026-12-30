create function public.f4_log(actor uuid, rid uuid, payload_hash text, answer jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $$ insert into public.f4_receipts(owner,request_id,fingerprint,result) values(actor,rid,payload_hash,answer) returning result $$;
revoke all on function public.f4_log(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.f4_log(uuid,uuid,text,jsonb) to service_role;
