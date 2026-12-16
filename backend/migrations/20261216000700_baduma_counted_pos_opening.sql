begin;

alter table public.baduma_pos_shifts
  add column opening_counts jsonb,
  add column opening_request_id uuid;

create unique index baduma_pos_opening_request_idx
  on public.baduma_pos_shifts (operator_id, opening_request_id)
  where opening_request_id is not null;

-- Keep the existing amount-only RPC for the current client during rollout.
create function public.baduma_pos_start_counted_shift(p_counts jsonb, p_request uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  denominations constant jsonb :=
    '{"coin_1":1,"coin_2":2,"coin_5":5,"coin_10":10,"coin_20":20,"note_20":20,"note_50":50,"note_100":100,"note_200":200,"note_500":500,"note_1000":1000,"note_2000":2000,"note_5000":5000}';
  denomination record;
  count_text text;
  opening_total bigint := 0;
  current_shift public.baduma_pos_shifts;
begin
  if actor is null or not public.baduma_has_permission('pos.use') then
    raise insufficient_privilege;
  end if;

  if p_request is null or p_counts is null or jsonb_typeof(p_counts) <> 'object' then
    raise exception 'Enter the opening denominations and a request ID' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_object_keys(p_counts)) <> 13 then
    raise exception 'Enter all 13 opening denomination counts' using errcode = '22023';
  end if;

  for denomination in select key, value::integer as rupees from jsonb_each_text(denominations)
  loop
    count_text := p_counts->>denomination.key;
    if jsonb_typeof(p_counts->denomination.key) is distinct from 'number'
      or coalesce(count_text, '') !~ '^[0-9]{1,6}$' then
      raise exception 'Enter a whole-number count for each opening denomination' using errcode = '22023';
    end if;
    opening_total := opening_total + denomination.rupees::bigint * count_text::integer;
  end loop;

  if opening_total > 2147483647 then
    raise exception 'Opening cash exceeds the supported amount' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(58436019, hashtext(actor::text));
  select * into current_shift from public.baduma_pos_shifts
    where operator_id = actor and opening_request_id = p_request;
  if found then
    if current_shift.opening_counts is distinct from p_counts then
      raise exception 'Opening request already used with different counts' using errcode = '23505';
    end if;
    return current_shift.id;
  end if;

  insert into public.baduma_pos_shifts (operator_id, opening_lkr, opening_counts, opening_request_id)
    values (actor, opening_total::integer, p_counts, p_request)
    on conflict (operator_id) where closed_at is null do nothing
    returning * into current_shift;
  if found then
    return current_shift.id;
  end if;
  raise exception 'A POS shift is already open' using errcode = '23505';
end;
$function$;

revoke all on function public.baduma_pos_start_counted_shift(jsonb, uuid) from public, anon;
grant execute on function public.baduma_pos_start_counted_shift(jsonb, uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
