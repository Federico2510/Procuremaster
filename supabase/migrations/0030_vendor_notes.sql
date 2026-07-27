-- App Flow's Vendor Detail "Notes" tab (free-text internal notes, append-only,
-- author + timestamp, never visible to vendors) has no backing table
-- anywhere in the Backend Schema Document's 18 tables — a gap in the doc,
-- not an intentional omission. This adds the minimal table the UI needs.
create table public.vendor_notes (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references public.organisations(id) on delete cascade,
  rfp_id             uuid not null references public.rfps(id) on delete cascade,
  vendor_account_id  uuid not null references public.vendor_accounts(id) on delete cascade,
  author_id          uuid not null references public.profiles(id) on delete set null,
  note_text          text not null,
  created_at         timestamptz not null default now()
);

create index vendor_notes_rfp_vendor_idx on public.vendor_notes (rfp_id, vendor_account_id, created_at desc);

alter table public.vendor_notes enable row level security;

-- Internal users only — vendors must never see these (App Flow: "Notes are
-- internal only — never visible to vendors"). Append-only: no update/delete
-- policies, matching activity_log's audit-trail pattern.
create policy "vendor_notes_internal_read" on public.vendor_notes
  for select using (org_id = public.get_org_id() and public.is_internal());

create policy "vendor_notes_pm_insert" on public.vendor_notes
  for insert with check (org_id = public.get_org_id() and public.is_pm());
