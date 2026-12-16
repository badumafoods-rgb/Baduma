-- POS dine-in bills stay in the POS channel for cash reconciliation and reporting.
alter table public.orders
  drop constraint orders_check,
  add constraint orders_check check (
    case
      when channel = 'pos' then
        table_id is null or (details->>'service_type') is not distinct from 'dine_in'
      else (channel = 'dine_in') = (table_id is not null)
    end
  );
