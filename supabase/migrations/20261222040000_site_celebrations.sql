create table if not exists public.site_celebrations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  event_type text not null default 'custom',
  display_style text not null default 'popup',
  title text not null,
  message text not null,
  badge text not null default '',
  cta_label text not null default '',
  cta_url text not null default '',
  start_at timestamptz not null,
  end_at timestamptz not null,
  enabled boolean not null default false,
  sound_enabled boolean not null default false,
  motion_enabled boolean not null default true,
  countdown_enabled boolean not null default false,
  auto_dismiss_seconds integer not null default 30,
  theme jsonb not null default '{}'::jsonb,
  priority integer not null default 100,
  is_system_preset boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_celebrations_dates_check check (end_at > start_at),
  constraint site_celebrations_auto_dismiss_check check (auto_dismiss_seconds between 0 and 900),
  constraint site_celebrations_style_check check (display_style in ('popup', 'banner', 'cards', 'fullscreen')),
  constraint site_celebrations_event_check check (event_type in ('christmas', 'boxing-day', 'new-year', 'mshujaa', 'public-holiday', 'national-event', 'custom'))
);

create index if not exists site_celebrations_active_idx on public.site_celebrations (enabled, start_at, end_at, priority);
alter table public.site_celebrations enable row level security;
alter table public.site_celebrations add column if not exists auto_dismiss_seconds integer not null default 30;

insert into public.site_celebrations (name, event_type, display_style, title, message, badge, start_at, end_at, enabled, sound_enabled, motion_enabled, countdown_enabled, theme, priority, is_system_preset)
values
  ('Christmas celebration', 'christmas', 'popup', 'Warm wishes from EJF', 'May this Christmas bring peace, dignity, and time to reconnect with the people and ideas that matter.', 'Christmas at EJF', '2026-12-01T00:00:00+03:00', '2026-12-25T23:59:59+03:00', false, false, true, false, '{"accent":"#d4a017","background":"#0e1f3d"}', 10, true),
  ('Boxing Day celebration', 'boxing-day', 'cards', 'Let the celebrations continue!', 'Today we celebrate community, generosity, and the shared work that carries us forward.', 'Boxing Day at EJF', '2026-12-26T00:00:00+03:00', '2026-12-26T23:59:59+03:00', false, false, true, false, '{"accent":"#d4a017","background":"#0e1f3d"}', 10, true),
  ('New Year countdown', 'new-year', 'popup', 'Counting down to a new year', 'Thank you for being part of EJF’s journey. We are preparing to enter 2027 with renewed purpose.', 'The year is closing', '2026-12-27T00:00:00+03:00', '2026-12-31T23:59:59+03:00', false, false, true, true, '{"accent":"#d4a017","background":"#0e1f3d"}', 10, true),
  ('Welcome 2027', 'new-year', 'fullscreen', 'Welcome, 2027', 'Happy New Year from the Economic Justice Forum. Together, we continue the work for equity, justice, and prosperity.', 'A new chapter begins', '2027-01-01T00:00:00+03:00', '2027-01-31T23:59:59+03:00', false, false, true, false, '{"accent":"#d4a017","background":"#123b3a"}', 10, true)
on conflict do nothing;
