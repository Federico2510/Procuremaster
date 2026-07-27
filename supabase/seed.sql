-- Local development seed data only. Never run against production.
-- All internal users share the password: Password123!

do $$
declare
  v_org_id       uuid;
  v_pm_id        uuid := '10000000-0000-0000-0000-000000000001';
  v_dh_id        uuid := '10000000-0000-0000-0000-000000000002';
  v_fa_id        uuid := '10000000-0000-0000-0000-000000000003';
  v_vendor1_id   uuid := '20000000-0000-0000-0000-000000000001';
  v_vendor2_id   uuid := '20000000-0000-0000-0000-000000000002';
  v_requirement_id uuid;
  v_rfp_id       uuid;
begin
  -- 1. Procurement Manager — signup creates the organisation via handle_new_user()
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_pm_id, 'authenticated', 'authenticated',
    'pm@acme-demo.test', crypt('Password123!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object(
      'role', 'procurement_manager',
      'org_name', 'Acme Procurement Co',
      'full_name', 'Priya Patel',
      'currency', 'USD'
    ), now(), now(), '', '', '', ''
  );

  select id into v_org_id from public.organisations where slug = 'acme-procurement-co';

  -- 2. Department Head — joins the existing org (org_id passed explicitly)
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_dh_id, 'authenticated', 'authenticated',
    'dept-head@acme-demo.test', crypt('Password123!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object(
      'role', 'department_head',
      'org_id', v_org_id::text,
      'full_name', 'Jordan Lee'
    ), now(), now(), '', '', '', ''
  );

  -- 3. Finance Approver — joins the existing org
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_fa_id, 'authenticated', 'authenticated',
    'finance@acme-demo.test', crypt('Password123!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object(
      'role', 'finance_approver',
      'org_id', v_org_id::text,
      'full_name', 'Morgan Reyes'
    ), now(), now(), '', '', '', ''
  );

  update public.profiles set onboarding_complete = true where id = v_pm_id;

  -- 4. Two vendor accounts — pending invites, not yet activated (no auth_user_id)
  insert into public.vendor_accounts (id, org_id, company_name, contact_name, email, is_active)
  values
    (v_vendor1_id, v_org_id, 'CloudStore Solutions', 'Alex Chen', 'alex@cloudstore-demo.test', false),
    (v_vendor2_id, v_org_id, 'DataVault Systems', 'Sam Okafor', 'sam@datavault-demo.test', false);

  -- 5. One sample requirement, raised by the Department Head
  insert into public.requirements (org_id, raised_by, title, description, department, budget_estimate, required_by, priority, status)
  values (
    v_org_id, v_dh_id, 'Cloud storage vendor for engineering team',
    'We need a secure, scalable cloud storage provider for the engineering team''s build artifacts and backups.',
    'Engineering', 50000, current_date + interval '60 days', 'high', 'in_progress'
  )
  returning id into v_requirement_id;

  -- 6. One sample RFP, linked to the requirement above
  insert into public.rfps (org_id, created_by, requirement_id, title, description, department, budget_min, budget_max, submission_deadline, status)
  values (
    v_org_id, v_pm_id, v_requirement_id, 'Cloud Storage Vendor RFP',
    'Requesting proposals for a secure, scalable cloud storage solution for engineering build artifacts and backups.',
    'Engineering', 30000, 50000, now() + interval '30 days', 'vendors_invited'
  )
  returning id into v_rfp_id;

  update public.requirements set linked_rfp_id = v_rfp_id where id = v_requirement_id;

  -- Link both vendors to the RFP and record their invites
  insert into public.rfp_vendor_entries (org_id, rfp_id, vendor_account_id, status)
  values
    (v_org_id, v_rfp_id, v_vendor1_id, 'invited'),
    (v_org_id, v_rfp_id, v_vendor2_id, 'invited');

  insert into public.vendor_invites (org_id, rfp_id, vendor_account_id, invited_by, token, expires_at)
  values
    (v_org_id, v_rfp_id, v_vendor1_id, v_pm_id, encode(gen_random_bytes(32), 'hex'), now() + interval '72 hours'),
    (v_org_id, v_rfp_id, v_vendor2_id, v_pm_id, encode(gen_random_bytes(32), 'hex'), now() + interval '72 hours');
end $$;
