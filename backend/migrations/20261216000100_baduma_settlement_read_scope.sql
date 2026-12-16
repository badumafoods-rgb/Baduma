-- Settlement visibility is narrower than order visibility. The existing
-- admin_settlement_read policy continues to grant master admin access.
alter policy authorized_settlement_read on public.cash_settlements
to authenticated
using (
  exists (
    select 1
    from public.orders as delivery_order
    where delivery_order.id = cash_settlements.order_id
      and delivery_order.channel = 'delivery'
      and (
        (
          delivery_order.rider_id = (select auth.uid())
          and (select public.baduma_has_permission('delivery.use'))
        )
        or (
          delivery_order.status in ('delivered_pending_handover', 'closed')
          and (select public.baduma_has_permission('cash.handover'))
        )
      )
  )
);
