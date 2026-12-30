create function public.f4_status(actor uuid, rid uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $$ select jsonb_build_object('hash',fingerprint,'result',result) from public.f4_receipts where owner=actor and request_id=rid $$;
revoke all on function public.f4_status(uuid,uuid) from public,anon,authenticated;
grant execute on function public.f4_status(uuid,uuid) to service_role;
