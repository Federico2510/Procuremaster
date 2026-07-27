-- Baseline schema grants. A hosted/dashboard-created Supabase project ships
-- these automatically; a project bootstrapped purely from CLI migrations
-- does not. Without them, PostgREST requests fail with "permission denied"
-- before RLS is ever evaluated — RLS narrows *rows*, it doesn't substitute
-- for the underlying GRANT that allows touching the table at all.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all functions in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- Helper functions for RLS (created here since every policy below depends on
-- them — they must exist before any CREATE POLICY statement runs)

create or replace function public.get_org_id()
returns uuid language sql stable as $$
  select (auth.jwt()->'app_metadata'->>'org_id')::uuid;
$$;

create or replace function public.get_user_role()
returns text language sql stable as $$
  select auth.jwt()->'app_metadata'->>'role';
$$;

create or replace function public.get_user_type()
returns text language sql stable as $$
  select auth.jwt()->'app_metadata'->>'user_type';
$$;

create or replace function public.is_pm()
returns boolean language sql stable as $$
  select public.get_user_role() = 'procurement_manager';
$$;

create or replace function public.is_internal()
returns boolean language sql stable as $$
  select public.get_user_type() = 'internal';
$$;

create or replace function public.is_vendor()
returns boolean language sql stable as $$
  select public.get_user_type() = 'vendor';
$$;

-- 5.1 organisations
alter table public.organisations enable row level security;

create policy "org_read" on public.organisations
  for select using (id = public.get_org_id() and public.is_internal());

create policy "org_update" on public.organisations
  for update using (id = public.get_org_id() and public.is_pm());

-- 5.2 profiles
alter table public.profiles enable row level security;

create policy "profiles_read" on public.profiles
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "profiles_self_update" on public.profiles
  for update using (id = auth.uid());

create policy "profiles_insert" on public.profiles
  for insert with check (org_id = public.get_org_id() and public.is_pm());

-- 5.3 vendor_accounts
alter table public.vendor_accounts enable row level security;

create policy "vendor_accounts_internal_read" on public.vendor_accounts
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "vendor_accounts_self_read" on public.vendor_accounts
  for select using (auth_user_id = auth.uid() and public.is_vendor());

create policy "vendor_accounts_pm_write" on public.vendor_accounts
  for all using (org_id = public.get_org_id() and public.is_pm());

-- 5.4 rfps
alter table public.rfps enable row level security;

create policy "rfps_internal_read" on public.rfps
  for select using (org_id = public.get_org_id() and public.is_internal() and is_deleted = false);

create policy "rfps_pm_write" on public.rfps
  for all using (org_id = public.get_org_id() and public.is_pm());
-- Vendors cannot access rfps table directly

-- 5.5 submissions and documents
alter table public.submissions enable row level security;

create policy "submissions_internal_read" on public.submissions
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "submissions_vendor_read" on public.submissions
  for select using (
    public.is_vendor() and vendor_account_id = (
      select id from public.vendor_accounts where auth_user_id = auth.uid()
    )
  );

create policy "submissions_vendor_update" on public.submissions
  for update using (
    public.is_vendor()
    and status = 'in_progress'
    and vendor_account_id = (
      select id from public.vendor_accounts where auth_user_id = auth.uid()
    )
  );

alter table public.documents enable row level security;

create policy "documents_internal_read" on public.documents
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "documents_vendor_own" on public.documents
  for all using (
    public.is_vendor() and submission_id in (
      select id from public.submissions
      where vendor_account_id = (select id from public.vendor_accounts where auth_user_id = auth.uid())
    )
  );

-- 5.6 evaluations and scores
alter table public.evaluations enable row level security;
alter table public.evaluation_criteria enable row level security;
alter table public.vendor_scores enable row level security;

create policy "evaluations_read" on public.evaluations
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "evaluations_pm_write" on public.evaluations
  for all using (org_id = public.get_org_id() and public.is_pm());

create policy "criteria_read" on public.evaluation_criteria
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "criteria_pm_write" on public.evaluation_criteria
  for all using (org_id = public.get_org_id() and public.is_pm());

create policy "scores_read" on public.vendor_scores
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "scores_pm_write" on public.vendor_scores
  for all using (org_id = public.get_org_id() and public.is_pm());
-- Vendors never see scores

-- 5.7 approval_requests
alter table public.approval_requests enable row level security;

create policy "approvals_read" on public.approval_requests
  for select using (
    org_id = public.get_org_id()
    and public.get_user_role() in ('procurement_manager', 'finance_approver')
  );

create policy "approvals_pm_insert" on public.approval_requests
  for insert with check (org_id = public.get_org_id() and public.is_pm());

create policy "approvals_pm_recall" on public.approval_requests
  for update using (org_id = public.get_org_id() and public.is_pm() and status = 'pending');

create policy "approvals_fa_decide" on public.approval_requests
  for update using (
    org_id = public.get_org_id()
    and public.get_user_role() = 'finance_approver'
    and status = 'pending'
  );

-- 5.8 contracts
alter table public.contracts enable row level security;

create policy "contracts_pm" on public.contracts
  for all using (org_id = public.get_org_id() and public.is_pm() and is_deleted = false);

create policy "contracts_fa_read" on public.contracts
  for select using (
    org_id = public.get_org_id()
    and public.get_user_role() = 'finance_approver'
    and is_deleted = false
  );

-- 5.9 compliance_flags, activity_log, notifications
alter table public.compliance_flags enable row level security;

create policy "flags_internal_read" on public.compliance_flags
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "flags_pm_write" on public.compliance_flags
  for all using (org_id = public.get_org_id() and public.is_pm());

-- Activity log is readable by all internal users but only writable by service role
alter table public.activity_log enable row level security;

create policy "activity_internal_read" on public.activity_log
  for select using (org_id = public.get_org_id() and public.is_internal());
-- activity_log: INSERT only via service role (API routes) -- no client-side write policy

-- Notifications scoped to recipient only
alter table public.notifications enable row level security;

create policy "notifications_recipient" on public.notifications
  for all using (recipient_id = auth.uid() and public.is_internal());

-- Additional tables not explicitly covered in Backend Schema section 5 but
-- requiring RLS per the "every table must have RLS enabled" rule (section 4.2)
alter table public.requirements enable row level security;

create policy "requirements_internal_read" on public.requirements
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "requirements_dh_write" on public.requirements
  for all using (org_id = public.get_org_id() and public.get_user_role() = 'department_head');

create policy "requirements_pm_write" on public.requirements
  for all using (org_id = public.get_org_id() and public.is_pm());

alter table public.rfp_vendor_entries enable row level security;

create policy "rfp_vendor_entries_internal_read" on public.rfp_vendor_entries
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "rfp_vendor_entries_pm_write" on public.rfp_vendor_entries
  for all using (org_id = public.get_org_id() and public.is_pm());

create policy "rfp_vendor_entries_vendor_read" on public.rfp_vendor_entries
  for select using (
    public.is_vendor() and vendor_account_id = (
      select id from public.vendor_accounts where auth_user_id = auth.uid()
    )
  );

alter table public.vendor_invites enable row level security;

create policy "vendor_invites_pm" on public.vendor_invites
  for all using (org_id = public.get_org_id() and public.is_pm());

alter table public.scoring_templates enable row level security;

create policy "scoring_templates_internal_read" on public.scoring_templates
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "scoring_templates_pm_write" on public.scoring_templates
  for all using (org_id = public.get_org_id() and public.is_pm());
