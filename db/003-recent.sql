create function public.f4_past(actor uuid, target text, exercise text, page_offset integer) returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare docs jsonb := '[]'; item jsonb;
begin
 if exercise is null then return docs; end if;
 for item in select public.f4_history(actor,target,exercise,page_offset) loop docs:=docs || item; end loop;
 return docs;
end; $$;
revoke all on function public.f4_past(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.f4_past(uuid,text,text,integer) to service_role;
