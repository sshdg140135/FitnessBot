create function public.f4_previous(actor uuid, target text, exercises text[]) returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare key text; rec jsonb; result jsonb := '{}';
begin
 foreach key in array exercises loop
  for rec in select public.f4_history(actor,target,key,0) loop
   result:=jsonb_set(result,array[key],rec);
   exit;
  end loop;
 end loop;
 return result;
end; $$;
revoke all on function public.f4_previous(uuid,text,text[]) from public,anon,authenticated;
grant execute on function public.f4_previous(uuid,text,text[]) to service_role;
