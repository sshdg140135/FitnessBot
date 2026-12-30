create function public.f4_window(actor uuid, first_day date, until_day date, target text) returns setof jsonb language sql security invoker set search_path=pg_catalog as $$
select r.body from public.f4_records r where r.owner=actor and not (r.body @> '{"deleted":true}') and
 (r.kind in ('library','template') or (r.kind='workout' and
 (r.id=target or (r.day>=first_day and r.day<until_day) or r.body->>'state'='active' or r.body @> '{"review":true}')))
$$;
revoke all on function public.f4_window(uuid,date,date,text) from public,anon,authenticated;
grant execute on function public.f4_window(uuid,date,date,text) to service_role;
