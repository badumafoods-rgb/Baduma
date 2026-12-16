create or replace function baduma_private.handover(p_id uuid, p_cash integer)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  expected integer;
begin
  if auth.uid() is null or not baduma_private.has_permission('cash.handover') then
    raise insufficient_privilege;
  end if;
  if p_cash is null or p_cash < 0 then
    raise exception 'Enter the cash received from the driver';
  end if;

  perform 1 from public.orders
    where id = p_id and channel = 'delivery' and status = 'delivered_pending_handover'
    for update;
  if not found then
    raise exception 'Order is not awaiting handover';
  end if;

  select collected_lkr into expected from public.cash_settlements
    where order_id = p_id and delivery_payment_method = 'cash' and received_at is null
    for update;
  if not found then
    raise exception 'An unsettled cash collection is required';
  end if;
  if p_cash is distinct from expected then
    raise exception 'Cash must match the rider collection';
  end if;

  update public.cash_settlements
    set received_lkr = p_cash, received_by = auth.uid(), received_at = now()
    where order_id = p_id;
  update public.orders set status = 'closed' where id = p_id;
end;
$function$;
