create table if not exists public.payment_provider_settings (
  provider text primary key check (provider in ('paystack', 'courtney')),
  enabled boolean not null default true,
  scope text not null default 'global' check (scope in ('global', 'kenya_stk')),
  priority integer not null default 1,
  last_health_status text not null default 'unknown' check (last_health_status in ('unknown', 'healthy', 'degraded', 'down')),
  last_health_check_at timestamptz,
  last_error text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.payment_provider_settings (provider, enabled, scope, priority)
values
  ('paystack', true, 'global', 1),
  ('courtney', true, 'kenya_stk', 2)
on conflict (provider) do nothing;

create table if not exists public.payment_routing_settings (
  id boolean primary key default true check (id = true),
  auto_failover boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.payment_routing_settings (id, auto_failover)
values (true, true)
on conflict (id) do nothing;

alter table public.payment_provider_settings enable row level security;
alter table public.payment_routing_settings enable row level security;

drop policy if exists payment_provider_settings_admin_all on public.payment_provider_settings;
create policy payment_provider_settings_admin_all
on public.payment_provider_settings for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists payment_routing_settings_admin_all on public.payment_routing_settings;
create policy payment_routing_settings_admin_all
on public.payment_routing_settings for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

grant select, insert, update, delete on public.payment_provider_settings, public.payment_routing_settings to authenticated;
