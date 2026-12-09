create table if not exists public.platform_maintenance_settings (
  id boolean primary key default true check (id = true),
  enabled boolean not null default false,
  message text not null default 'We are carrying out important improvements to make EJF better for you. We''ll be back shortly.',
  starts_at timestamptz,
  ends_at timestamptz,
  updated_at timestamptz not null default now()
);

insert into public.platform_maintenance_settings (id)
values (true)
on conflict (id) do nothing;

alter table public.platform_maintenance_settings enable row level security;

drop policy if exists platform_maintenance_public_read on public.platform_maintenance_settings;
create policy platform_maintenance_public_read
on public.platform_maintenance_settings for select
to anon, authenticated
using (true);

drop policy if exists platform_maintenance_admin_write on public.platform_maintenance_settings;
create policy platform_maintenance_admin_write
on public.platform_maintenance_settings for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

grant select on public.platform_maintenance_settings to anon, authenticated;
grant insert, update, delete on public.platform_maintenance_settings to authenticated;
