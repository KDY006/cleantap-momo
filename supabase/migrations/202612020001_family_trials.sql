begin;

alter table public.family_settings
  add column if not exists elder_token_hash text,
  add column if not exists companion_token_hash text,
  add column if not exists connection_id uuid,
  add column if not exists session_expires_at timestamptz,
  add column if not exists invite_hash text,
  add column if not exists invite_expires_at timestamptz;

create unique index if not exists family_settings_elder_token_idx
  on public.family_settings (elder_token_hash) where elder_token_hash is not null;
create unique index if not exists family_settings_companion_token_idx
  on public.family_settings (companion_token_hash) where companion_token_hash is not null;
create unique index if not exists family_settings_invite_idx
  on public.family_settings (invite_hash) where invite_hash is not null;

alter table public.alerts
  add column if not exists connection_id uuid,
  add column if not exists request_id uuid,
  add column if not exists target_digest text;

create unique index if not exists alerts_family_request_idx
  on public.alerts (device_id, connection_id, request_id);
create index if not exists alerts_family_feed_idx
  on public.alerts (device_id, connection_id, created_at desc);

alter table public.family_settings enable row level security;
alter table public.alerts enable row level security;
alter table public.url_cache enable row level security;
revoke all on public.family_settings, public.alerts, public.url_cache from anon, authenticated;
grant select, insert, update, delete on public.family_settings, public.alerts, public.url_cache to service_role;

commit;
