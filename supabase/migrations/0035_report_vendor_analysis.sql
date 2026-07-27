alter table public.evaluations
  add column if not exists report_vendor_analysis jsonb;
