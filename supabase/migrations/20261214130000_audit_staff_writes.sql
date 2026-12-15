-- S9.1: audit_log writers (Plan §7 "Logging and audit": every admin write is recorded).
--
-- 1. audit_staff_write(): an AFTER trigger on every table staff can write through RLS. It records
--    who (staff id + name), what (insert/update/delete, table, row id) and the change: the new
--    row, the old row, or only the columns that changed ({col: {from, to}}). Writes without an
--    end-user session (service role, migrations, cron) are skipped: the server logs those itself
--    with write_audit(), so nothing is recorded twice.
-- 2. write_audit(): for staff RPCs (S10+) and service-role server actions (e.g. inviting staff
--    through the Auth admin API) that change rows the trigger does not cover.

create or replace function public.audit_staff_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff public.staff_profiles;
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_diff jsonb := '{}'::jsonb;
  v_key text;
begin
  if auth.uid() is null then
    return null;
  end if;
  select * into v_staff from public.staff_profiles where user_id = auth.uid();

  if tg_op = 'INSERT' then
    v_diff := jsonb_build_object('new', v_new);
  elsif tg_op = 'DELETE' then
    v_diff := jsonb_build_object('old', v_old);
  else
    for v_key in select jsonb_object_keys(v_new) loop
      if v_key <> 'updated_at' and v_new -> v_key is distinct from v_old -> v_key then
        v_diff := v_diff || jsonb_build_object(
          v_key, jsonb_build_object('from', v_old -> v_key, 'to', v_new -> v_key)
        );
      end if;
    end loop;
    if v_diff = '{}'::jsonb then
      return null; -- a save that changed nothing
    end if;
  end if;

  insert into public.audit_log (actor, actor_label, action, table_name, row_id, diff)
  values (
    v_staff.id,
    coalesce(v_staff.name, 'unknown user'),
    lower(tg_op),
    tg_table_name,
    coalesce(v_new ->> 'id', v_old ->> 'id'),
    v_diff
  );
  return null;
end;
$$;

do $$
declare
  t text;
begin
  -- Every table with a staff insert/update/delete policy (S1.4 RLS matrix).
  foreach t in array array[
    'categories', 'products', 'product_images', 'services', 'gallery_designs', 'design_images',
    'offers', 'offer_targets', 'coupons', 'opening_hours', 'closures', 'delivery_areas',
    'shop_settings', 'bank_details', 'staff_profiles', 'customers', 'customer_notes'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I
         for each row execute function public.audit_staff_write()',
      t || '_audit', t
    );
  end loop;
end;
$$;

-- write_audit(actor, action, table, row_id, diff): one audit row from server code or an RPC.
-- p_actor is a staff_profiles id (the server takes it from the verified session); its name is
-- copied so the entry stays readable after the staff row is gone. Returns the new entry id.
create or replace function public.write_audit(
  p_actor uuid,
  p_action text,
  p_table text default null,
  p_row_id text default null,
  p_diff jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if nullif(btrim(coalesce(p_action, '')), '') is null then
    raise exception 'validation' using errcode = 'P0001', detail = '{"field":"action"}';
  end if;
  insert into public.audit_log (actor, actor_label, action, table_name, row_id, diff)
  values (
    p_actor,
    coalesce((select s.name from public.staff_profiles s where s.id = p_actor), 'system'),
    p_action,
    p_table,
    p_row_id,
    coalesce(p_diff, '{}'::jsonb)
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- Only the server (service role) and other definer functions may write entries.
revoke all on function public.audit_staff_write() from public, anon, authenticated;
revoke all on function public.write_audit(uuid, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.write_audit(uuid, text, text, text, jsonb) to service_role;
