-- Baby Memory — Complete Normalized PostgreSQL Schema (Supabase)
-- Includes all 19 core tables, UUID primary keys, foreign keys, indexes, constraints, and triggers.

create extension if not exists "pgcrypto";

-- Automatic updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. admins (Single authorized admin linked to Supabase Auth user)
create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique not null,
  email text unique not null,
  full_name text not null,
  role text not null default 'admin' check (role in ('admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_admins_updated_at
before update on public.admins
for each row execute function public.set_updated_at();

-- 2. categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_categories_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

-- 3. products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  title text not null,
  slug text unique not null,
  subtitle text,
  description text not null,
  craftsmanship_notes text,
  care_instructions text,
  is_customizable boolean not null default true,
  is_featured boolean not null default false,
  is_available boolean not null default true,
  base_embroidery_fee numeric(10, 2) not null default 0 check (base_embroidery_fee >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_products_category on public.products(category_id);
create index idx_products_featured on public.products(is_featured, is_available);

create trigger trg_products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

-- 4. blanket_sizes (Admin-configurable fixed size pricing, dimensions, clothing qty, production window)
create table if not exists public.blanket_sizes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size_code text not null,
  label text not null,
  dimensions text not null,
  min_clothes_qty integer not null check (min_clothes_qty >= 1),
  max_clothes_qty integer check (max_clothes_qty is null or max_clothes_qty >= min_clothes_qty),
  price numeric(10, 2) not null check (price >= 0),
  production_days_min integer not null default 14 check (production_days_min >= 1),
  production_days_max integer not null default 21 check (production_days_max >= production_days_min),
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(product_id, size_code)
);

create index idx_blanket_sizes_product on public.blanket_sizes(product_id);

create trigger trg_blanket_sizes_updated_at
before update on public.blanket_sizes
for each row execute function public.set_updated_at();

-- 5. product_images
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  alt_text text not null default '',
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_product_images_product on public.product_images(product_id);

create trigger trg_product_images_updated_at
before update on public.product_images
for each row execute function public.set_updated_at();

-- 6. customers (Guest customer records — no login/registration required)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  alt_phone text,
  email text,
  full_address text not null,
  district text not null,
  area text not null,
  postal_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_customers_phone on public.customers(phone);

create trigger trg_customers_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

-- 7. coupons
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  description text,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(10, 2) not null check (discount_value >= 0),
  min_order_amount numeric(10, 2) not null default 0 check (min_order_amount >= 0),
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_coupons_updated_at
before update on public.coupons
for each row execute function public.set_updated_at();

-- 8. orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  coupon_id uuid references public.coupons(id) on delete set null,
  status text not null default 'Order Placed' check (
    status in (
      'Order Placed',
      'Awaiting Clothes',
      'Clothes Dispatched',
      'Clothes Received',
      'Fabric Inspection',
      'Ready for Production',
      'Production',
      'Quality Check',
      'Shipped',
      'Delivered',
      'Cancelled'
    )
  ),
  payment_status text not null default 'Unpaid' check (
    payment_status in (
      'Unpaid',
      'Pending Verification',
      'Verified',
      'Rejected',
      'Refunded'
    )
  ),
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  customization_fee numeric(10, 2) not null default 0 check (customization_fee >= 0),
  delivery_charge numeric(10, 2) not null default 0 check (delivery_charge >= 0),
  discount_amount numeric(10, 2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  currency text not null default 'BDT',
  customer_notes text,
  courier_instructions_ack boolean not null default false,
  terms_accepted boolean not null default false,
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_orders_code on public.orders(order_code);
create index idx_orders_customer on public.orders(customer_id);
create index idx_orders_status on public.orders(status);
create index idx_orders_created_at on public.orders(created_at desc);

create trigger trg_orders_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- 9. order_items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  blanket_size_id uuid references public.blanket_sizes(id) on delete set null,
  product_title text not null,
  size_label text not null,
  dimensions text not null,
  quantity integer not null check (quantity >= 1),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  customization_fee numeric(10, 2) not null default 0 check (customization_fee >= 0),
  line_total numeric(10, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_order_items_order on public.order_items(order_id);

create trigger trg_order_items_updated_at
before update on public.order_items
for each row execute function public.set_updated_at();

-- 10. custom_designs
create table if not exists public.custom_designs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_item_id uuid references public.order_items(id) on delete set null,
  blanket_size_label text not null,
  baby_name text,
  baby_dob date,
  preferred_color text,
  design_preference text,
  special_message text,
  clothes_count integer not null default 0 check (clothes_count >= 0),
  clothes_types text,
  reference_photo_path text,
  additional_instructions text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_custom_designs_order on public.custom_designs(order_id);

create trigger trg_custom_designs_updated_at
before update on public.custom_designs
for each row execute function public.set_updated_at();

-- 11. fabric_submissions (Tracks customer's physical baby clothes shipment to Baby Memory)
create table if not exists public.fabric_submissions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders(id) on delete cascade,
  customer_declared_qty integer not null default 0 check (customer_declared_qty >= 0),
  clothes_description text,
  courier_company text,
  tracking_number text,
  dispatched_at timestamptz,
  received_at timestamptz,
  status text not null default 'Awaiting Clothes' check (
    status in (
      'Awaiting Clothes',
      'Clothes Dispatched',
      'Clothes Received',
      'Fabric Inspection',
      'Accepted',
      'Rejected'
    )
  ),
  customer_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_fabric_submissions_status on public.fabric_submissions(status);

create trigger trg_fabric_submissions_updated_at
before update on public.fabric_submissions
for each row execute function public.set_updated_at();

-- 12. fabric_inspections (Admin confirms physical receipt & suitability of baby clothes)
create table if not exists public.fabric_inspections (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  fabric_submission_id uuid not null references public.fabric_submissions(id) on delete cascade,
  inspector_admin_id uuid references public.admins(id) on delete set null,
  decision text not null default 'Pending' check (decision in ('Pending', 'Accepted', 'Rejected')),
  usable_garments_count integer check (usable_garments_count is null or usable_garments_count >= 0),
  fabric_notes text,
  inspected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_fabric_inspections_order on public.fabric_inspections(order_id);

create trigger trg_fabric_inspections_updated_at
before update on public.fabric_inspections
for each row execute function public.set_updated_at();

-- 13. courier_records (Both inbound customer->atelier and outbound atelier->customer)
create table if not exists public.courier_records (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  direction text not null check (direction in ('customer_to_studio', 'studio_to_customer')),
  courier_company text not null,
  tracking_number text not null,
  dispatch_date timestamptz,
  delivery_status text not null default 'Dispatched' check (
    delivery_status in ('Pending', 'Dispatched', 'In Transit', 'Delivered', 'Returned')
  ),
  delivered_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_courier_records_order on public.courier_records(order_id);

create trigger trg_courier_records_updated_at
before update on public.courier_records
for each row execute function public.set_updated_at();

-- 14. payments (Manual verification workflow)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  payment_method text not null check (payment_method in ('bKash', 'Nagad', 'Bank Transfer', 'Cash on Delivery')),
  sender_number text,
  transaction_id text,
  amount numeric(10, 2) not null check (amount >= 0),
  proof_path text,
  status text not null default 'Pending Verification' check (
    status in ('Unpaid', 'Pending Verification', 'Verified', 'Rejected', 'Refunded')
  ),
  verified_by_admin_id uuid references public.admins(id) on delete set null,
  verified_at timestamptz,
  admin_notes text,
  refund_amount numeric(10, 2) check (refund_amount is null or refund_amount >= 0),
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_payments_order on public.payments(order_id);
create index idx_payments_status on public.payments(status);

create trigger trg_payments_updated_at
before update on public.payments
for each row execute function public.set_updated_at();

-- 15. production
create table if not exists public.production (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders(id) on delete cascade,
  assigned_artisan text,
  stage text not null default 'Queued' check (
    stage in ('Queued', 'Cutting & Layout', 'Quilting & Stitching', 'Embroidery & Finishing', 'Quality Check', 'Completed')
  ),
  quality_check_passed boolean not null default false,
  quality_notes text,
  production_notes text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_production_stage on public.production(stage);

create trigger trg_production_updated_at
before update on public.production
for each row execute function public.set_updated_at();

-- 16. order_status_history
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  note text,
  changed_by_admin_id uuid references public.admins(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_order_status_history_order on public.order_status_history(order_id, created_at asc);

-- 17. reviews (Customer testimonials & before/after showcases)
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  customer_name text not null,
  baby_age_label text,
  location text,
  rating integer not null default 5 check (rating between 1 and 5),
  quote text not null,
  before_image_url text,
  after_image_url text,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_reviews_updated_at
before update on public.reviews
for each row execute function public.set_updated_at();

-- 18. homepage_slides
create table if not exists public.homepage_slides (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  cta_label text not null,
  cta_target text not null,
  image_url text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_homepage_slides_updated_at
before update on public.homepage_slides
for each row execute function public.set_updated_at();

-- 19. site_settings
create table if not exists public.site_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text unique not null default 'default',
  brand_name text not null default 'Baby Memory',
  tagline text not null default 'Every Stitch Holds a Memory.',
  currency text not null default 'BDT',
  courier_recipient_name text not null default 'Baby Memory Atelier — Receiving Desk',
  courier_phone text not null default '',
  courier_address text not null default 'Configure studio courier address in Admin Settings',
  courier_instructions text not null default 'Wash and dry baby clothes gently. Label your parcel clearly with your Order ID.',
  delivery_charge_inside numeric(10, 2) not null default 0 check (delivery_charge_inside >= 0),
  delivery_charge_outside numeric(10, 2) not null default 0 check (delivery_charge_outside >= 0),
  whatsapp_number text not null default '',
  facebook_url text not null default '',
  messenger_url text not null default '',
  support_email text not null default '',
  payment_instructions jsonb not null default '{}'::jsonb,
  about_story text not null default '',
  faq_items jsonb not null default '[]'::jsonb,
  gallery_items jsonb not null default '[]'::jsonb,
  seo_title text not null default 'Baby Memory — Every Stitch Holds a Memory',
  seo_description text not null default 'Handmade memory blankets crafted from your baby''s cherished clothes.',
  logo_url text,
  updated_at timestamptz not null default now()
);

create trigger trg_site_settings_updated_at
before update on public.site_settings
for each row execute function public.set_updated_at();

-- Newsletter subscribers (optional footer subscription, no account required)
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  created_at timestamptz not null default now()
);

-- 21. email_settings (Strictly Admin-only SMTP & transactional email configuration)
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

create trigger trg_email_settings_updated_at
before update on public.email_settings
for each row execute function public.set_updated_at();
