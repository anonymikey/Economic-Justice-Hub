-- Repair migration for installations where the payment-routing tables exist
-- but their default rows were not inserted.
insert into public.payment_provider_settings (provider, enabled, scope, priority)
values
  ('paystack', true, 'global', 1),
  ('courtney', true, 'kenya_stk', 2)
on conflict (provider) do nothing;

insert into public.payment_routing_settings (id, auto_failover)
values (true, true)
on conflict (id) do nothing;
