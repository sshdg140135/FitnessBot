create function public.f4_read(token_hash text, first_day date, until_day date, target text, exercise text, page_offset integer, receipt uuid)
returns jsonb language sql security invoker set search_path=pg_catalog as $$
select jsonb_build_object('owner',id,'version',revision,'docs',public.f4_docs(id,first_day,until_day,target),'history',public.f4_past(id,target,exercise,page_offset),'ack',public.f4_status(id,receipt))
from public.f4_users where id=public.f4_actor(token_hash)
$$;
revoke all on function public.f4_read(text,date,date,text,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.f4_read(text,date,date,text,text,integer,uuid) to service_role;
