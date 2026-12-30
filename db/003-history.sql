create function public.f4_history(actor uuid, target text, exercise text, page_offset integer) returns setof jsonb language sql security invoker set search_path=pg_catalog as $$
select r.body from public.f4_records r where r.owner=actor and r.kind='workout' and r.id<>target
 and not (r.body @> '{"deleted":true}') and r.body @> jsonb_build_object('items',jsonb_build_array(
 jsonb_build_object('exercise',jsonb_build_object('id',exercise),'sets','[{"done":true}]'::jsonb)))
 order by r.day desc,r.body->>'start' desc nulls last,r.id limit 6 offset page_offset
$$;
revoke all on function public.f4_history(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.f4_history(uuid,text,text,integer) to service_role;
