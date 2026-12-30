create function public.f4_weights(actor uuid, days date[]) returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare d date; rec jsonb; result jsonb := '{}';
begin
 foreach d in array days loop
  for rec in select body from public.f4_records where owner=actor and kind='weight' and day<=d order by day desc,updated_at desc limit 1 loop
   result:=jsonb_set(result,array[d::text],rec->'kg');
  end loop;
 end loop;
 return result;
end; $$;
revoke all on function public.f4_weights(uuid,date[]) from public,anon,authenticated;
grant execute on function public.f4_weights(uuid,date[]) to service_role;
