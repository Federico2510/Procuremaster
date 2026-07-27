-- The cron route needs to know exactly which contracts newly crossed into
-- 'expiring_soon' this run so it can send a renewal alert email for each —
-- the original function did the status update + in-app notification but
-- returned void, giving the caller no way to know which rows to email.
-- Behaviour is otherwise unchanged (still updates status, still inserts the
-- in-app notification) — this only adds a result set of newly-flagged rows.

drop function if exists public.process_contract_renewals();

create function public.process_contract_renewals()
returns table(
  out_contract_id uuid,
  out_org_id uuid,
  out_recipient_id uuid,
  out_title text,
  out_end_date date,
  out_days_remaining int
) language plpgsql security definer as $$
declare
  r public.contracts%rowtype;
  v_pm_id uuid;
  v_days_remaining int;
begin
  for r in
    select * from public.contracts
    where status in ('active', 'expiring_soon') and is_deleted = false
  loop
    v_days_remaining := (r.end_date - current_date);

    if v_days_remaining <= r.alert_days and r.status = 'active' then
      update public.contracts set status = 'expiring_soon' where id = r.id;

      select id into v_pm_id from public.profiles
      where org_id = r.org_id and role = 'procurement_manager' and is_active = true
      limit 1;

      insert into public.notifications (org_id, recipient_id, type, title, body, entity_type, entity_id)
      values (
        r.org_id, v_pm_id, 'renewal_alert',
        'Contract expiring in ' || v_days_remaining || ' days',
        r.title || ' expires on ' || r.end_date::text,
        'contract', r.id
      );

      out_contract_id := r.id;
      out_org_id := r.org_id;
      out_recipient_id := v_pm_id;
      out_title := r.title;
      out_end_date := r.end_date;
      out_days_remaining := v_days_remaining;
      return next;
    end if;

    if v_days_remaining <= 0 and r.status != 'expired' then
      update public.contracts set status = 'expired' where id = r.id;
    end if;
  end loop;
end;
$$;
