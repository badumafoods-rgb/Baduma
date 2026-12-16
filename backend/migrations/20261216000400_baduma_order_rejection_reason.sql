begin;

-- Existing non-rejection callers keep the original dispatch signature.
CREATE OR REPLACE FUNCTION baduma_private.dispatch(p_id uuid, p_next text, p_rider uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not baduma_private.has_permission('orders.manage') then raise insufficient_privilege; end if;
 if p_next='rejected' then raise exception 'Use baduma_reject_order with a rejection reason' using errcode = '22023'; end if;
 if p_next='out_for_delivery' and not exists(select 1 from public.employees where user_id=p_rider and role='rider' and active and 'delivery.use'=any(permissions)) then raise exception 'Choose an active driver with delivery permission'; end if;
 update public.orders set status=p_next,rider_id=case when p_next='out_for_delivery' then p_rider else rider_id end
 where id=p_id and ((status='new' and p_next='accepted') or (status='accepted' and p_next='preparing') or (status='preparing' and p_next='ready') or (status='ready' and channel='delivery' and p_next='out_for_delivery') or (status='ready' and channel='dine_in' and p_next='closed'));
 if not found then raise exception 'Order changed or transition unavailable'; end if;
end $function$;

create function public.baduma_reject_order(p_order uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  reason text := btrim(p_reason);
begin
  if actor is null or not baduma_private.has_permission('orders.manage') then
    raise insufficient_privilege;
  end if;
  if reason is null or reason !~ '[^[:space:]]' or char_length(reason) > 500 then
    raise exception 'Enter a rejection reason of 1 to 500 characters' using errcode = '22023';
  end if;

  update public.orders
  set status = 'rejected',
      details = details || jsonb_build_object(
        'rejection_reason', reason, 'rejected_by', actor, 'rejected_at', now()
      )
  where id = p_order and status = 'new' and channel in ('delivery', 'dine_in');
  if not found then
    raise exception 'Order changed or rejection unavailable' using errcode = 'P0001';
  end if;
end;
$function$;

revoke execute on function public.baduma_reject_order(uuid, text) from public, anon;
grant execute on function public.baduma_reject_order(uuid, text) to authenticated;
notify pgrst, 'reload schema';

commit;
