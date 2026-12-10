-- Baby Memory — Strict Row Level Security (RLS) Policies
-- Rules enforced:
-- 1. No public customer registration.
-- 2. No unrestricted order, customer, payment, fabric, or courier reading.
-- 3. Public can only read active catalog, slides, published reviews, and public site settings.
-- 4. Orders, customer data, payment verification, fabric inspection, and admin tables require verified Admin.
-- 5. Guest order creation, tracking lookup, courier submission, and payment proof submission run through
--    verified server-side endpoints / Supabase Edge Functions using Service Role validation.

create or replace function public.is_verified_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admins a
    where a.auth_user_id = auth.uid()
      and a.is_active = true
  );
$$;

-- Enable RLS on every table
alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.blanket_sizes enable row level security;
alter table public.product_images enable row level security;
alter table public.customers enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.custom_designs enable row level security;
alter table public.fabric_submissions enable row level security;
alter table public.fabric_inspections enable row level security;
alter table public.courier_records enable row level security;
alter table public.payments enable row level security;
alter table public.production enable row level security;
alter table public.order_status_history enable row level security;
alter table public.reviews enable row level security;
alter table public.homepage_slides enable row level security;
alter table public.site_settings enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.email_settings enable row level security;

-- ADMINS: Only verified admin can view own record
create policy "admin_select_self" on public.admins
  for select using (auth.uid() = auth_user_id and is_active = true);

-- PUBLIC CATALOG & EDITORIAL CONTENT (Read-only for public, full access for verified admin)
create policy "public_read_categories" on public.categories
  for select using (is_active = true or public.is_verified_admin());
create policy "admin_manage_categories" on public.categories
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "public_read_products" on public.products
  for select using (is_available = true or public.is_verified_admin());
create policy "admin_manage_products" on public.products
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "public_read_sizes" on public.blanket_sizes
  for select using (is_available = true or public.is_verified_admin());
create policy "admin_manage_sizes" on public.blanket_sizes
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "public_read_product_images" on public.product_images
  for select using (true);
create policy "admin_manage_product_images" on public.product_images
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "public_read_reviews" on public.reviews
  for select using (is_published = true or public.is_verified_admin());
create policy "admin_manage_reviews" on public.reviews
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "public_read_slides" on public.homepage_slides
  for select using (is_active = true or public.is_verified_admin());
create policy "admin_manage_slides" on public.homepage_slides
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "public_read_site_settings" on public.site_settings
  for select using (true);
create policy "admin_manage_site_settings" on public.site_settings
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

-- SENSITIVE TABLES: Strictly Admin-only direct table access (no public SELECT/INSERT/UPDATE/DELETE)
create policy "admin_only_customers" on public.customers
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_coupons" on public.coupons
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_orders" on public.orders
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_order_items" on public.order_items
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_custom_designs" on public.custom_designs
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_fabric_submissions" on public.fabric_submissions
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_fabric_inspections" on public.fabric_inspections
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_courier_records" on public.courier_records
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_payments" on public.payments
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_production" on public.production
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

create policy "admin_only_order_status_history" on public.order_status_history
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());

-- NEWSLETTER: Public can insert email, Admin can read/delete
create policy "public_insert_newsletter" on public.newsletter_subscribers
  for insert with check (char_length(email) between 5 and 255);
create policy "admin_manage_newsletter" on public.newsletter_subscribers
  for select using (public.is_verified_admin());

create policy "admin_only_email_settings" on public.email_settings
  for all using (public.is_verified_admin()) with check (public.is_verified_admin());
