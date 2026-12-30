create function public.f4_store(actor uuid, item jsonb) returns void language plpgsql security invoker set search_path=pg_catalog as $$
begin
 update public.f4_records set body=item,day=(item->>'day')::date,updated_at=now()
 where owner=actor and id=item->>'id';
 if not found then
 insert into public.f4_records(owner,id,kind,day,body) values(actor,item->>'id',item->>'kind',(item->>'day')::date,item);
 end if;
end; $$;
revoke all on function public.f4_store(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.f4_store(uuid,jsonb) to service_role;
