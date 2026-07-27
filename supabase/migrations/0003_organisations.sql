create table public.organisations (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  slug           text unique not null,
  logo_url       text,
  currency       text not null default 'USD',
  is_deleted     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
