alter table public.donations
  add column if not exists donor_phone text not null default '',
  add column if not exists anonymous boolean not null default false,
  add column if not exists status text not null default 'pending',
  add column if not exists provider text not null default 'courtney',
  add column if not exists checkout_request_id text,
  add column if not exists paystack_reference text,
  add column if not exists authorization_url text,
  add column if not exists provider_transaction_id text,
  add column if not exists mpesa_receipt text,
  add column if not exists provider_amount_kes numeric(12, 2),
  add column if not exists provider_message text,
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists donations_checkout_request_id_idx
  on public.donations (checkout_request_id)
  where checkout_request_id is not null;

create unique index if not exists donations_provider_transaction_id_idx
  on public.donations (provider_transaction_id)
  where provider_transaction_id is not null;

create index if not exists donations_status_idx on public.donations (status);
