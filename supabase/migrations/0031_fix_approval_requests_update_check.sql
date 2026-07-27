-- approvals_fa_decide and approvals_pm_recall each had a USING clause
-- requiring status = 'pending' but no explicit WITH CHECK. Without one,
-- Postgres reuses the USING clause to validate the NEW row too — so the
-- very act of transitioning status away from 'pending' (FA deciding,
-- PM recalling) violated the policy on its own UPDATE. Same class of bug
-- as migration 0029 (submissions_vendor_update).

drop policy "approvals_fa_decide" on public.approval_requests;

create policy "approvals_fa_decide" on public.approval_requests
  for update using (
    org_id = public.get_org_id()
    and public.get_user_role() = 'finance_approver'
    and status = 'pending'
  )
  with check (
    org_id = public.get_org_id()
    and public.get_user_role() = 'finance_approver'
  );

drop policy "approvals_pm_recall" on public.approval_requests;

create policy "approvals_pm_recall" on public.approval_requests
  for update using (
    org_id = public.get_org_id() and public.is_pm() and status = 'pending'
  )
  with check (
    org_id = public.get_org_id() and public.is_pm()
  );
