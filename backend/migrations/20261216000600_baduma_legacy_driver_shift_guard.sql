begin;

-- Preserve the legacy cash-only signature while enforcing the current workflow.
create or replace function public.baduma_deliver(p_id uuid, p_cash integer, p_signature text)
returns void
language sql
set search_path = ''
as $function$
  select public.baduma_driver_complete(p_id, p_cash, p_signature, 'cash', null)
$function$;

-- The current driver completion RPC invokes this internal writer as its owner.
revoke execute on function baduma_private.deliver(uuid, integer, text) from authenticated;

commit;
