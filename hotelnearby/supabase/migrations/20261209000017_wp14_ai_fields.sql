-- WP14: provider listing wording fields and AI request latency.
-- AI prompts and generated content are intentionally never persisted.
alter table public.listings
  add column if not exists house_rules text not null default '',
  add column if not exists room_types text not null default '';

alter table public.ai_usage
  add column if not exists latency_ms integer not null default 0
  check (latency_ms >= 0);
