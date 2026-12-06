-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard -> SQL Editor)
-- Supports Multi-Account, Custom Pairs, Fees/Tags, and Zero-Login Cloud Sync.

create table if not exists public.trades (
  id text primary key,
  user_id uuid,
  account_id text default 'acc_default',
  symbol text not null,
  side text not null check (side in ('BUY', 'SELL')),
  session text default 'NY',
  trade_date text not null,
  lots numeric not null,
  pnl numeric not null,
  commission numeric default 0,
  entry_price numeric not null,
  exit_price numeric not null,
  sl numeric,
  tp numeric,
  setup text default '',
  tags text default '',
  rr text default '',
  notes text default '',
  screenshot text default '',
  created_at timestamptz default now()
);

-- Upgrade existing table if created earlier
alter table public.trades add column if not exists user_id uuid;
alter table public.trades add column if not exists account_id text default 'acc_default';
alter table public.trades add column if not exists commission numeric default 0;
alter table public.trades add column if not exists tags text default '';
alter table public.trades alter column user_id drop not null;
alter table public.trades drop constraint if exists trades_symbol_check;

-- Grant permissions to anon and authenticated roles
grant usage on schema public to anon, authenticated;
grant all on table public.trades to anon, authenticated;

-- Enable RLS with open access for direct app sync
alter table public.trades enable row level security;

drop policy if exists "Users can view own trades" on public.trades;
drop policy if exists "Users can insert own trades" on public.trades;
drop policy if exists "Users can update own trades" on public.trades;
drop policy if exists "Users can delete own trades" on public.trades;
drop policy if exists "Allow all access" on public.trades;

create policy "Allow all access"
  on public.trades for all
  using (true)
  with check (true);

-- Cloud sync table for Accounts, Drawdown Settings, Payouts & Custom Pairs
create table if not exists public.app_settings (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);

grant all on table public.app_settings to anon, authenticated;
alter table public.app_settings enable row level security;

drop policy if exists "Allow all settings access" on public.app_settings;
create policy "Allow all settings access"
  on public.app_settings for all
  using (true)
  with check (true);
