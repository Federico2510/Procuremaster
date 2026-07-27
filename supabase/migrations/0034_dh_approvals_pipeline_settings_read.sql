-- Extends read-only visibility to Department Head for approvals, matching the
-- product decision to let DH see RFP pipeline, approvals, and org settings
-- read-only (previously these were PM/FA-only at the RLS layer, not just the
-- sidebar). Write policies are untouched — DH still cannot submit, decide, or
-- recall an approval.

drop policy if exists "approvals_read" on public.approval_requests;
create policy "approvals_read" on public.approval_requests
  for select using (
    org_id = public.get_org_id()
    and public.get_user_role() in ('procurement_manager', 'finance_approver', 'department_head')
  );
