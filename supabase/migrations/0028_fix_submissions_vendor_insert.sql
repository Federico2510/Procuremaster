-- Backend Schema section 5.5 only documents SELECT and UPDATE policies for
-- vendors on submissions — there is no INSERT policy at all, so a vendor's
-- very first submission record (created lazily when they first open their
-- RFP submission page) is rejected by RLS with "new row violates row-level
-- security policy". Vendors must be able to create their own submission row.
create policy "submissions_vendor_insert" on public.submissions
  for insert
  with check (
    public.is_vendor()
    and vendor_account_id = (
      select id from public.vendor_accounts where auth_user_id = auth.uid()
    )
  );
