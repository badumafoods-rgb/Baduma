begin;

-- Match the route Edge Function: round meters before applying whole-km billing.
create or replace function baduma_private.confirm_delivery_distance(p_order uuid, p_km numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  meters integer;
  fee integer;
begin
  if auth.uid() is null or not baduma_private.has_permission('orders.manage') then
    raise insufficient_privilege;
  end if;
  if p_km is null or p_km < 0 or p_km > 100 then
    raise exception 'Enter a delivery distance from 0 to 100 km' using errcode = '22023';
  end if;

  meters := round(p_km * 1000)::integer;
  perform 1 from public.orders where id = p_order and channel = 'delivery'
    and status in ('new', 'accepted', 'preparing', 'ready') for update;
  if not found then
    raise exception 'Delivery amount is locked after dispatch';
  end if;
  select ceil(greatest(0, meters - free_delivery_meters) / 1000.0)
    * delivery_lkr_per_km into fee from public.restaurant_settings where singleton;
  if fee is null then
    raise exception 'Delivery pricing is not configured';
  end if;
  update public.orders set final_delivery_lkr = fee,
    final_distance_meters = meters,
    details = details || jsonb_build_object(
      'distance_confirmed', true, 'confirmed_distance_km', meters / 1000.0
    )
    where id = p_order;
end;
$function$;
-- The customer quote uses the same canonical meter precision.
create or replace function public.baduma_place_order(
  p_details jsonb, p_items jsonb, p_request uuid,
  p_cash integer default null, p_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  distance_km numeric;
begin
  if p_details->>'mode' = 'pos' then
    raise exception 'Use the POS register for staff sales';
  end if;
  if p_details->>'mode' = 'delivery' then
    distance_km := (p_details->>'distance')::numeric;
    if distance_km is null or distance_km < 0 or distance_km > 100 then
      raise exception 'Enter a delivery distance from 0 to 100 km' using errcode = '22023';
    end if;
    p_details := jsonb_set(p_details, '{distance}', to_jsonb(round(distance_km, 3)));
  end if;
  return baduma_private.place_order(p_details, p_items, p_request, p_cash, p_code);
end;
$function$;
commit;
