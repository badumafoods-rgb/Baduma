begin;

create or replace function public.baduma_driver_complete(
  p_order uuid, p_amount integer, p_signature text, p_method text, p_reference text
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  order_status text;
  arrived boolean;
  open_shift boolean;
  image_prefix constant text := 'data:image/png;base64,';
  transfer_ref text := case when p_method = 'transfer' then btrim(p_reference) end;
begin
  if actor is null or public.baduma_staff_role() is distinct from 'rider'
    or not public.baduma_has_permission('delivery.use') then
    raise insufficient_privilege;
  end if;
  if p_amount is null or p_amount < 0 or p_method is null or p_method not in ('cash', 'transfer')
    or (p_method = 'transfer' and coalesce(length(transfer_ref), 0) not between 1 and 120) then
    raise exception 'Enter a valid amount and payment method with any required reference' using errcode = '22023';
  end if;

  -- Keep the same lock order as driver shift closing and arrival.
  perform 1 from public.baduma_driver_shifts
    where driver_id = actor and closed_at is null for update;
  open_shift := found;
  select status, details ? 'arrived_at' into order_status, arrived
    from public.orders where id = p_order and rider_id = actor and channel = 'delivery' for update;
  if not found then
    raise exception 'Delivery is unavailable to this driver';
  end if;

  if order_status in ('delivered_pending_handover', 'closed') then
    if exists (
      select 1 from public.cash_settlements
      where order_id = p_order and collected_lkr = p_amount
        and delivery_payment_method = p_method
        and delivery_payment_reference is not distinct from transfer_ref
        and signature_object_path = p_signature
    ) then
      return;
    end if;
    raise exception 'Delivery was already completed with different payment or signature data' using errcode = '23505';
  end if;
  if not open_shift then
    raise exception 'Start your driver shift first';
  end if;
  if order_status <> 'out_for_delivery' or arrived is not true then
    raise exception 'Mark arrival before completing delivery';
  end if;

  if p_signature is null or length(p_signature) not between 100 and 300000
    or not starts_with(p_signature, image_prefix) then
    raise exception 'Capture a PNG customer signature' using errcode = '22023';
  end if;
  begin
    if substring(decode(substr(p_signature, length(image_prefix) + 1), 'base64') for 8)
      <> decode('89504e470d0a1a0a', 'hex') then
      raise exception 'Capture a PNG customer signature' using errcode = '22023';
    end if;
  exception when invalid_parameter_value then
    raise exception 'Capture a PNG customer signature' using errcode = '22023';
  end;

  perform baduma_private.deliver(p_order, p_amount, p_signature);
  update public.cash_settlements set delivery_payment_method = p_method,
    delivery_payment_reference = transfer_ref where order_id = p_order;
end;
$function$;
commit;
