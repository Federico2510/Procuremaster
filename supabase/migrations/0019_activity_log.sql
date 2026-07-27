create table public.activity_log (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organisations(id) on delete cascade,
  actor_id        uuid,
  actor_type      text,
  entity_type     public.activity_entity not null,
  entity_id       uuid not null,
  action          text not null,
  description     text not null,
  before_state    jsonb,
  after_state     jsonb,
  metadata        jsonb,
  created_at      timestamptz not null default now()
);

-- activity_log is APPEND-ONLY. No updates or deletes ever.
create index activity_log_org_idx      on public.activity_log (org_id, created_at desc);
create index activity_log_entity_idx   on public.activity_log (entity_type, entity_id);
create index activity_log_actor_idx    on public.activity_log (actor_id);
