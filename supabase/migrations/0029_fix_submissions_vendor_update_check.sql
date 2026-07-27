-- The original "submissions_vendor_update" policy (0021_rls.sql) has a USING
-- clause requiring status = 'in_progress' but no explicit WITH CHECK.
-- Postgres defaults WITH CHECK to the same expression as USING for UPDATE
-- policies when none is given — so the *new* row (status now 'submitted')
-- was checked against "status = 'in_progress'" too, and the very update that
-- submits a proposal rejected itself. WITH CHECK only needs to confirm the
-- vendor still owns the row; the status transition itself is what changes.
drop policy if exists "submissions_vendor_update" on public.submissions;

create policy "submissions_vendor_update" on public.submissions
  for update
  using (
    public.is_vendor()
    and status = 'in_progress'
    and vendor_account_id = (
      select id from public.vendor_accounts where auth_user_id = auth.uid()
    )
  )
  with check (
    public.is_vendor()
    and vendor_account_id = (
      select id from public.vendor_accounts where auth_user_id = auth.uid()
    )
  );
