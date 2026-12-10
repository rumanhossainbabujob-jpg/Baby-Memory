-- Baby Memory — Private Admin-Only Email / SMTP Settings Table
-- Keeps SMTP credentials strictly isolated from public site_settings RLS.

create table if not exists public.email_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text unique not null default 'default',
  is_enabled boolean not null default false,
  smtp_host text not null default 'smtp.gmail.com',
  smtp_port integer not null default 587 check (smtp_port between 1 and 65535),
  smtp_secure boolean not null default false,
  smtp_user text not null default '',
  smtp_pass text not null default '',
  from_name text not null default 'Baby Memory',
  from_email text not null default '',
  reply_to_email text not null default '',
  website_url text not null default '',
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_email_settings_updated_at on public.email_settings;
create trigger trg_email_settings_updated_at
before update on public.email_settings
for each row execute function public.set_updated_at();

alter table public.email_settings enable row level security;

drop policy if exists "admin_only_email_settings" on public.email_settings;
create policy "admin_only_email_settings" on public.email_settings
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());
