-- Three private storage buckets. No public access — signed URLs only.
insert into storage.buckets (id, name, public)
values
  ('vendor-documents', 'vendor-documents', false),
  ('org-assets', 'org-assets', false),
  ('contract-documents', 'contract-documents', false)
on conflict (id) do nothing;

-- 9.1 vendor-documents: vendor can read/write their own files.
-- Internal users can read all files in their org.
-- Path prefix must match org_id from JWT: vendor-documents/{org_id}/{rfp_id}/{vendor_id}/{filename}
create policy "vendor_docs_vendor_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'vendor-documents'
    and (storage.foldername(name))[1] = public.get_org_id()::text
    and public.is_vendor()
  );

create policy "vendor_docs_internal_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'vendor-documents'
    and (storage.foldername(name))[1] = public.get_org_id()::text
    and public.is_internal()
  );

create policy "vendor_docs_vendor_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'vendor-documents'
    and (storage.foldername(name))[1] = public.get_org_id()::text
    and public.is_vendor()
  );

-- org-assets: org-assets/{org_id}/logo.{ext} — PM (admin) writes, all internal
-- users in the org can read (sidebar logo, report branding).
create policy "org_assets_pm_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'org-assets'
    and (storage.foldername(name))[1] = public.get_org_id()::text
    and public.is_pm()
  );

create policy "org_assets_internal_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'org-assets'
    and (storage.foldername(name))[1] = public.get_org_id()::text
    and public.is_internal()
  );

-- contract-documents: contract-documents/{org_id}/{contract_id}/{filename} —
-- PM writes, PM and Finance Approver can read (approval + contract review).
create policy "contract_docs_pm_write" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'contract-documents'
    and (storage.foldername(name))[1] = public.get_org_id()::text
    and public.is_pm()
  );

create policy "contract_docs_internal_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'contract-documents'
    and (storage.foldername(name))[1] = public.get_org_id()::text
    and public.get_user_role() in ('procurement_manager', 'finance_approver')
  );
