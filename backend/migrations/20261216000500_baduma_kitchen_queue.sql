begin;

-- Return preparation fields only. Reuse orders, order_items and their status guard.
create function public.baduma_kitchen_queue()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not (
    baduma_private.has_permission('kitchen.use') or baduma_private.has_permission('orders.manage')
  ) then
    raise insufficient_privilege;
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', queued.id, 'channel', queued.channel, 'status', queued.status,
      'created_at', queued.created_at, 'table', queued.table_label,
      'items', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'item_name', i.item_name, 'variant_label', i.variant_label, 'quantity', i.quantity
        ) order by i.id), '[]'::jsonb)
        from public.order_items i where i.order_id = queued.id
      )
    ) order by queued.created_at, queued.id), '[]'::jsonb)
    from (
      select o.id, o.channel, o.status, o.created_at, t.label as table_label
      from public.orders o left join public.dining_tables t on t.id = o.table_id
      where o.channel in ('delivery', 'dine_in') and o.status in ('accepted', 'preparing', 'ready')
      order by o.created_at, o.id
      limit 100
    ) queued
  );
end;
$function$;

create function public.baduma_kitchen_transition(p_order uuid, p_next text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not (
    baduma_private.has_permission('kitchen.use') or baduma_private.has_permission('orders.manage')
  ) then
    raise insufficient_privilege;
  end if;

  if p_next is null or p_next not in ('preparing', 'ready') then
    raise exception 'Kitchen can move orders to preparing or ready' using errcode = '22023';
  end if;

  update public.orders set status = p_next
  where id = p_order and channel in ('delivery', 'dine_in')
    and ((status = 'accepted' and p_next = 'preparing') or (status = 'preparing' and p_next = 'ready'));
  if not found then
    raise exception 'Order changed or kitchen transition unavailable' using errcode = 'P0001';
  end if;
end;
$function$;

revoke execute on function public.baduma_kitchen_queue(), public.baduma_kitchen_transition(uuid,text) from public, anon;
grant execute on function public.baduma_kitchen_queue(), public.baduma_kitchen_transition(uuid,text) to authenticated;
notify pgrst, 'reload schema';

commit;
