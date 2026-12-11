export type PageRoute =
  | 'home'
  | 'shop'
  | 'product'
  | 'how-it-works'
  | 'fabric-guide'
  | 'gallery'
  | 'about'
  | 'contact'
  | 'faq'
  | 'cart'
  | 'checkout'
  | 'confirmation'
  | 'track-order'
  | 'account'
  | 'order-history'
  | 'coupons'
  | 'privacy'
  | 'terms'
  | 'admin'
  | 'admin-quick-order'
  | 'setup';

export type OrderStatus =
  | 'Order Placed'
  | 'Awaiting Clothes'
  | 'Clothes Dispatched'
  | 'Clothes Received'
  | 'Fabric Inspection'
  | 'Ready for Production'
  | 'Production'
  | 'Quality Check'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus =
  | 'Unpaid'
  | 'Pending Verification'
  | 'Verified'
  | 'Rejected'
  | 'Refunded';

export type PaymentMethod =
  | 'bKash'
  | 'Nagad'
  | 'Bank Transfer'
  | 'Cash on Delivery';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sort_order: number;
  is_active: boolean;
}

export interface BlanketSize {
  id: string;
  product_id: string;
  size_code: string;
  label: string;
  dimensions: string;
  min_clothes_qty: number;
  max_clothes_qty?: number | null;
  price: number;
  production_days_min: number;
  production_days_max: number;
  is_available: boolean;
  sort_order: number;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  alt_text: string;
  is_primary: boolean;
  sort_order: number;
}

export interface Product {
  id: string;
  category_id?: string | null;
  category?: Category | null;
  title: string;
  slug: string;
  subtitle?: string | null;
  description: string;
  craftsmanship_notes?: string | null;
  care_instructions?: string | null;
  is_customizable: boolean;
  is_featured: boolean;
  is_available: boolean;
  base_embroidery_fee: number;
  sort_order: number;
  blanket_sizes: BlanketSize[];
  product_images: ProductImage[];
}

export interface HomepageSlide {
  id: string;
  title: string;
  description: string;
  cta_label: string;
  cta_target: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
}

export interface ReviewItem {
  id: string;
  product_id?: string | null;
  customer_name: string;
  baby_age_label?: string | null;
  location?: string | null;
  rating: number;
  quote: string;
  before_image_url?: string | null;
  after_image_url?: string | null;
  is_published: boolean;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface GalleryItem {
  title: string;
  category: string;
  beforeImage: string;
  afterImage: string;
  garmentsUsed: string;
}

export interface SiteSettings {
  id?: string;
  setting_key: string;
  brand_name: string;
  tagline: string;
  currency: string;
  courier_recipient_name: string;
  courier_phone: string;
  courier_address: string;
  courier_instructions: string;
  delivery_charge_inside: number;
  delivery_charge_outside: number;
  whatsapp_number: string;
  facebook_url: string;
  messenger_url: string;
  support_email: string;
  payment_instructions: Record<string, string>;
  about_story: string;
  faq_items: FaqItem[];
  gallery_items: GalleryItem[];
  seo_title: string;
  seo_description: string;
  logo_url?: string | null;
}

export interface EmailSettings {
  is_enabled: boolean;
  smtp_host: string;
  smtp_port: number;
  smtp_secure: boolean;
  smtp_user: string;
  smtp_pass: string;
  has_smtp_pass?: boolean;
  from_name: string;
  from_email: string;
  reply_to_email: string;
  website_url: string;
}

export interface CustomDesignInput {
  blanketSizeLabel: string;
  babyName: string;
  babyDob: string;
  preferredColor: string;
  designPreference: string;
  specialMessage: string;
  clothesCount: number;
  clothesTypes: string;
  referencePhotoPath: string;
  referencePhotoPreview?: string;
  additionalInstructions: string;
}

export interface CartItem {
  cartItemId: string;
  productId: string;
  productTitle: string;
  productImage: string;
  blanketSizeId: string;
  sizeLabel: string;
  dimensions: string;
  minClothesQty: number;
  unitPrice: number;
  includeEmbroidery: boolean;
  embroideryFee: number;
  quantity: number;
  customDesign?: CustomDesignInput;
}

export interface TrackedOrder {
  order_code: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  total_amount: number;
  currency: string;
  created_at: string;
  customer_first_name: string;
  district: string;
  items: Array<{
    product_title: string;
    size_label: string;
    dimensions: string;
    quantity: number;
  }>;
  fabric_submission?: {
    status: string;
    courier_company?: string | null;
    tracking_number?: string | null;
    dispatched_at?: string | null;
    received_at?: string | null;
  } | null;
  courier_records: Array<{
    direction: 'customer_to_studio' | 'studio_to_customer';
    courier_company: string;
    tracking_number: string;
    delivery_status: string;
    dispatch_date?: string | null;
  }>;
  timeline: Array<{
    status: string;
    note?: string | null;
    created_at: string;
  }>;
}

export interface HealthStatus {
  configured: boolean;
  hasPublicClient: boolean;
  missingKeys: string[];
}

export interface UserProfile {
  auth_user_id: string;
  email: string;
  full_name: string;
  phone: string;
  alt_phone?: string;
  full_address: string;
  district: string;
  area: string;
  postal_code?: string;
}

export interface UserOrderRecord extends TrackedOrder {
  id: string;
  subtotal: number;
  customization_fee: number;
  delivery_charge: number;
  discount_amount: number;
  customer_phone: string;
  customer_name: string;
  full_address: string;
  area: string;
  custom_design?: {
    baby_name?: string | null;
    preferred_color?: string | null;
    design_preference?: string | null;
    clothes_count: number;
  } | null;
  payments: Array<{
    payment_method: string;
    sender_number?: string | null;
    transaction_id?: string | null;
    amount: number;
    status: string;
    admin_notes?: string | null;
    created_at: string;
  }>;
  production?: {
    stage: string;
    assigned_artisan?: string | null;
    quality_check_passed: boolean;
  } | null;
}

export type RewardCadence = 'daily' | 'weekly' | 'monthly';

export interface RewardTaskItem {
  task_key: string;
  cadence: RewardCadence;
  title_en: string;
  title_bn: string;
  description_en: string;
  description_bn: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_amount: number;
  valid_days: number;
  requirement: 'instant' | 'explore' | 'studio_guide' | 'profile_complete' | 'monthly_order';
  period_key: string;
  eligible: boolean;
  claimed: boolean;
  claimed_code?: string | null;
  claimed_at?: string | null;
}

export interface UserCouponItem {
  id: string;
  code: string;
  description?: string | null;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_amount: number;
  source_cadence?: RewardCadence | null;
  max_uses?: number | null;
  used_count: number;
  is_active: boolean;
  expires_at?: string | null;
  created_at: string;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  alt_phone?: string;
  full_address?: string;
  district?: string;
  area?: string;
  postal_code?: string;
  is_admin: boolean;
  created_at: string;
  last_sign_in_at?: string | null;
  order_count: number;
  total_spent: number;
  currency: string;
  recent_orders: Array<{
    order_code: string;
    status: string;
    payment_status: string;
    total_amount: number;
    currency: string;
    created_at: string;
  }>;
}

