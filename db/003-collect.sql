create function public.f4_docs(actor uuid, first_day date, until_day date, target text) returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare docs jsonb := '[]'; item jsonb;
begin
 for item in select public.f4_window(actor,first_day,until_day,target) loop docs:=docs || item; end loop;
 return docs;
end; $$;
revoke all on function public.f4_docs(uuid,date,date,text) from public,anon,authenticated;
grant execute on function public.f4_docs(uuid,date,date,text) to service_role;
