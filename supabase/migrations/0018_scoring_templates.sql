create table public.scoring_templates (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organisations(id) on delete cascade,
  created_by  uuid not null references public.profiles(id) on delete set null,
  name        text not null,
  criteria    jsonb not null,
  last_used_at timestamptz,
  is_deleted  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
