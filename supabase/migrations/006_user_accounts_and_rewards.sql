-- Baby Memory — Migration 006: Customer Accounts, Profiles, Order Linking & Daily/Weekly/Monthly Coupon Tasks

-- 1. Customer Member Profiles (linked to Supabase Auth users)
create table if not exists public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique not null,
  email text not null,
  full_name text not null default '',
  phone text not null default '',
  alt_phone text,
  full_address text not null default '',
  district text not null default 'Dhaka',
  area text not null default '',
  postal_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_profiles_auth on public.user_profiles(auth_user_id);

drop trigger if exists trg_user_profiles_updated_at on public.user_profiles;
create trigger trg_user_profiles_updated_at
before update on public.user_profiles
for each row execute function public.set_updated_at();

-- 2. Link Orders to Authenticated Users (optional; guest orders keep auth_user_id null until linked)
alter table public.orders
  add column if not exists auth_user_id uuid;

create index if not exists idx_orders_auth_user_id on public.orders(auth_user_id);

-- 3. Extend Coupons for Personal Reward Coupons (Daily / Weekly / Monthly Task Rewards)
alter table public.coupons
  add column if not exists owner_auth_user_id uuid,
  add column if not exists source_cadence text,
  add column if not exists max_uses integer,
  add column if not exists used_count integer not null default 0;

create index if not exists idx_coupons_owner on public.coupons(owner_auth_user_id);

-- 4. User Task Claims (Unique per user + task + period prevents duplicate claims)
create table if not exists public.user_task_claims (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null,
  task_key text not null,
  cadence text not null check (cadence in ('daily', 'weekly', 'monthly')),
  period_key text not null,
  coupon_id uuid references public.coupons(id) on delete set null,
  coupon_code text not null,
  claimed_at timestamptz not null default now(),
  unique(auth_user_id, task_key, period_key)
);

create index if not exists idx_user_task_claims_user on public.user_task_claims(auth_user_id, claimed_at desc);

-- 5. Enable Row Level Security & Scoped Policies
alter table public.user_profiles enable row level security;
alter table public.user_task_claims enable row level security;

drop policy if exists "user_select_own_profile" on public.user_profiles;
create policy "user_select_own_profile" on public.user_profiles
  for select using (auth.uid() = auth_user_id or public.is_verified_admin());

drop policy if exists "user_insert_own_profile" on public.user_profiles;
create policy "user_insert_own_profile" on public.user_profiles
  for insert with check (auth.uid() = auth_user_id);

drop policy if exists "user_update_own_profile" on public.user_profiles;
create policy "user_update_own_profile" on public.user_profiles
  for update using (auth.uid() = auth_user_id) with check (auth.uid() = auth_user_id);

drop policy if exists "user_select_own_task_claims" on public.user_task_claims;
create policy "user_select_own_task_claims" on public.user_task_claims
  for select using (auth.uid() = auth_user_id or public.is_verified_admin());

drop policy if exists "admin_manage_task_claims" on public.user_task_claims;
create policy "admin_manage_task_claims" on public.user_task_claims
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());
