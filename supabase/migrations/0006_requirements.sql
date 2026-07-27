create table public.requirements (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organisations(id) on delete cascade,
  raised_by      uuid not null references public.profiles(id) on delete set null,
  title          text not null,
  description    text not null,
  department     text not null,
  budget_estimate numeric(15,2),
  required_by    date,
  priority       public.requirement_priority not null default 'medium',
  status         public.requirement_status not null default 'draft',
  -- linked_rfp_id references public.rfps(id), added in 0007_rfps.sql once that
  -- table exists (rfps.requirement_id references this table, so the two tables
  -- have a circular FK relationship that must be resolved across migrations)
  linked_rfp_id  uuid,
  is_deleted     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
