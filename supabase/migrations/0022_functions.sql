-- 6.1 updated_at auto-timestamp function (applied to all tables in 0023_triggers.sql)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 6.2 Create profile after signup
-- Triggered when a new user signs up. Creates the organisation and profile in
-- one atomic transaction for the first PM. For subsequent invited users, only
-- creates the profile.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_org_id   uuid;
  v_role     public.user_role;
  v_org_name text;
begin
  v_role     := (new.raw_user_meta_data->>'role')::public.user_role;
  v_org_name := new.raw_user_meta_data->>'org_name';
  v_org_id   := (new.raw_user_meta_data->>'org_id')::uuid;

  if v_role = 'procurement_manager' and v_org_id is null then
    insert into public.organisations (name, slug, currency)
    values (
      v_org_name,
      lower(regexp_replace(v_org_name, '[^a-zA-Z0-9]', '-', 'g')),
      coalesce(new.raw_user_meta_data->>'currency', 'USD')
    )
    returning id into v_org_id;
  end if;

  insert into public.profiles (id, org_id, full_name, role)
  values (
    new.id,
    v_org_id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    v_role
  );

  return new;
end;
$$;

-- 6.3 Auto-create evaluation on RFP creation
create or replace function public.create_evaluation_for_rfp()
returns trigger language plpgsql as $$
begin
  insert into public.evaluations (org_id, rfp_id) values (new.org_id, new.id);
  return new;
end;
$$;

-- 6.4 Auto-create contract on approval
create or replace function public.create_contract_on_approval()
returns trigger language plpgsql as $$
declare
  v_rfp public.rfps%rowtype;
begin
  if new.status = 'approved' and old.status = 'pending' then
    select * into v_rfp from public.rfps where id = new.rfp_id;

    insert into public.contracts (
      org_id, rfp_id, vendor_account_id, approval_request_id,
      title, start_date, end_date, currency
    ) values (
      new.org_id, new.rfp_id, new.vendor_account_id, new.id,
      v_rfp.title || ' — Contract',
      current_date,
      current_date + interval '1 year',
      coalesce((select currency from public.organisations where id = new.org_id), 'USD')
    );

    update public.rfp_vendor_entries
    set status = 'contracted'
    where rfp_id = new.rfp_id and vendor_account_id = new.vendor_account_id;
  end if;

  return new;
end;
$$;

-- 6.5 Validate criteria weights sum to 100
create or replace function public.validate_criteria_weights()
returns trigger language plpgsql as $$
declare
  v_total numeric;
begin
  select coalesce(sum(weight), 0) into v_total
  from public.evaluation_criteria
  where evaluation_id = new.evaluation_id
    and id != coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

  v_total := v_total + new.weight;

  -- Only enforce when evaluation is being confirmed (criteria_pending -> scored)
  -- During setup we allow partial weights
  if v_total > 100.01 then
    raise exception 'Criteria weights cannot exceed 100%%. Current total: %', v_total;
  end if;

  return new;
end;
$$;

-- 6.6 Contract expiry status updater (called by Vercel Cron)
create or replace function public.process_contract_renewals()
returns void language plpgsql security definer as $$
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
    end if;

    if v_days_remaining <= 0 and r.status != 'expired' then
      update public.contracts set status = 'expired' where id = r.id;
    end if;
  end loop;
end;
$$;

-- 4.3 Custom access token hook — injects user_type, role, org_id into the JWT
-- on every sign-in. RLS policies in 0021_rls.sql depend on these claims.
-- Must be registered manually in Supabase Dashboard -> Auth -> Hooks (see
-- 0026_auth_hook_registration.sql for the note on this manual step).
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb language plpgsql as $$
declare
  claims jsonb;
  v_profile public.profiles%rowtype;
  v_vendor  public.vendor_accounts%rowtype;
begin
  claims := event->'claims';

  -- Try internal user first
  select * into v_profile from public.profiles
  where id = (event->>'user_id')::uuid and is_active = true;

  if found then
    claims := jsonb_set(claims, '{app_metadata}', jsonb_build_object(
      'user_type', 'internal',
      'role',      v_profile.role,
      'org_id',    v_profile.org_id
    ));
  else
    -- Try vendor user
    select * into v_vendor from public.vendor_accounts
    where auth_user_id = (event->>'user_id')::uuid and is_active = true;

    if found then
      claims := jsonb_set(claims, '{app_metadata}', jsonb_build_object(
        'user_type', 'vendor',
        'role',      'vendor',
        'org_id',    v_vendor.org_id
      ));
    end if;
  end if;

  return jsonb_set(event, '{claims}', claims);
end;
$$;

-- Required grants for Supabase Auth to invoke this hook, and to prevent any
-- other role from calling it directly (Supabase Auth Hooks requirement).
grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;

grant all on table public.profiles to supabase_auth_admin;
grant all on table public.vendor_accounts to supabase_auth_admin;

create policy "auth_admin_read_profiles" on public.profiles
  as permissive for select to supabase_auth_admin using (true);

create policy "auth_admin_read_vendor_accounts" on public.vendor_accounts
  as permissive for select to supabase_auth_admin using (true);
