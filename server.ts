import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import {
  sendOrderConfirmationEmail,
  sanitizeHttpUrl,
  type EmailConfigRecord,
} from './server/emailService.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function getMissingKeys(): string[] {
  const missing: string[] = [];
  if (!SUPABASE_URL) missing.push('SUPABASE_URL');
  if (!SUPABASE_ANON_KEY) missing.push('SUPABASE_ANON_KEY');
  if (!SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!process.env.VITE_SUPABASE_URL) missing.push('VITE_SUPABASE_URL');
  if (!process.env.VITE_SUPABASE_ANON_KEY) missing.push('VITE_SUPABASE_ANON_KEY');
  return missing;
}

function isSupabaseReady(): boolean {
  return Boolean(
    SUPABASE_URL.startsWith('http') &&
      SUPABASE_ANON_KEY.length > 20 &&
      SUPABASE_SERVICE_ROLE_KEY.length > 20
  );
}

let serviceClient: SupabaseClient | null = null;
function getServiceSupabase(): SupabaseClient {
  if (!isSupabaseReady()) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }
  if (!serviceClient) {
    serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return serviceClient;
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new Error('Only JPG, PNG, and WebP images under 5MB are allowed.'));
    }
    cb(null, true);
  },
});

function generateOrderCode(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(7);
  let code = 'BM-';
  for (let i = 0; i < 7; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

function normalizePhone(phone: string): string {
  return String(phone || '').replace(/[^\d]/g, '').slice(-10);
}

function isMissingSchemaError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === '42703' ||
    Boolean(err.message && (err.message.includes('does not exist') || err.message.includes('schema cache')))
  );
}

function getDhakaPeriodKeys() {
  const dhakaNow = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const y = dhakaNow.getUTCFullYear();
  const mIdx = dhakaNow.getUTCMonth();
  const d = dhakaNow.getUTCDate();
  const daily = `${y}-${String(mIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const monthly = `${y}-${String(mIdx + 1).padStart(2, '0')}`;
  const monthStartUtcIso = new Date(Date.UTC(y, mIdx, 1) - 6 * 60 * 60 * 1000).toISOString();

  const target = new Date(Date.UTC(y, mIdx, d));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const weekly = `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

  return { daily, weekly, monthly, monthStartUtcIso };
}

function generatePersonalCouponCode(cadence: 'daily' | 'weekly' | 'monthly'): string {
  const prefix = cadence === 'daily' ? 'BM-D' : cadence === 'weekly' ? 'BM-W' : 'BM-M';
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix}${suffix}`;
}

const REWARD_TASK_DEFINITIONS = [
  {
    task_key: 'daily_checkin',
    cadence: 'daily' as const,
    title_en: 'Daily Studio Check-In',
    title_bn: 'দৈনিক স্টুডিও চেক-ইন',
    description_en: 'Visit Baby Memory today and claim a fresh 5% discount coupon (valid 3 days).',
    description_bn: 'আজকে ভিজিট করে ৫% ডিসকাউন্ট কুপন সংগ্রহ করুন (মেয়াদ ৩ দিন)।',
    discount_type: 'percentage' as const,
    discount_value: 5,
    min_order_amount: 2000,
    valid_days: 3,
    requirement: 'instant' as const,
  },
  {
    task_key: 'daily_explore',
    cadence: 'daily' as const,
    title_en: 'Daily Keepsake Explorer',
    title_bn: 'দৈনিক কালেকশন এক্সপ্লোরার',
    description_en: 'Browse our Memory Blanket Shop today to unlock a fixed discount coupon.',
    description_bn: 'আজকে কালেকশন পেজ ঘুরে দেখেই আনলক করুন নির্দিষ্ট টাকা ছাড়ের কুপন।',
    discount_type: 'fixed' as const,
    discount_value: 150,
    min_order_amount: 2500,
    valid_days: 3,
    requirement: 'explore' as const,
  },
  {
    task_key: 'weekly_club',
    cadence: 'weekly' as const,
    title_en: 'Weekly Parent Club Reward',
    title_bn: 'সাপ্তাহিক প্যারেন্ট ক্লাব গিফট',
    description_en: 'Claim a 10% keepsake coupon once every week for any heirloom blanket order.',
    description_bn: 'প্রতি সপ্তাহে একবার সংগ্রহ করুন ১০% ছাড়ের বিশেষ মেমরি কম্বল কুপন।',
    discount_type: 'percentage' as const,
    discount_value: 10,
    min_order_amount: 3500,
    valid_days: 10,
    requirement: 'instant' as const,
  },
  {
    task_key: 'weekly_studio_guide',
    cadence: 'weekly' as const,
    title_en: 'Weekly Studio Packing & Guide',
    title_bn: 'সাপ্তাহিক স্টুডিও ও কাপড় গাইড টাস্ক',
    description_en: 'Read How It Works or Fabric Sending Guide this week to unlock a BDT 350 voucher.',
    description_bn: 'এই সপ্তাহে কীভাবে কাজ করে বা কাপড় পাঠানোর নিয়ম পেজ পড়লেই পাবেন ৩৫০ টাকা ছাড়ের ভাউচার।',
    discount_type: 'fixed' as const,
    discount_value: 350,
    min_order_amount: 3500,
    valid_days: 10,
    requirement: 'studio_guide' as const,
  },
  {
    task_key: 'monthly_profile_pass',
    cadence: 'monthly' as const,
    title_en: 'Monthly Heirloom Pass',
    title_bn: 'মাসিক হেয়ারলুম পাস',
    description_en: 'Keep your delivery profile complete (name, phone & address) to claim 15% OFF each month.',
    description_bn: 'আপনার প্রোফাইল ও ডেলিভারি ঠিকানা সম্পূর্ণ রাখলেই প্রতি মাসে পাবেন ১৫% ছাড়ের কুপন।',
    discount_type: 'percentage' as const,
    discount_value: 15,
    min_order_amount: 4500,
    valid_days: 30,
    requirement: 'profile_complete' as const,
  },
  {
    task_key: 'monthly_order_milestone',
    cadence: 'monthly' as const,
    title_en: 'Monthly Order Milestone',
    title_bn: 'মাসিক অর্ডার মাইলস্টোন',
    description_en: 'Place at least 1 order this month while signed in to unlock a BDT 600 thank-you coupon.',
    description_bn: 'এই মাসে লগইন অবস্থায় অন্তত ১টি অর্ডার করলেই আনলক হবে ৬০০ টাকার বিশেষ কুপন।',
    discount_type: 'fixed' as const,
    discount_value: 600,
    min_order_amount: 5000,
    valid_days: 30,
    requirement: 'monthly_order' as const,
  },
];

interface UserRequest extends Request {
  authUser?: {
    id: string;
    email: string;
    fullName?: string;
  };
}

async function extractAuthUser(req: Request): Promise<{ id: string; email: string; fullName?: string } | null> {
  if (!isSupabaseReady()) return null;
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    const sb = getServiceSupabase();
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data?.user) return null;
    return {
      id: data.user.id,
      email: data.user.email || '',
      fullName: (data.user.user_metadata?.full_name as string | undefined) || '',
    };
  } catch {
    return null;
  }
}

async function requireUser(req: UserRequest, res: Response, next: NextFunction) {
  if (!isSupabaseReady()) {
    return res.status(503).json({
      code: 'SUPABASE_NOT_CONFIGURED',
      error: 'Member services are temporarily unavailable.',
    });
  }
  const authUser = await extractAuthUser(req);
  if (!authUser) {
    return res.status(401).json({ error: 'Please sign in to your Baby Memory account to continue.' });
  }
  req.authUser = authUser;
  return next();
}

interface AdminRequest extends Request {
  adminRecord?: {
    id: string;
    auth_user_id: string;
    email: string;
    full_name: string;
  };
}

async function requireAdmin(req: AdminRequest, res: Response, next: NextFunction) {
  if (!isSupabaseReady()) {
    return res.status(503).json({
      code: 'SUPABASE_NOT_CONFIGURED',
      error: 'Supabase credentials are not configured on the server.',
    });
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing admin authentication token.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Empty authentication token.' });
  }

  try {
    const sb = getServiceSupabase();
    const { data: userData, error: userErr } = await sb.auth.getUser(token);
    if (userErr || !userData?.user) {
      return res.status(401).json({ error: 'Invalid or expired admin session.' });
    }

    const { data: adminRow, error: adminErr } = await sb
      .from('admins')
      .select('id, auth_user_id, email, full_name, is_active')
      .eq('auth_user_id', userData.user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (adminErr || !adminRow) {
      return res.status(403).json({ error: 'This account is not authorized as the studio administrator.' });
    }

    req.adminRecord = {
      id: adminRow.id,
      auth_user_id: adminRow.auth_user_id,
      email: adminRow.email,
      full_name: adminRow.full_name,
    };
    return next();
  } catch (err) {
    return res.status(500).json({ error: (err as Error).message });
  }
}

function resolvePublicBaseUrl(req: Request): string {
  const envUrl = sanitizeHttpUrl(process.env.APP_URL || '');
  if (envUrl) return envUrl.replace(/\/+$/, '');
  const proto = req.protocol || 'https';
  const host = req.get('host') || 'localhost:3000';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        'Disallow: /setup',
        'Disallow: /checkout',
        'Disallow: /cart',
        'Disallow: /account',
        'Disallow: /order-history',
        '',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    const lastMod = new Date().toISOString().split('T')[0];
    const publicPaths = [
      { path: '/', changefreq: 'weekly', priority: '1.0' },
      { path: '/shop', changefreq: 'weekly', priority: '0.9' },
      { path: '/how-it-works', changefreq: 'monthly', priority: '0.8' },
      { path: '/fabric-guide', changefreq: 'monthly', priority: '0.8' },
      { path: '/gallery', changefreq: 'weekly', priority: '0.8' },
      { path: '/about', changefreq: 'monthly', priority: '0.7' },
      { path: '/faq', changefreq: 'monthly', priority: '0.7' },
      { path: '/contact', changefreq: 'monthly', priority: '0.7' },
      { path: '/coupons', changefreq: 'daily', priority: '0.7' },
      { path: '/track-order', changefreq: 'monthly', priority: '0.6' },
      { path: '/privacy-policy', changefreq: 'yearly', priority: '0.3' },
      { path: '/terms-and-conditions', changefreq: 'yearly', priority: '0.3' },
    ];

    const xmlSafe = (val: string) =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const entries = publicPaths
      .map(
        (item) => `  <url>
    <loc>${xmlSafe(`${baseUrl}${item.path}`)}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`
      )
      .join('\n');

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`
    );
  });

  // Health & configuration status
  app.get('/api/health', (_req, res) => {
    res.json({
      configured: isSupabaseReady(),
      hasPublicClient: Boolean(SUPABASE_URL && SUPABASE_ANON_KEY),
      missingKeys: getMissingKeys(),
    });
  });

  // Expose SQL setup snippets cleanly from /supabase/ for the Setup Guide console
  app.get('/api/setup-docs', (_req, res) => {
    const baseDir = path.resolve(process.cwd(), 'supabase');
    const files = [
      { key: 'schema', label: '001_schema.sql', rel: path.join('migrations', '001_schema.sql') },
      { key: 'rls', label: '002_rls_policies.sql', rel: path.join('migrations', '002_rls_policies.sql') },
      { key: 'storage', label: '003_storage.sql', rel: path.join('migrations', '003_storage.sql') },
      { key: 'functions', label: '004_functions.sql', rel: path.join('migrations', '004_functions.sql') },
      { key: 'email', label: '005_email_settings.sql', rel: path.join('migrations', '005_email_settings.sql') },
      { key: 'rewards', label: '006_user_accounts_and_rewards.sql', rel: path.join('migrations', '006_user_accounts_and_rewards.sql') },
      { key: 'seed', label: 'seed.sql', rel: 'seed.sql' },
    ];

    const docs = files.map((file) => {
      const target = path.resolve(baseDir, file.rel);
      if (!target.startsWith(baseDir + path.sep) || !fs.existsSync(target)) {
        return { key: file.key, label: file.label, content: '' };
      }
      return {
        key: file.key,
        label: file.label,
        content: fs.readFileSync(target, 'utf8'),
      };
    });

    res.json({ docs });
  });

  // Public Storefront Catalog & Settings
  app.get('/api/storefront', async (_req, res) => {
    if (!isSupabaseReady()) {
      return res.json({ configured: false });
    }

    try {
      const sb = getServiceSupabase();
      const [catsRes, prodsRes, slidesRes, reviewsRes, settingsRes] = await Promise.all([
        sb.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
        sb
          .from('products')
          .select('*, category:categories(*), blanket_sizes(*), product_images(*)')
          .eq('is_available', true)
          .order('sort_order', { ascending: true }),
        sb.from('homepage_slides').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
        sb.from('reviews').select('*').eq('is_published', true).order('created_at', { ascending: false }),
        sb.from('site_settings').select('*').eq('setting_key', 'default').maybeSingle(),
      ]);

      return res.json({
        configured: true,
        categories: catsRes.data || [],
        products: prodsRes.data || [],
        slides: slidesRes.data || [],
        reviews: reviewsRes.data || [],
        settings: settingsRes.data || null,
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Validate coupon preview (supports both public promo coupons and personal task reward coupons)
  app.post('/api/coupons/validate', async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({ code: 'SUPABASE_NOT_CONFIGURED', error: 'Coupon validation is temporarily unavailable.' });
    }
    try {
      const code = String(req.body?.code || '').trim().toUpperCase();
      const subtotal = Number(req.body?.subtotal || 0);
      if (!code) return res.status(400).json({ error: 'Coupon code required.' });

      const sb = getServiceSupabase();
      const { data: coupon } = await sb
        .from('coupons')
        .select('*')
        .eq('code', code)
        .eq('is_active', true)
        .maybeSingle();

      if (!coupon) {
        return res.status(404).json({ error: 'Invalid or inactive coupon code.' });
      }
      if (coupon.owner_auth_user_id) {
        const authUser = await extractAuthUser(req);
        if (!authUser || authUser.id !== coupon.owner_auth_user_id) {
          return res.status(403).json({
            error: 'This reward coupon belongs to a member account. Please sign in with the matching account.',
          });
        }
      }
      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        return res.status(400).json({ error: 'This coupon has expired.' });
      }
      if (coupon.max_uses != null && Number(coupon.used_count || 0) >= Number(coupon.max_uses)) {
        return res.status(400).json({ error: 'This coupon has already been redeemed.' });
      }
      if (subtotal < Number(coupon.min_order_amount)) {
        return res.status(400).json({ error: `Minimum order amount of ${coupon.min_order_amount} required.` });
      }

      const discountAmount =
        coupon.discount_type === 'percentage'
          ? Math.round((subtotal * Number(coupon.discount_value)) / 100)
          : Number(coupon.discount_value);

      return res.json({
        valid: true,
        code: coupon.code,
        discountAmount,
        description: coupon.description,
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Private Bucket Upload: Customer reference clothing photo
  app.post('/api/uploads/customer-reference', upload.single('file'), async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({ code: 'SUPABASE_NOT_CONFIGURED', error: 'Photo uploads are temporarily unavailable.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Image file is required.' });
    }

    try {
      const sb = getServiceSupabase();
      const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
      const storagePath = `references/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}${ext}`;

      const { error } = await sb.storage
        .from('customer-uploads')
        .upload(storagePath, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false,
        });

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      return res.json({ path: storagePath });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Private Bucket Upload: Manual payment proof screenshot
  app.post('/api/uploads/payment-proof', upload.single('file'), async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({ code: 'SUPABASE_NOT_CONFIGURED', error: 'Payment proof uploads are temporarily unavailable.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Payment proof image is required.' });
    }

    try {
      const sb = getServiceSupabase();
      const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
      const storagePath = `proofs/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}${ext}`;

      const { error } = await sb.storage
        .from('payment-proofs')
        .upload(storagePath, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false,
        });

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      return res.json({ path: storagePath });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Guest Order Creation (Server-side price verification + non-sequential Order ID)
  app.post('/api/orders', async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Online checkout is temporarily unavailable. Please contact our studio.',
      });
    }

    try {
      const authUser = await extractAuthUser(req);
      if (!authUser) {
        return res.status(401).json({
          code: 'AUTH_REQUIRED',
          error: 'Please sign in or register a member account before placing an order.',
        });
      }

      const {
        customer,
        items,
        customDesign,
        payment,
        deliveryZone,
        couponCode,
        customerNotes,
        courierInstructionsAck,
        termsAccepted,
        idempotencyKey,
      } = req.body || {};

      if (
        !customer?.full_name ||
        !customer?.phone ||
        !customer?.email ||
        !customer?.full_address ||
        !customer?.district ||
        !customer?.area
      ) {
        return res.status(400).json({ error: 'Please complete all required delivery details including your email address.' });
      }

      const trimmedEmail = String(customer.email).trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address for order confirmation.' });
      }

      if (!courierInstructionsAck || !termsAccepted) {
        return res.status(400).json({
          error: 'You must acknowledge the physical baby clothes courier requirement and terms.',
        });
      }

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Your bag is empty.' });
      }

      const sb = getServiceSupabase();

      const { data: settings } = await sb
        .from('site_settings')
        .select(
          'brand_name, tagline, currency, delivery_charge_inside, delivery_charge_outside, courier_recipient_name, courier_phone, courier_address, courier_instructions, support_email, whatsapp_number, payment_instructions'
        )
        .eq('setting_key', 'default')
        .maybeSingle();

      let subtotal = 0;
      let totalCustomizationFee = 0;
      const validatedItems = [];

      for (const item of items) {
        const { data: sizeRow, error: sizeErr } = await sb
          .from('blanket_sizes')
          .select('id, product_id, label, dimensions, price, is_available, products(title, base_embroidery_fee, is_available)')
          .eq('id', item.blanketSizeId)
          .single();

        if (sizeErr || !sizeRow || !sizeRow.is_available) {
          return res.status(400).json({ error: 'One of the selected blanket sizes is unavailable.' });
        }

        const unitPrice = Number(sizeRow.price);
        if (unitPrice <= 0) {
          return res.status(400).json({ error: 'Selected blanket size price must be configured by Admin first.' });
        }

        const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
        const prod = sizeRow.products as unknown as { title: string; base_embroidery_fee: number };
        const embroideryFee = item.includeEmbroidery ? Number(prod?.base_embroidery_fee || 0) : 0;
        const lineTotal = (unitPrice + embroideryFee) * qty;

        subtotal += unitPrice * qty;
        totalCustomizationFee += embroideryFee * qty;

        validatedItems.push({
          product_id: sizeRow.product_id,
          blanket_size_id: sizeRow.id,
          product_title: prod?.title || 'Memory Blanket',
          size_label: sizeRow.label,
          dimensions: sizeRow.dimensions,
          quantity: qty,
          unit_price: unitPrice,
          customization_fee: embroideryFee,
          line_total: lineTotal,
        });
      }

      const deliveryCharge =
        deliveryZone === 'outside'
          ? Number(settings?.delivery_charge_outside || 0)
          : Number(settings?.delivery_charge_inside || 0);

      let discountAmount = 0;
      let couponId: string | null = null;
      let usedCouponMaxUses: number | null = null;
      let usedCouponPrevCount = 0;

      if (couponCode) {
        const { data: coupon } = await sb
          .from('coupons')
          .select('*')
          .eq('code', String(couponCode).trim().toUpperCase())
          .eq('is_active', true)
          .maybeSingle();

        if (!coupon) {
          return res.status(400).json({ error: 'Invalid or inactive coupon code.' });
        }
        if (coupon.owner_auth_user_id && (!authUser || authUser.id !== coupon.owner_auth_user_id)) {
          return res.status(403).json({ error: 'This reward coupon belongs to another account.' });
        }
        if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
          return res.status(400).json({ error: 'This coupon has expired.' });
        }
        if (coupon.max_uses != null && Number(coupon.used_count || 0) >= Number(coupon.max_uses)) {
          return res.status(400).json({ error: 'This coupon has already been used.' });
        }

        if (subtotal >= Number(coupon.min_order_amount)) {
          couponId = coupon.id;
          usedCouponMaxUses = coupon.max_uses != null ? Number(coupon.max_uses) : null;
          usedCouponPrevCount = Number(coupon.used_count || 0);
          discountAmount =
            coupon.discount_type === 'percentage'
              ? Math.round((subtotal * Number(coupon.discount_value)) / 100)
              : Number(coupon.discount_value);
        }
      }

      const totalAmount = Math.max(0, subtotal + totalCustomizationFee + deliveryCharge - discountAmount);
      const rawCodPct = (settings?.payment_instructions as Record<string, unknown> | null)?.cod_advance_percent;
      const codAdvancePercent =
        rawCodPct === undefined || rawCodPct === null || String(rawCodPct).trim() === ''
          ? 50
          : Math.max(0, Math.min(100, Math.round(Number(rawCodPct) || 0)));
      const requiresCodAdvance = payment?.paymentMethod === 'Cash on Delivery' && codAdvancePercent > 0 && totalAmount > 0;
      const codAdvanceAmount = requiresCodAdvance ? Math.round((totalAmount * codAdvancePercent) / 100) : 0;
      const codRemainingAmount = Math.max(0, totalAmount - codAdvanceAmount);
      const codAdvanceChannel = requiresCodAdvance
        ? String(payment?.codAdvanceChannel || 'bKash').trim()
        : '';

      const orderCode = generateOrderCode();

      const mappedDesign = customDesign
        ? {
            blanket_size_label: customDesign.blanketSizeLabel || validatedItems[0]?.size_label || 'Custom',
            baby_name: customDesign.babyName || '',
            baby_dob: customDesign.babyDob || '',
            preferred_color: customDesign.preferredColor || '',
            design_preference: customDesign.designPreference || '',
            special_message: customDesign.specialMessage || '',
            clothes_count: Number(customDesign.clothesCount || 0),
            clothes_types: customDesign.clothesTypes || '',
            reference_photo_path: customDesign.referencePhotoPath || '',
            additional_instructions: customDesign.additionalInstructions || '',
          }
        : null;

      const mappedPayment = payment?.paymentMethod
        ? {
            payment_method: payment.paymentMethod,
            sender_number: payment.senderNumber || '',
            transaction_id: payment.transactionId || '',
            proof_path: payment.proofPath || '',
          }
        : null;

      const { data, error } = await sb.rpc('create_guest_order_atomic', {
        p_order_code: orderCode,
        p_idempotency_key: idempotencyKey || null,
        p_customer: customer,
        p_items: validatedItems,
        p_custom_design: mappedDesign,
        p_payment: mappedPayment,
        p_subtotal: subtotal,
        p_customization_fee: totalCustomizationFee,
        p_delivery_charge: deliveryCharge,
        p_discount_amount: discountAmount,
        p_total_amount: totalAmount,
        p_currency: settings?.currency || 'BDT',
        p_customer_notes: customerNotes || null,
        p_courier_instructions_ack: Boolean(courierInstructionsAck),
        p_terms_accepted: Boolean(termsAccepted),
        p_coupon_id: couponId,
      });

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      const rpcResult = (data || {}) as { order_id?: string; order_code?: string; duplicate?: boolean };
      let emailSent = false;

      if (!rpcResult.duplicate && rpcResult.order_id && authUser) {
        try {
          await sb.from('orders').update({ auth_user_id: authUser.id }).eq('id', rpcResult.order_id);
        } catch {
          // Optional migration column auth_user_id may not exist yet
        }
      }

      if (!rpcResult.duplicate && couponId) {
        try {
          const nextUsed = usedCouponPrevCount + 1;
          const couponPatch: Record<string, unknown> = { used_count: nextUsed };
          if (usedCouponMaxUses != null && nextUsed >= usedCouponMaxUses) {
            couponPatch.is_active = false;
          }
          await sb.from('coupons').update(couponPatch).eq('id', couponId);
        } catch {
          // Non-fatal if migration columns not applied yet
        }
      }

      if (!rpcResult.duplicate && rpcResult.order_id && requiresCodAdvance) {
        const currencyCode = settings?.currency || 'BDT';
        await sb
          .from('payments')
          .update({
            amount: codAdvanceAmount,
            admin_notes: `COD Advance (${codAdvancePercent}% via ${codAdvanceChannel}): ${currencyCode} ${codAdvanceAmount} · Remaining Due on Delivery: ${currencyCode} ${codRemainingAmount}`,
          })
          .eq('order_id', rpcResult.order_id);
      }

      if (!rpcResult.duplicate) {
        try {
          const { data: emailCfg } = await sb
            .from('email_settings')
            .select('*')
            .eq('setting_key', 'default')
            .maybeSingle();

          if (
            emailCfg &&
            emailCfg.is_enabled &&
            emailCfg.smtp_host &&
            emailCfg.smtp_user &&
            emailCfg.smtp_pass
          ) {
            const reqOrigin = `${req.protocol}://${req.get('host')}`;
            const websiteBaseUrl = sanitizeHttpUrl(
              emailCfg.website_url || process.env.APP_URL || reqOrigin,
              reqOrigin
            );

            const emailOutcome = await sendOrderConfirmationEmail(emailCfg as EmailConfigRecord, {
              orderCode: rpcResult.order_code || orderCode,
              createdAtIso: new Date().toISOString(),
              currency: settings?.currency || 'BDT',
              subtotal,
              customizationFee: totalCustomizationFee,
              deliveryCharge,
              discountAmount,
              totalAmount,
              paymentMethod: mappedPayment?.payment_method || 'Pending Selection',
              paymentStatus:
                mappedPayment && (mappedPayment.transaction_id || mappedPayment.proof_path)
                  ? 'Pending Verification'
                  : 'Unpaid',
              codAdvancePercent: requiresCodAdvance ? codAdvancePercent : undefined,
              codAdvanceAmount: requiresCodAdvance ? codAdvanceAmount : undefined,
              codRemainingAmount: requiresCodAdvance ? codRemainingAmount : undefined,
              codAdvanceChannel: requiresCodAdvance ? codAdvanceChannel : undefined,
              customer: {
                full_name: String(customer.full_name).trim(),
                phone: String(customer.phone).trim(),
                alt_phone: customer.alt_phone ? String(customer.alt_phone).trim() : '',
                email: trimmedEmail,
                full_address: String(customer.full_address).trim(),
                district: String(customer.district).trim(),
                area: String(customer.area).trim(),
                postal_code: customer.postal_code ? String(customer.postal_code).trim() : '',
              },
              items: validatedItems,
              customDesign: mappedDesign,
              customerNotes: customerNotes ? String(customerNotes).trim() : '',
              studio: {
                brandName: settings?.brand_name || 'Baby Memory',
                tagline: settings?.tagline || 'Every Stitch Holds a Memory.',
                courierRecipient: settings?.courier_recipient_name || 'Baby Memory Atelier — Receiving Desk',
                courierPhone: settings?.courier_phone || '',
                courierAddress: settings?.courier_address || '',
                courierInstructions: settings?.courier_instructions || '',
                supportEmail: settings?.support_email || '',
                whatsappNumber: settings?.whatsapp_number || '',
              },
              websiteBaseUrl,
            });
            emailSent = emailOutcome.sent;
          }
        } catch (mailErr) {
          console.error('Order confirmation email failed:', (mailErr as Error).message);
        }
      }

      return res.json({
        ...rpcResult,
        total_amount: totalAmount,
        currency: settings?.currency || 'BDT',
        email_sent: emailSent,
        cod_advance_percent: requiresCodAdvance ? codAdvancePercent : 0,
        cod_advance_amount: codAdvanceAmount,
        cod_remaining_amount: codRemainingAmount,
        cod_advance_channel: codAdvanceChannel,
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Guest Order Tracking (Requires BOTH Order ID & matching phone)
  app.post('/api/orders/track', async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Live order tracking is temporarily unavailable.',
      });
    }

    try {
      const orderCode = String(req.body?.orderCode || '').trim().toUpperCase();
      const phone = String(req.body?.phone || '').trim();

      if (!orderCode || !phone) {
        return res.status(400).json({ error: 'Both Order ID and phone number are required.' });
      }

      const sb = getServiceSupabase();
      const { data: order, error } = await sb
        .from('orders')
        .select(`
          id, order_code, status, payment_status, total_amount, currency, created_at, updated_at,
          customers(full_name, phone, district),
          order_items(product_title, size_label, dimensions, quantity),
          fabric_submissions(status, courier_company, tracking_number, dispatched_at, received_at),
          courier_records(direction, courier_company, tracking_number, delivery_status, dispatch_date),
          order_status_history(status, note, created_at)
        `)
        .eq('order_code', orderCode)
        .single();

      if (error || !order) {
        return res.status(404).json({ error: 'No order found with that Order ID.' });
      }

      const customer = order.customers as unknown as {
        full_name: string;
        phone: string;
        district: string;
      };
      if (normalizePhone(customer.phone) !== normalizePhone(phone)) {
        return res.status(403).json({ error: 'The phone number does not match this Order ID.' });
      }

      return res.json({
        order_code: order.order_code,
        status: order.status,
        payment_status: order.payment_status,
        total_amount: order.total_amount,
        currency: order.currency,
        created_at: order.created_at,
        customer_first_name: customer.full_name.split(' ')[0],
        district: customer.district,
        items: order.order_items || [],
        fabric_submission: Array.isArray(order.fabric_submissions)
          ? order.fabric_submissions[0] || null
          : order.fabric_submissions || null,
        courier_records: order.courier_records || [],
        timeline: order.order_status_history || [],
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Guest Courier Tracking Submission (for mailing baby clothes)
  app.post('/api/orders/submit-courier', async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({ code: 'SUPABASE_NOT_CONFIGURED', error: 'Courier submission is temporarily unavailable.' });
    }

    try {
      const { orderCode, phone, courierCompany, trackingNumber, clothesQty, notes } = req.body || {};
      if (!orderCode || !phone || !courierCompany || !trackingNumber) {
        return res.status(400).json({
          error: 'Order ID, phone number, courier company, and tracking number are required.',
        });
      }

      const sb = getServiceSupabase();
      const { data: order } = await sb
        .from('orders')
        .select('id, customers(phone)')
        .eq('order_code', String(orderCode).trim().toUpperCase())
        .single();

      if (!order) {
        return res.status(404).json({ error: 'Order not found.' });
      }

      const custPhone = (order.customers as unknown as { phone: string }).phone;
      if (normalizePhone(custPhone) !== normalizePhone(String(phone))) {
        return res.status(403).json({ error: 'Phone number verification failed.' });
      }

      const now = new Date().toISOString();

      await sb
        .from('fabric_submissions')
        .update({
          courier_company: String(courierCompany).trim(),
          tracking_number: String(trackingNumber).trim(),
          customer_declared_qty: Number(clothesQty) || 0,
          customer_notes: notes ? String(notes).trim() : null,
          dispatched_at: now,
          status: 'Clothes Dispatched',
        })
        .eq('order_id', order.id);

      await sb.from('courier_records').insert({
        order_id: order.id,
        direction: 'customer_to_studio',
        courier_company: String(courierCompany).trim(),
        tracking_number: String(trackingNumber).trim(),
        dispatch_date: now,
        delivery_status: 'Dispatched',
        notes: notes ? String(notes).trim() : null,
      });

      await sb.from('orders').update({ status: 'Clothes Dispatched' }).eq('id', order.id);
      await sb.from('order_status_history').insert({
        order_id: order.id,
        status: 'Clothes Dispatched',
        note: `Customer submitted ${String(courierCompany).trim()} tracking #${String(trackingNumber).trim()}. Pending studio receipt.`,
      });

      return res.json({ ok: true });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Manual Payment Submission (right after order submit or from Order History / Track Order)
  app.post('/api/orders/submit-payment', async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({ code: 'SUPABASE_NOT_CONFIGURED', error: 'Payment submission is temporarily unavailable.' });
    }

    try {
      const { orderCode, phone, paymentMethod, senderNumber, transactionId, proofPath, isCodAdvance } = req.body || {};
      if (!orderCode || !phone || !paymentMethod) {
        return res.status(400).json({ error: 'Order ID, phone, and payment method are required.' });
      }
      if (!String(senderNumber || '').trim() || (!String(transactionId || '').trim() && !String(proofPath || '').trim())) {
        return res.status(400).json({
          error: 'Please provide your sender mobile number and Transaction ID or payment screenshot.',
        });
      }

      const sb = getServiceSupabase();
      const { data: order } = await sb
        .from('orders')
        .select('id, status, total_amount, currency, customers(phone), payments(id, payment_method, status, transaction_id, proof_path, admin_notes)')
        .eq('order_code', String(orderCode).trim().toUpperCase())
        .single();

      if (!order) return res.status(404).json({ error: 'Order not found.' });
      const custPhone = (order.customers as unknown as { phone: string }).phone;
      if (normalizePhone(custPhone) !== normalizePhone(String(phone))) {
        return res.status(403).json({ error: 'Verification failed.' });
      }

      const existingPayments = (order.payments || []) as Array<{
        id: string;
        payment_method: string;
        status: string;
        transaction_id?: string | null;
        proof_path?: string | null;
        admin_notes?: string | null;
      }>;

      const { data: site } = await sb
        .from('site_settings')
        .select('currency, payment_instructions')
        .eq('setting_key', 'default')
        .maybeSingle();

      const rawCodPct = (site?.payment_instructions as Record<string, unknown> | null)?.cod_advance_percent;
      const codAdvancePercent =
        rawCodPct === undefined || rawCodPct === null || String(rawCodPct).trim() === ''
          ? 50
          : Math.max(0, Math.min(100, Math.round(Number(rawCodPct) || 0)));

      const orderIsCod =
        Boolean(isCodAdvance) ||
        existingPayments.some(
          (p) => p.payment_method === 'Cash on Delivery' || String(p.admin_notes || '').startsWith('COD Advance')
        );
      const totalAmt = Number(order.total_amount || 0);
      const currencyCode = order.currency || site?.currency || 'BDT';
      const payAmount =
        orderIsCod && codAdvancePercent > 0
          ? Math.round((totalAmt * codAdvancePercent) / 100)
          : totalAmt;
      const remainingAmt = Math.max(0, totalAmt - payAmount);
      const computedNotes = orderIsCod
        ? `COD Advance (${codAdvancePercent}% via ${paymentMethod}): ${currencyCode} ${payAmount} · Remaining Due on Delivery: ${currencyCode} ${remainingAmt}`
        : `Full Payment (${paymentMethod}): ${currencyCode} ${payAmount}`;

      const emptyPlaceholder = existingPayments.find(
        (p) => p.status === 'Unpaid' && !p.transaction_id && !p.proof_path
      );

      if (emptyPlaceholder) {
        await sb
          .from('payments')
          .update({
            payment_method: orderIsCod ? `Cash on Delivery (${paymentMethod})` : paymentMethod,
            sender_number: String(senderNumber).trim(),
            transaction_id: transactionId ? String(transactionId).trim() : null,
            amount: payAmount,
            proof_path: proofPath || null,
            status: 'Pending Verification',
            admin_notes: computedNotes,
          })
          .eq('id', emptyPlaceholder.id);
      } else {
        await sb.from('payments').insert({
          order_id: order.id,
          payment_method: orderIsCod ? `Cash on Delivery (${paymentMethod})` : paymentMethod,
          sender_number: String(senderNumber).trim(),
          transaction_id: transactionId ? String(transactionId).trim() : null,
          amount: payAmount,
          proof_path: proofPath || null,
          status: 'Pending Verification',
          admin_notes: computedNotes,
        });
      }

      await sb.from('orders').update({ payment_status: 'Pending Verification' }).eq('id', order.id);
      await sb.from('order_status_history').insert({
        order_id: order.id,
        status: order.status,
        note: `Payment reference submitted via ${paymentMethod} (${currencyCode} ${payAmount}${transactionId ? `, TrxID: ${String(transactionId).trim()}` : ''}). Pending Admin verification.`,
      });

      return res.json({
        ok: true,
        payment_status: 'Pending Verification',
        paid_amount: payAmount,
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Newsletter signup
  app.post('/api/newsletter', async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({ code: 'SUPABASE_NOT_CONFIGURED', error: 'Newsletter signup is temporarily unavailable.' });
    }
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      const sb = getServiceSupabase();
      await sb.from('newsletter_subscribers').upsert({ email }, { onConflict: 'email' });
      return res.json({ ok: true });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // =========================================================================
  // MEMBER ACCOUNT, PROFILE, ORDER HISTORY & REWARD COUPON TASKS
  // =========================================================================

  // Member Registration (creates Supabase Auth user + user_profiles row)
  app.post('/api/auth/register', async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({
        code: 'SUPABASE_NOT_CONFIGURED',
        error: 'Registration is temporarily unavailable.',
      });
    }
    try {
      const fullName = String(req.body?.fullName || '').trim();
      const phone = String(req.body?.phone || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const fullAddress = String(req.body?.fullAddress || '').trim();
      const district = String(req.body?.district || 'Dhaka').trim() || 'Dhaka';
      const area = String(req.body?.area || '').trim();
      const postalCode = String(req.body?.postalCode || '').trim();

      if (!fullName || !phone || !email || !password) {
        return res.status(400).json({ error: 'Full name, phone, email, and password are required.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }

      const sb = getServiceSupabase();
      const { data: created, error: createErr } = await sb.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, phone },
      });

      if (createErr || !created?.user) {
        const msg = createErr?.message || 'Could not create account.';
        const status = msg.toLowerCase().includes('already') ? 409 : 400;
        return res.status(status).json({ error: msg });
      }

      let needsMigration = false;
      const { error: profErr } = await sb.from('user_profiles').upsert(
        {
          auth_user_id: created.user.id,
          email,
          full_name: fullName,
          phone,
          full_address: fullAddress,
          district,
          area,
          postal_code: postalCode || null,
        },
        { onConflict: 'auth_user_id' }
      );
      if (profErr && isMissingSchemaError(profErr)) {
        needsMigration = true;
      }

      return res.json({ ok: true, needsMigration });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Get & Update Member Profile
  app.get('/api/account/profile', requireUser, async (req: UserRequest, res) => {
    try {
      const sb = getServiceSupabase();
      const { data, error } = await sb
        .from('user_profiles')
        .select('*')
        .eq('auth_user_id', req.authUser!.id)
        .maybeSingle();

      if (error && isMissingSchemaError(error)) {
        return res.json({
          needsMigration: true,
          profile: {
            auth_user_id: req.authUser!.id,
            email: req.authUser!.email,
            full_name: req.authUser!.fullName || '',
            phone: '',
            alt_phone: '',
            full_address: '',
            district: 'Dhaka',
            area: '',
            postal_code: '',
          },
        });
      }

      return res.json({
        needsMigration: false,
        profile: data || {
          auth_user_id: req.authUser!.id,
          email: req.authUser!.email,
          full_name: req.authUser!.fullName || '',
          phone: '',
          alt_phone: '',
          full_address: '',
          district: 'Dhaka',
          area: '',
          postal_code: '',
        },
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/account/profile', requireUser, async (req: UserRequest, res) => {
    try {
      const fullName = String(req.body?.full_name || '').trim();
      const phone = String(req.body?.phone || '').trim();
      const altPhone = String(req.body?.alt_phone || '').trim();
      const fullAddress = String(req.body?.full_address || '').trim();
      const district = String(req.body?.district || 'Dhaka').trim() || 'Dhaka';
      const area = String(req.body?.area || '').trim();
      const postalCode = String(req.body?.postal_code || '').trim();

      if (!fullName || !phone) {
        return res.status(400).json({ error: 'Full name and mobile number are required.' });
      }

      const sb = getServiceSupabase();
      const { data, error } = await sb
        .from('user_profiles')
        .upsert(
          {
            auth_user_id: req.authUser!.id,
            email: req.authUser!.email,
            full_name: fullName,
            phone,
            alt_phone: altPhone || null,
            full_address: fullAddress,
            district,
            area,
            postal_code: postalCode || null,
          },
          { onConflict: 'auth_user_id' }
        )
        .select('*')
        .single();

      if (error) {
        if (isMissingSchemaError(error)) {
          return res.status(400).json({
            error: 'Please run supabase/migrations/006_user_accounts_and_rewards.sql in Supabase SQL Editor first.',
          });
        }
        return res.status(400).json({ error: error.message });
      }

      return res.json({ ok: true, profile: data });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Member Order History with Live Tracking details
  app.get('/api/account/orders', requireUser, async (req: UserRequest, res) => {
    try {
      const sb = getServiceSupabase();
      const { data: orders, error } = await sb
        .from('orders')
        .select(`
          id, order_code, status, payment_status, subtotal, customization_fee, delivery_charge, discount_amount, total_amount, currency, created_at,
          customers(full_name, phone, district, area, full_address),
          order_items(product_title, size_label, dimensions, quantity),
          custom_designs(baby_name, preferred_color, design_preference, clothes_count),
          fabric_submissions(status, courier_company, tracking_number, dispatched_at, received_at),
          courier_records(direction, courier_company, tracking_number, delivery_status, dispatch_date),
          payments(payment_method, sender_number, transaction_id, amount, status, admin_notes, created_at),
          production(stage, assigned_artisan, quality_check_passed),
          order_status_history(status, note, created_at)
        `)
        .eq('auth_user_id', req.authUser!.id)
        .order('created_at', { ascending: false });

      if (error) {
        if (isMissingSchemaError(error)) {
          return res.json({ needsMigration: true, orders: [] });
        }
        return res.status(400).json({ error: error.message });
      }

      const formatted = (orders || []).map((o) => {
        const cust = (Array.isArray(o.customers) ? o.customers[0] : o.customers) as
          | { full_name?: string; phone?: string; district?: string; area?: string; full_address?: string }
          | null;
        const design = Array.isArray(o.custom_designs) ? o.custom_designs[0] || null : o.custom_designs || null;
        const fab = Array.isArray(o.fabric_submissions)
          ? o.fabric_submissions[0] || null
          : o.fabric_submissions || null;
        const prod = Array.isArray(o.production) ? o.production[0] || null : o.production || null;
        const sortedTimeline = [...(o.order_status_history || [])].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );

        return {
          id: o.id,
          order_code: o.order_code,
          status: o.status,
          payment_status: o.payment_status,
          subtotal: Number(o.subtotal || 0),
          customization_fee: Number(o.customization_fee || 0),
          delivery_charge: Number(o.delivery_charge || 0),
          discount_amount: Number(o.discount_amount || 0),
          total_amount: Number(o.total_amount || 0),
          currency: o.currency || 'BDT',
          created_at: o.created_at,
          customer_first_name: (cust?.full_name || '').split(' ')[0] || 'Customer',
          customer_name: cust?.full_name || '',
          customer_phone: cust?.phone || '',
          district: cust?.district || '',
          area: cust?.area || '',
          full_address: cust?.full_address || '',
          items: o.order_items || [],
          custom_design: design,
          fabric_submission: fab,
          courier_records: o.courier_records || [],
          payments: o.payments || [],
          production: prod,
          timeline: sortedTimeline,
        };
      });

      return res.json({ needsMigration: false, orders: formatted });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Link a guest order to the signed-in member account (requires Order ID + matching phone)
  app.post('/api/account/link-order', requireUser, async (req: UserRequest, res) => {
    try {
      const orderCode = String(req.body?.orderCode || '').trim().toUpperCase();
      const phone = String(req.body?.phone || '').trim();
      if (!orderCode || !phone) {
        return res.status(400).json({ error: 'Both Order ID and phone number are required.' });
      }

      const sb = getServiceSupabase();
      const { data: order, error } = await sb
        .from('orders')
        .select('id, auth_user_id, customers(phone)')
        .eq('order_code', orderCode)
        .maybeSingle();

      if (error && isMissingSchemaError(error)) {
        return res.status(400).json({
          error: 'Please run supabase/migrations/006_user_accounts_and_rewards.sql first.',
        });
      }
      if (!order) {
        return res.status(404).json({ error: 'No order found with that Order ID.' });
      }

      const custPhone = (order.customers as unknown as { phone: string })?.phone || '';
      if (normalizePhone(custPhone) !== normalizePhone(phone)) {
        return res.status(403).json({ error: 'Phone number does not match this Order ID.' });
      }
      if (order.auth_user_id && order.auth_user_id !== req.authUser!.id) {
        return res.status(403).json({ error: 'This order is already linked to another member account.' });
      }

      const { error: updErr } = await sb
        .from('orders')
        .update({ auth_user_id: req.authUser!.id })
        .eq('id', order.id);

      if (updErr) return res.status(400).json({ error: updErr.message });
      return res.json({ ok: true });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // Daily, Weekly & Monthly Reward Coupon Tasks + User Coupon Wallet
  app.get('/api/rewards/tasks', async (req, res) => {
    const periods = getDhakaPeriodKeys();
    const authUser = await extractAuthUser(req);

    if (!isSupabaseReady()) {
      return res.json({
        authenticated: false,
        needsMigration: false,
        currency: 'BDT',
        periodKeys: periods,
        profileComplete: false,
        monthlyOrderCount: 0,
        tasks: REWARD_TASK_DEFINITIONS.map((task) => ({
          ...task,
          period_key: periods[task.cadence],
          eligible: task.requirement === 'instant' || task.requirement === 'explore' || task.requirement === 'studio_guide',
          claimed: false,
          claimed_code: null,
          claimed_at: null,
        })),
        wallet: [],
      });
    }

    try {
      const sb = getServiceSupabase();
      const { data: site } = await sb
        .from('site_settings')
        .select('currency')
        .eq('setting_key', 'default')
        .maybeSingle();
      const currency = site?.currency || 'BDT';

      if (!authUser) {
        return res.json({
          authenticated: false,
          needsMigration: false,
          currency,
          periodKeys: periods,
          profileComplete: false,
          monthlyOrderCount: 0,
          tasks: REWARD_TASK_DEFINITIONS.map((task) => ({
            ...task,
            period_key: periods[task.cadence],
            eligible: task.requirement === 'instant',
            claimed: false,
            claimed_code: null,
            claimed_at: null,
          })),
          wallet: [],
        });
      }

      let needsMigration = false;
      const [claimsRes, profileRes, walletRes, monthlyOrdersRes] = await Promise.all([
        sb
          .from('user_task_claims')
          .select('*')
          .eq('auth_user_id', authUser.id)
          .in('period_key', [periods.daily, periods.weekly, periods.monthly]),
        sb.from('user_profiles').select('*').eq('auth_user_id', authUser.id).maybeSingle(),
        sb
          .from('coupons')
          .select('*')
          .eq('owner_auth_user_id', authUser.id)
          .order('created_at', { ascending: false }),
        sb
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('auth_user_id', authUser.id)
          .gte('created_at', periods.monthStartUtcIso),
      ]);

      if (
        isMissingSchemaError(claimsRes.error) ||
        isMissingSchemaError(profileRes.error) ||
        isMissingSchemaError(walletRes.error)
      ) {
        needsMigration = true;
      }

      const claims = claimsRes.data || [];
      const prof = profileRes.data;
      const profileComplete = Boolean(
        prof?.full_name?.trim() &&
          prof?.phone?.trim() &&
          prof?.full_address?.trim() &&
          prof?.district?.trim() &&
          prof?.area?.trim()
      );
      const monthlyOrderCount = monthlyOrdersRes.error ? 0 : Number(monthlyOrdersRes.count || 0);

      const tasks = REWARD_TASK_DEFINITIONS.map((task) => {
        const pKey = periods[task.cadence];
        const existing = claims.find((c) => c.task_key === task.task_key && c.period_key === pKey);
        let eligible = true;
        if (task.requirement === 'profile_complete') eligible = profileComplete;
        if (task.requirement === 'monthly_order') eligible = monthlyOrderCount >= 1;

        return {
          ...task,
          period_key: pKey,
          eligible,
          claimed: Boolean(existing),
          claimed_code: existing?.coupon_code || null,
          claimed_at: existing?.claimed_at || null,
        };
      });

      return res.json({
        authenticated: true,
        needsMigration,
        currency,
        periodKeys: periods,
        profileComplete,
        monthlyOrderCount,
        tasks,
        wallet: walletRes.data || [],
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/rewards/claim', requireUser, async (req: UserRequest, res) => {
    try {
      const taskKey = String(req.body?.taskKey || '').trim();
      const clientProgress = req.body?.clientProgress || {};
      const task = REWARD_TASK_DEFINITIONS.find((t) => t.task_key === taskKey);
      if (!task) {
        return res.status(400).json({ error: 'Unknown reward task.' });
      }

      const sb = getServiceSupabase();
      const periods = getDhakaPeriodKeys();
      const periodKey = periods[task.cadence];

      if (task.requirement === 'explore' && !clientProgress.exploredShop) {
        return res.status(400).json({ error: 'Please visit the Shop page first to complete this daily task.' });
      }
      if (task.requirement === 'studio_guide' && !clientProgress.viewedStudioGuide) {
        return res.status(400).json({ error: 'Please read How It Works or the Fabric Guide first to complete this weekly task.' });
      }
      if (task.requirement === 'profile_complete') {
        const { data: prof, error: profErr } = await sb
          .from('user_profiles')
          .select('*')
          .eq('auth_user_id', req.authUser!.id)
          .maybeSingle();
        if (profErr && isMissingSchemaError(profErr)) {
          return res.status(400).json({
            error: 'Please run supabase/migrations/006_user_accounts_and_rewards.sql first.',
          });
        }
        const ok = Boolean(
          prof?.full_name?.trim() &&
            prof?.phone?.trim() &&
            prof?.full_address?.trim() &&
            prof?.district?.trim() &&
            prof?.area?.trim()
        );
        if (!ok) {
          return res.status(400).json({ error: 'Complete your Name, Phone & Full Delivery Address in Profile first.' });
        }
      }
      if (task.requirement === 'monthly_order') {
        const { count } = await sb
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('auth_user_id', req.authUser!.id)
          .gte('created_at', periods.monthStartUtcIso);
        if (!count || count < 1) {
          return res.status(400).json({ error: 'Place at least 1 order while signed in this month to unlock this reward.' });
        }
      }

      const { data: existingClaim, error: existingErr } = await sb
        .from('user_task_claims')
        .select('*')
        .eq('auth_user_id', req.authUser!.id)
        .eq('task_key', task.task_key)
        .eq('period_key', periodKey)
        .maybeSingle();

      if (existingErr && isMissingSchemaError(existingErr)) {
        return res.status(400).json({
          error: 'Please run supabase/migrations/006_user_accounts_and_rewards.sql in Supabase SQL Editor first.',
        });
      }
      if (existingClaim) {
        return res.status(409).json({
          error: `You already claimed this ${task.cadence} reward (${existingClaim.coupon_code}).`,
        });
      }

      const couponCode = generatePersonalCouponCode(task.cadence);
      const expiresAt = new Date(Date.now() + task.valid_days * 24 * 60 * 60 * 1000).toISOString();

      const { data: createdCoupon, error: couponErr } = await sb
        .from('coupons')
        .insert({
          code: couponCode,
          description: `${task.title_en} (${periodKey})`,
          discount_type: task.discount_type,
          discount_value: task.discount_value,
          min_order_amount: task.min_order_amount,
          is_active: true,
          expires_at: expiresAt,
          owner_auth_user_id: req.authUser!.id,
          source_cadence: task.cadence,
          max_uses: 1,
          used_count: 0,
        })
        .select('*')
        .single();

      if (couponErr || !createdCoupon) {
        return res.status(400).json({ error: couponErr?.message || 'Could not generate reward coupon.' });
      }

      const { data: createdClaim, error: claimErr } = await sb
        .from('user_task_claims')
        .insert({
          auth_user_id: req.authUser!.id,
          task_key: task.task_key,
          cadence: task.cadence,
          period_key: periodKey,
          coupon_id: createdCoupon.id,
          coupon_code: couponCode,
        })
        .select('*')
        .single();

      if (claimErr) {
        await sb.from('coupons').delete().eq('id', createdCoupon.id);
        return res.status(409).json({ error: 'Reward already claimed for this period.' });
      }

      return res.json({ ok: true, coupon: createdCoupon, claim: createdClaim });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  // =========================================================================
  // ADMIN API ROUTES (Verified Supabase Auth + public.admins active check)
  // =========================================================================

  app.get('/api/admin/me', requireAdmin, (req: AdminRequest, res) => {
    res.json({ admin: req.adminRecord });
  });

  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    try {
      const sb = getServiceSupabase();
      const [ordersRes, fabricRes, prodRes] = await Promise.all([
        sb
          .from('orders')
          .select('id, order_code, status, payment_status, total_amount, currency, created_at, customers(full_name, phone, district)')
          .order('created_at', { ascending: false }),
        sb.from('fabric_submissions').select('status'),
        sb.from('production').select('stage'),
      ]);

      const orders = ordersRes.data || [];
      const fabrics = fabricRes.data || [];
      const productions = prodRes.data || [];

      const totalOrders = orders.length;
      const totalRevenue = orders
        .filter((o) => o.payment_status === 'Verified')
        .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
      const pendingOrders = orders.filter((o) => o.status === 'Order Placed' || o.status === 'Awaiting Clothes').length;
      const clothesAwaiting = fabrics.filter((f) => f.status === 'Awaiting Clothes' || f.status === 'Clothes Dispatched').length;
      const clothesReceived = fabrics.filter((f) => ['Clothes Received', 'Fabric Inspection', 'Accepted'].includes(f.status)).length;
      const activeProduction = productions.filter((p) => p.stage !== 'Completed').length;
      const deliveredOrders = orders.filter((o) => o.status === 'Delivered').length;

      // Monthly Revenue Chart aggregation (last 6 months)
      const monthMap = new Map<string, number>();
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        monthMap.set(key, 0);
      }
      for (const o of orders) {
        if (o.payment_status !== 'Verified') continue;
        const d = new Date(o.created_at);
        const key = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        if (monthMap.has(key)) {
          monthMap.set(key, (monthMap.get(key) || 0) + Number(o.total_amount || 0));
        }
      }

      const monthlyRevenue = Array.from(monthMap.entries()).map(([month, amount]) => ({ month, amount }));

      res.json({
        stats: {
          totalOrders,
          totalRevenue,
          pendingOrders,
          clothesAwaiting,
          clothesReceived,
          activeProduction,
          deliveredOrders,
        },
        monthlyRevenue,
        recentOrders: orders.slice(0, 8),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Full Registered Users List for Admin Panel
  app.get('/api/admin/users', requireAdmin, async (_req, res) => {
    try {
      const sb = getServiceSupabase();
      const [authListRes, profilesRes, ordersRes, adminsRes, siteRes] = await Promise.all([
        sb.auth.admin.listUsers({ page: 1, perPage: 1000 }),
        sb.from('user_profiles').select('*'),
        sb
          .from('orders')
          .select('id, order_code, auth_user_id, status, payment_status, total_amount, currency, created_at, customers(full_name, phone, district, area, full_address)')
          .order('created_at', { ascending: false }),
        sb.from('admins').select('auth_user_id, is_active'),
        sb.from('site_settings').select('currency').eq('setting_key', 'default').maybeSingle(),
      ]);

      const defaultCurrency = siteRes.data?.currency || 'BDT';
      const authUsers = authListRes.data?.users || [];
      const profiles = profilesRes.error && isMissingSchemaError(profilesRes.error) ? [] : profilesRes.data || [];
      const allOrders = ordersRes.data || [];
      const adminIds = new Set(
        (adminsRes.data || []).filter((a) => a.is_active !== false).map((a) => a.auth_user_id)
      );

      const profileById = new Map<string, (typeof profiles)[number]>();
      for (const p of profiles) {
        if (p.auth_user_id) profileById.set(p.auth_user_id, p);
      }

      const ordersByUser = new Map<string, typeof allOrders>();
      for (const o of allOrders) {
        if (!o.auth_user_id) continue;
        const list = ordersByUser.get(o.auth_user_id) || [];
        list.push(o);
        ordersByUser.set(o.auth_user_id, list);
      }

      const userMap = new Map<
        string,
        {
          id: string;
          email: string;
          full_name: string;
          phone: string;
          alt_phone: string;
          full_address: string;
          district: string;
          area: string;
          postal_code: string;
          is_admin: boolean;
          created_at: string;
          last_sign_in_at: string | null;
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
      >();

      for (const au of authUsers) {
        const prof = profileById.get(au.id);
        const userOrders = ordersByUser.get(au.id) || [];
        const latestOrderCust = userOrders[0]?.customers as unknown as
          | { full_name?: string; phone?: string; district?: string; area?: string; full_address?: string }
          | null;

        const nonCancelled = userOrders.filter((o) => o.status !== 'Cancelled');
        const totalSpent = nonCancelled.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

        userMap.set(au.id, {
          id: au.id,
          email: prof?.email || au.email || '',
          full_name:
            prof?.full_name ||
            String(au.user_metadata?.full_name || '') ||
            latestOrderCust?.full_name ||
            'Member',
          phone:
            prof?.phone ||
            String(au.user_metadata?.phone || '') ||
            latestOrderCust?.phone ||
            '',
          alt_phone: prof?.alt_phone || '',
          full_address: prof?.full_address || latestOrderCust?.full_address || '',
          district: prof?.district || latestOrderCust?.district || '',
          area: prof?.area || latestOrderCust?.area || '',
          postal_code: prof?.postal_code || '',
          is_admin: adminIds.has(au.id),
          created_at: au.created_at || new Date().toISOString(),
          last_sign_in_at: au.last_sign_in_at || null,
          order_count: userOrders.length,
          total_spent: totalSpent,
          currency: userOrders[0]?.currency || defaultCurrency,
          recent_orders: userOrders.slice(0, 5).map((o) => ({
            order_code: o.order_code,
            status: o.status,
            payment_status: o.payment_status,
            total_amount: Number(o.total_amount || 0),
            currency: o.currency || defaultCurrency,
            created_at: o.created_at,
          })),
        });
      }

      // Include any orphan profiles if listUsers skipped them
      for (const p of profiles) {
        if (!p.auth_user_id || userMap.has(p.auth_user_id)) continue;
        const userOrders = ordersByUser.get(p.auth_user_id) || [];
        const nonCancelled = userOrders.filter((o) => o.status !== 'Cancelled');
        userMap.set(p.auth_user_id, {
          id: p.auth_user_id,
          email: p.email || '',
          full_name: p.full_name || 'Member',
          phone: p.phone || '',
          alt_phone: p.alt_phone || '',
          full_address: p.full_address || '',
          district: p.district || '',
          area: p.area || '',
          postal_code: p.postal_code || '',
          is_admin: adminIds.has(p.auth_user_id),
          created_at: p.created_at || new Date().toISOString(),
          last_sign_in_at: null,
          order_count: userOrders.length,
          total_spent: nonCancelled.reduce((sum, o) => sum + Number(o.total_amount || 0), 0),
          currency: userOrders[0]?.currency || defaultCurrency,
          recent_orders: userOrders.slice(0, 5).map((o) => ({
            order_code: o.order_code,
            status: o.status,
            payment_status: o.payment_status,
            total_amount: Number(o.total_amount || 0),
            currency: o.currency || defaultCurrency,
            created_at: o.created_at,
          })),
        });
      }

      const users = Array.from(userMap.values()).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      return res.json({ users });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/admin/orders', requireAdmin, async (_req, res) => {
    try {
      const sb = getServiceSupabase();
      const { data: orders, error } = await sb
        .from('orders')
        .select(`
          *,
          customers(*),
          order_items(*),
          custom_designs(*),
          fabric_submissions(*),
          fabric_inspections(*),
          courier_records(*),
          payments(*),
          production(*),
          order_status_history(*)
        `)
        .order('created_at', { ascending: false });

      if (error) return res.status(400).json({ error: error.message });

      // Generate signed URLs for private buckets
      const enriched = await Promise.all(
        (orders || []).map(async (order) => {
          const designs = await Promise.all(
            (order.custom_designs || []).map(async (d: Record<string, unknown>) => {
              let signedRefUrl: string | null = null;
              if (d.reference_photo_path) {
                const { data } = await sb.storage
                  .from('customer-uploads')
                  .createSignedUrl(String(d.reference_photo_path), 3600);
                signedRefUrl = data?.signedUrl || null;
              }
              return { ...d, signed_reference_url: signedRefUrl };
            })
          );

          const payments = await Promise.all(
            (order.payments || []).map(async (p: Record<string, unknown>) => {
              let signedProofUrl: string | null = null;
              if (p.proof_path) {
                const { data } = await sb.storage
                  .from('payment-proofs')
                  .createSignedUrl(String(p.proof_path), 3600);
                signedProofUrl = data?.signedUrl || null;
              }
              return { ...p, signed_proof_url: signedProofUrl };
            })
          );

          return {
            ...order,
            custom_designs: designs,
            payments,
          };
        })
      );

      res.json({ orders: enriched });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/quick-order', requireAdmin, async (req: AdminRequest, res) => {
    try {
      const {
        customer,
        items,
        customDesign,
        payment,
        deliveryCharge: rawDeliveryCharge,
        discountAmount: rawDiscountAmount,
        customerNotes,
        initialOrderStatus,
        sendEmail,
      } = req.body || {};

      if (
        !customer?.full_name ||
        !customer?.phone ||
        !customer?.full_address ||
        !customer?.district ||
        !customer?.area
      ) {
        return res.status(400).json({
          error: 'Customer full name, phone, full address, district, and area are required.',
        });
      }

      const trimmedEmail = customer?.email ? String(customer.email).trim() : '';
      if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        return res.status(400).json({ error: 'Customer email address format is invalid.' });
      }

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Please include at least one blanket item.' });
      }

      const sb = getServiceSupabase();
      const { data: settings } = await sb
        .from('site_settings')
        .select(
          'brand_name, tagline, currency, delivery_charge_inside, delivery_charge_outside, courier_recipient_name, courier_phone, courier_address, courier_instructions, support_email, whatsapp_number, payment_instructions'
        )
        .eq('setting_key', 'default')
        .maybeSingle();

      let subtotal = 0;
      let totalCustomizationFee = 0;
      const preparedItems = [];

      for (const rawItem of items) {
        const qty = Math.max(1, Math.min(20, Math.round(Number(rawItem.quantity) || 1)));
        const unitPrice = Math.max(0, Number(rawItem.unitPrice || 0));
        const embroideryFee = rawItem.includeEmbroidery ? Math.max(0, Number(rawItem.embroideryFee || 0)) : 0;
        const lineTotal = (unitPrice + embroideryFee) * qty;

        subtotal += unitPrice * qty;
        totalCustomizationFee += embroideryFee * qty;

        preparedItems.push({
          product_id: rawItem.productId ? String(rawItem.productId) : '',
          blanket_size_id: rawItem.blanketSizeId ? String(rawItem.blanketSizeId) : '',
          product_title: String(rawItem.productTitle || 'Memory Blanket').trim(),
          size_label: String(rawItem.sizeLabel || 'Custom').trim(),
          dimensions: String(rawItem.dimensions || 'Standard Keepsake').trim(),
          quantity: qty,
          unit_price: unitPrice,
          customization_fee: embroideryFee,
          line_total: lineTotal,
        });
      }

      const deliveryCharge = Math.max(0, Number(rawDeliveryCharge ?? 0));
      const discountAmount = Math.max(0, Number(rawDiscountAmount ?? 0));
      const totalAmount = Math.max(0, subtotal + totalCustomizationFee + deliveryCharge - discountAmount);

      const rawCodPct =
        payment?.codAdvancePercent ??
        (settings?.payment_instructions as Record<string, unknown> | null)?.cod_advance_percent;
      const codAdvancePercent =
        rawCodPct === undefined || rawCodPct === null || String(rawCodPct).trim() === ''
          ? 25
          : Math.max(0, Math.min(100, Math.round(Number(rawCodPct) || 0)));
      const isCodAdvance = payment?.paymentMethod === 'Cash on Delivery' && codAdvancePercent > 0 && totalAmount > 0;
      const codAdvanceAmount = isCodAdvance ? Math.round((totalAmount * codAdvancePercent) / 100) : 0;
      const codRemainingAmount = Math.max(0, totalAmount - codAdvanceAmount);
      const codAdvanceChannel = isCodAdvance ? String(payment?.codAdvanceChannel || 'bKash').trim() : '';

      const orderCode = generateOrderCode();

      const hasDesign =
        customDesign &&
        (customDesign.babyName ||
          customDesign.babyDob ||
          customDesign.preferredColor ||
          customDesign.designPreference ||
          customDesign.specialMessage ||
          customDesign.clothesTypes ||
          Number(customDesign.clothesCount || 0) > 0);

      const mappedDesign = hasDesign
        ? {
            blanket_size_label: customDesign.blanketSizeLabel || preparedItems[0]?.size_label || 'Custom',
            baby_name: String(customDesign.babyName || '').trim(),
            baby_dob: String(customDesign.babyDob || '').trim(),
            preferred_color: String(customDesign.preferredColor || '').trim(),
            design_preference: String(customDesign.designPreference || '').trim(),
            special_message: String(customDesign.specialMessage || '').trim(),
            clothes_count: Math.max(0, Number(customDesign.clothesCount || 0)),
            clothes_types: String(customDesign.clothesTypes || '').trim(),
            reference_photo_path: '',
            additional_instructions: String(customDesign.additionalInstructions || '').trim(),
          }
        : null;

      const mappedPayment = payment?.paymentMethod
        ? {
            payment_method: String(payment.paymentMethod),
            sender_number: String(payment.senderNumber || '').trim(),
            transaction_id: String(payment.transactionId || '').trim(),
            proof_path: '',
          }
        : null;

      const { data, error } = await sb.rpc('create_guest_order_atomic', {
        p_order_code: orderCode,
        p_idempotency_key: null,
        p_customer: {
          full_name: String(customer.full_name).trim(),
          phone: String(customer.phone).trim(),
          alt_phone: customer.alt_phone ? String(customer.alt_phone).trim() : '',
          email: trimmedEmail,
          full_address: String(customer.full_address).trim(),
          district: String(customer.district).trim(),
          area: String(customer.area).trim(),
          postal_code: customer.postal_code ? String(customer.postal_code).trim() : '',
        },
        p_items: preparedItems,
        p_custom_design: mappedDesign,
        p_payment: mappedPayment,
        p_subtotal: subtotal,
        p_customization_fee: totalCustomizationFee,
        p_delivery_charge: deliveryCharge,
        p_discount_amount: discountAmount,
        p_total_amount: totalAmount,
        p_currency: settings?.currency || 'BDT',
        p_customer_notes: customerNotes ? String(customerNotes).trim() : null,
        p_courier_instructions_ack: true,
        p_terms_accepted: true,
        p_coupon_id: null,
      });

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      const rpcResult = (data || {}) as { order_id?: string; order_code?: string };
      const orderId = rpcResult.order_id;
      const finalOrderCode = rpcResult.order_code || orderCode;
      const currencyCode = settings?.currency || 'BDT';

      const requestedPaymentStatus = ['Unpaid', 'Pending Verification', 'Verified'].includes(
        String(payment?.paymentStatus)
      )
        ? String(payment.paymentStatus)
        : mappedPayment?.transaction_id
          ? 'Pending Verification'
          : 'Unpaid';

      const requestedOrderStatus = [
        'Awaiting Clothes',
        'Clothes Received',
        'Ready for Production',
      ].includes(String(initialOrderStatus))
        ? String(initialOrderStatus)
        : 'Awaiting Clothes';

      if (orderId) {
        const now = new Date().toISOString();

        if (mappedPayment) {
          const noteParts = [];
          if (isCodAdvance) {
            noteParts.push(
              `COD Advance (${codAdvancePercent}% via ${codAdvanceChannel}): ${currencyCode} ${codAdvanceAmount} · Remaining Due: ${currencyCode} ${codRemainingAmount}`
            );
          }
          if (payment?.adminNotes) {
            noteParts.push(String(payment.adminNotes).trim());
          }
          await sb
            .from('payments')
            .update({
              amount: isCodAdvance ? codAdvanceAmount : totalAmount,
              status: requestedPaymentStatus,
              admin_notes: noteParts.join(' · ') || null,
              verified_by_admin_id: requestedPaymentStatus === 'Verified' ? req.adminRecord?.id || null : null,
              verified_at: requestedPaymentStatus === 'Verified' ? now : null,
            })
            .eq('order_id', orderId);
        }

        const orderPatch: Record<string, unknown> = {
          payment_status: requestedPaymentStatus,
        };
        if (requestedOrderStatus !== 'Awaiting Clothes') {
          orderPatch.status = requestedOrderStatus;
          await sb
            .from('fabric_submissions')
            .update({
              status: requestedOrderStatus === 'Ready for Production' ? 'Accepted' : 'Clothes Received',
              received_at: now,
            })
            .eq('order_id', orderId);
        }

        await sb.from('orders').update(orderPatch).eq('id', orderId);
        await sb.from('order_status_history').insert({
          order_id: orderId,
          status: requestedOrderStatus,
          note: `Quick Order entered manually by ${req.adminRecord?.full_name || 'Studio Admin'}`,
          changed_by_admin_id: req.adminRecord?.id || null,
        });
      }

      let emailSent = false;
      if (sendEmail !== false && trimmedEmail) {
        try {
          const { data: emailCfg } = await sb
            .from('email_settings')
            .select('*')
            .eq('setting_key', 'default')
            .maybeSingle();

          if (
            emailCfg &&
            emailCfg.is_enabled &&
            emailCfg.smtp_host &&
            emailCfg.smtp_user &&
            emailCfg.smtp_pass
          ) {
            const reqOrigin = `${req.protocol}://${req.get('host')}`;
            const websiteBaseUrl = sanitizeHttpUrl(
              emailCfg.website_url || process.env.APP_URL || reqOrigin,
              reqOrigin
            );

            const emailOutcome = await sendOrderConfirmationEmail(emailCfg as EmailConfigRecord, {
              orderCode: finalOrderCode,
              createdAtIso: new Date().toISOString(),
              currency: currencyCode,
              subtotal,
              customizationFee: totalCustomizationFee,
              deliveryCharge,
              discountAmount,
              totalAmount,
              paymentMethod: mappedPayment?.payment_method || 'Pending Selection',
              paymentStatus: requestedPaymentStatus,
              codAdvancePercent: isCodAdvance ? codAdvancePercent : undefined,
              codAdvanceAmount: isCodAdvance ? codAdvanceAmount : undefined,
              codRemainingAmount: isCodAdvance ? codRemainingAmount : undefined,
              codAdvanceChannel: isCodAdvance ? codAdvanceChannel : undefined,
              customer: {
                full_name: String(customer.full_name).trim(),
                phone: String(customer.phone).trim(),
                alt_phone: customer.alt_phone ? String(customer.alt_phone).trim() : '',
                email: trimmedEmail,
                full_address: String(customer.full_address).trim(),
                district: String(customer.district).trim(),
                area: String(customer.area).trim(),
                postal_code: customer.postal_code ? String(customer.postal_code).trim() : '',
              },
              items: preparedItems,
              customDesign: mappedDesign,
              customerNotes: customerNotes ? String(customerNotes).trim() : '',
              studio: {
                brandName: settings?.brand_name || 'Baby Memory',
                tagline: settings?.tagline || 'Every Stitch Holds a Memory.',
                courierRecipient: settings?.courier_recipient_name || 'Baby Memory Atelier — Receiving Desk',
                courierPhone: settings?.courier_phone || '',
                courierAddress: settings?.courier_address || '',
                courierInstructions: settings?.courier_instructions || '',
                supportEmail: settings?.support_email || '',
                whatsappNumber: settings?.whatsapp_number || '',
              },
              websiteBaseUrl,
            });
            emailSent = emailOutcome.sent;
          }
        } catch (mailErr) {
          console.error('Quick Order confirmation email failed:', (mailErr as Error).message);
        }
      }

      return res.json({
        ok: true,
        order_id: orderId,
        order_code: finalOrderCode,
        total_amount: totalAmount,
        currency: currencyCode,
        payment_status: requestedPaymentStatus,
        order_status: requestedOrderStatus,
        email_sent: emailSent,
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { id } = req.params;
      const { status, note } = req.body || {};
      if (!status) return res.status(400).json({ error: 'Status is required.' });

      const sb = getServiceSupabase();
      const { error } = await sb.from('orders').update({ status }).eq('id', id);
      if (error) return res.status(400).json({ error: error.message });

      await sb.from('order_status_history').insert({
        order_id: id,
        status,
        note: note || `Status updated to ${status}`,
        changed_by_admin_id: req.adminRecord?.id || null,
      });

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/orders/:id/fabric', requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { id } = req.params;
      const { status, decision, usableGarmentsCount, fabricNotes, receivedAt } = req.body || {};
      const sb = getServiceSupabase();

      const { data: sub } = await sb
        .from('fabric_submissions')
        .select('id')
        .eq('order_id', id)
        .single();

      if (!sub) return res.status(404).json({ error: 'Fabric submission record not found.' });

      const nextSubStatus = decision === 'Accepted'
        ? 'Accepted'
        : decision === 'Rejected'
          ? 'Rejected'
          : status || 'Fabric Inspection';

      await sb
        .from('fabric_submissions')
        .update({
          status: nextSubStatus,
          received_at: receivedAt || new Date().toISOString(),
        })
        .eq('id', sub.id);

      await sb.from('fabric_inspections').insert({
        order_id: id,
        fabric_submission_id: sub.id,
        inspector_admin_id: req.adminRecord?.id || null,
        decision: decision || 'Pending',
        usable_garments_count: usableGarmentsCount != null ? Number(usableGarmentsCount) : null,
        fabric_notes: fabricNotes || null,
        inspected_at: new Date().toISOString(),
      });

      let nextOrderStatus = 'Clothes Received';
      if (decision === 'Accepted') {
        nextOrderStatus = 'Ready for Production';
        await sb.from('production').upsert(
          { order_id: id, stage: 'Queued' },
          { onConflict: 'order_id' }
        );
      } else if (decision === 'Rejected') {
        nextOrderStatus = 'Fabric Inspection';
      } else if (status === 'Fabric Inspection') {
        nextOrderStatus = 'Fabric Inspection';
      }

      await sb.from('orders').update({ status: nextOrderStatus }).eq('id', id);
      await sb.from('order_status_history').insert({
        order_id: id,
        status: nextOrderStatus,
        note: fabricNotes || `Fabric status: ${nextSubStatus}`,
        changed_by_admin_id: req.adminRecord?.id || null,
      });

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/orders/:id/courier', requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { id } = req.params;
      const { direction, courierCompany, trackingNumber, deliveryStatus, notes } = req.body || {};
      if (!direction || !courierCompany || !trackingNumber) {
        return res.status(400).json({ error: 'Direction, courier company, and tracking number are required.' });
      }

      const sb = getServiceSupabase();
      const now = new Date().toISOString();

      await sb.from('courier_records').insert({
        order_id: id,
        direction,
        courier_company: courierCompany,
        tracking_number: trackingNumber,
        dispatch_date: now,
        delivery_status: deliveryStatus || 'Dispatched',
        delivered_at: deliveryStatus === 'Delivered' ? now : null,
        notes: notes || null,
      });

      if (direction === 'studio_to_customer') {
        const nextStatus = deliveryStatus === 'Delivered' ? 'Delivered' : 'Shipped';
        await sb.from('orders').update({ status: nextStatus }).eq('id', id);
        await sb.from('order_status_history').insert({
          order_id: id,
          status: nextStatus,
          note: `${courierCompany} tracking #${trackingNumber}`,
          changed_by_admin_id: req.adminRecord?.id || null,
        });
      }

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/orders/:id/payment', requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { id } = req.params;
      const { paymentId, status, adminNotes, refundAmount } = req.body || {};
      if (!status) return res.status(400).json({ error: 'Payment status is required.' });

      const sb = getServiceSupabase();
      const now = new Date().toISOString();

      if (paymentId) {
        await sb
          .from('payments')
          .update({
            status,
            admin_notes: adminNotes || null,
            verified_by_admin_id: req.adminRecord?.id || null,
            verified_at: status === 'Verified' ? now : null,
            refund_amount: refundAmount != null ? Number(refundAmount) : null,
            refunded_at: status === 'Refunded' ? now : null,
          })
          .eq('id', paymentId);
      }

      await sb.from('orders').update({ payment_status: status }).eq('id', id);

      const { data: curOrder } = await sb.from('orders').select('status').eq('id', id).maybeSingle();
      if (curOrder?.status) {
        await sb.from('order_status_history').insert({
          order_id: id,
          status: curOrder.status,
          note:
            status === 'Verified'
              ? `Payment verified & approved by Studio Admin${adminNotes ? ` — ${adminNotes}` : ''}. Current stage: ${curOrder.status}.`
              : `Payment status updated to ${status}${adminNotes ? ` — ${adminNotes}` : ''}.`,
          changed_by_admin_id: req.adminRecord?.id || null,
        });
      }

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/orders/:id/production', requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { id } = req.params;
      const { assignedArtisan, stage, qualityCheckPassed, qualityNotes, productionNotes } = req.body || {};
      const sb = getServiceSupabase();
      const now = new Date().toISOString();

      await sb.from('production').upsert(
        {
          order_id: id,
          assigned_artisan: assignedArtisan || null,
          stage: stage || 'Queued',
          quality_check_passed: Boolean(qualityCheckPassed),
          quality_notes: qualityNotes || null,
          production_notes: productionNotes || null,
          started_at: stage && stage !== 'Queued' ? now : null,
          completed_at: stage === 'Completed' ? now : null,
        },
        { onConflict: 'order_id' }
      );

      let orderStatus = 'Production';
      if (stage === 'Quality Check') orderStatus = 'Quality Check';
      if (stage === 'Queued') orderStatus = 'Ready for Production';

      await sb.from('orders').update({ status: orderStatus }).eq('id', id);
      await sb.from('order_status_history').insert({
        order_id: id,
        status: orderStatus,
        note: `Production stage: ${stage}${assignedArtisan ? ` · Artisan: ${assignedArtisan}` : ''}`,
        changed_by_admin_id: req.adminRecord?.id || null,
      });

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Admin Product CRUD
  app.get('/api/admin/catalog', requireAdmin, async (_req, res) => {
    try {
      const sb = getServiceSupabase();
      const [catsRes, prodsRes, slidesRes, reviewsRes, settingsRes] = await Promise.all([
        sb.from('categories').select('*').order('sort_order', { ascending: true }),
        sb.from('products').select('*, category:categories(*), blanket_sizes(*), product_images(*)').order('sort_order', { ascending: true }),
        sb.from('homepage_slides').select('*').order('sort_order', { ascending: true }),
        sb.from('reviews').select('*').order('created_at', { ascending: false }),
        sb.from('site_settings').select('*').eq('setting_key', 'default').maybeSingle(),
      ]);
      res.json({
        categories: catsRes.data || [],
        products: prodsRes.data || [],
        slides: slidesRes.data || [],
        reviews: reviewsRes.data || [],
        settings: settingsRes.data || null,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    try {
      const sb = getServiceSupabase();
      const { title, slug, subtitle, description, craftsmanshipNotes, careInstructions, categoryId, baseEmbroideryFee, isFeatured, isAvailable, sizes, imageUrls } = req.body || {};

      if (!title || !description) {
        return res.status(400).json({ error: 'Product title and description are required.' });
      }

      const finalSlug =
        (slug || title)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') +
        '-' +
        crypto.randomBytes(2).toString('hex');

      const { data: prod, error } = await sb
        .from('products')
        .insert({
          title,
          slug: finalSlug,
          subtitle: subtitle || null,
          description,
          craftsmanship_notes: craftsmanshipNotes || null,
          care_instructions: careInstructions || null,
          category_id: categoryId || null,
          base_embroidery_fee: Number(baseEmbroideryFee || 0),
          is_featured: Boolean(isFeatured),
          is_available: isAvailable !== false,
        })
        .select('*')
        .single();

      if (error || !prod) return res.status(400).json({ error: error?.message || 'Failed to create product.' });

      if (Array.isArray(sizes) && sizes.length > 0) {
        await sb.from('blanket_sizes').insert(
          sizes.map((s: Record<string, unknown>, idx: number) => ({
            product_id: prod.id,
            size_code: String(s.size_code || `SZ${idx + 1}`),
            label: String(s.label || 'Standard'),
            dimensions: String(s.dimensions || ''),
            min_clothes_qty: Number(s.min_clothes_qty || 10),
            max_clothes_qty: s.max_clothes_qty ? Number(s.max_clothes_qty) : null,
            price: Number(s.price || 0),
            production_days_min: Number(s.production_days_min || 14),
            production_days_max: Number(s.production_days_max || 21),
            is_available: s.is_available !== false,
            sort_order: idx + 1,
          }))
        );
      }

      if (Array.isArray(imageUrls) && imageUrls.length > 0) {
        await sb.from('product_images').insert(
          imageUrls.map((url: string, idx: number) => ({
            product_id: prod.id,
            image_url: url,
            alt_text: title,
            is_primary: idx === 0,
            sort_order: idx + 1,
          }))
        );
      }

      res.json({ product: prod });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { title, subtitle, description, craftsmanshipNotes, careInstructions, categoryId, baseEmbroideryFee, isFeatured, isAvailable, sizes, imageUrls } = req.body || {};
      const sb = getServiceSupabase();

      const { error } = await sb
        .from('products')
        .update({
          title,
          subtitle: subtitle || null,
          description,
          craftsmanship_notes: craftsmanshipNotes || null,
          care_instructions: careInstructions || null,
          category_id: categoryId || null,
          base_embroidery_fee: Number(baseEmbroideryFee || 0),
          is_featured: Boolean(isFeatured),
          is_available: Boolean(isAvailable),
        })
        .eq('id', id);

      if (error) return res.status(400).json({ error: error.message });

      if (Array.isArray(sizes)) {
        for (const s of sizes) {
          if (s.id) {
            await sb
              .from('blanket_sizes')
              .update({
                label: s.label,
                dimensions: s.dimensions,
                min_clothes_qty: Number(s.min_clothes_qty),
                max_clothes_qty: s.max_clothes_qty ? Number(s.max_clothes_qty) : null,
                price: Number(s.price),
                production_days_min: Number(s.production_days_min || 14),
                production_days_max: Number(s.production_days_max || 21),
                is_available: Boolean(s.is_available),
              })
              .eq('id', s.id);
          } else {
            await sb.from('blanket_sizes').insert({
              product_id: id,
              size_code: String(s.size_code || 'CUSTOM'),
              label: String(s.label),
              dimensions: String(s.dimensions),
              min_clothes_qty: Number(s.min_clothes_qty || 10),
              max_clothes_qty: s.max_clothes_qty ? Number(s.max_clothes_qty) : null,
              price: Number(s.price || 0),
              production_days_min: Number(s.production_days_min || 14),
              production_days_max: Number(s.production_days_max || 21),
              is_available: s.is_available !== false,
            });
          }
        }
      }

      if (Array.isArray(imageUrls) && imageUrls.length > 0) {
        await sb.from('product_images').delete().eq('product_id', id);
        await sb.from('product_images').insert(
          imageUrls.map((url: string, idx: number) => ({
            product_id: id,
            image_url: url,
            alt_text: title,
            is_primary: idx === 0,
            sort_order: idx + 1,
          }))
        );
      }

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const sb = getServiceSupabase();
      const { error } = await sb.from('products').delete().eq('id', req.params.id);
      if (error) return res.status(400).json({ error: error.message });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/uploads/public', requireAdmin, upload.single('file'), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'Image file is required.' });
      const bucket = String(req.body?.bucket || 'products');
      if (!['products', 'banners', 'finished-products'].includes(bucket)) {
        return res.status(400).json({ error: 'Invalid public bucket.' });
      }
      const sb = getServiceSupabase();
      const ext = path.extname(req.file.originalname).toLowerCase() || '.jpg';
      const storagePath = `${Date.now()}-${crypto.randomUUID()}${ext}`;

      const { error } = await sb.storage
        .from(bucket)
        .upload(storagePath, req.file.buffer, { contentType: req.file.mimetype, upsert: false });

      if (error) return res.status(400).json({ error: error.message });
      const { data } = sb.storage.from(bucket).getPublicUrl(storagePath);
      res.json({ publicUrl: data.publicUrl });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/admin/settings', requireAdmin, async (req, res) => {
    try {
      const sb = getServiceSupabase();
      const payload = req.body || {};
      delete payload.id;
      const { error } = await sb
        .from('site_settings')
        .upsert({ ...payload, setting_key: 'default' }, { onConflict: 'setting_key' });
      if (error) return res.status(400).json({ error: error.message });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/admin/email-settings', requireAdmin, async (_req, res) => {
    try {
      const sb = getServiceSupabase();
      const { data, error } = await sb
        .from('email_settings')
        .select('*')
        .eq('setting_key', 'default')
        .maybeSingle();

      if (error) {
        if (error.message?.includes('email_settings')) {
          return res.json({
            needsMigration: true,
            settings: {
              is_enabled: false,
              smtp_host: 'smtp.gmail.com',
              smtp_port: 587,
              smtp_secure: false,
              smtp_user: '',
              smtp_pass: '',
              has_smtp_pass: false,
              from_name: 'Baby Memory',
              from_email: '',
              reply_to_email: '',
              website_url: '',
            },
          });
        }
        return res.status(400).json({ error: error.message });
      }

      if (!data) {
        return res.json({
          needsMigration: false,
          settings: {
            is_enabled: false,
            smtp_host: 'smtp.gmail.com',
            smtp_port: 587,
            smtp_secure: false,
            smtp_user: '',
            smtp_pass: '',
            has_smtp_pass: false,
            from_name: 'Baby Memory',
            from_email: '',
            reply_to_email: '',
            website_url: '',
          },
        });
      }

      return res.json({
        needsMigration: false,
        settings: {
          is_enabled: Boolean(data.is_enabled),
          smtp_host: data.smtp_host || 'smtp.gmail.com',
          smtp_port: Number(data.smtp_port || 587),
          smtp_secure: Boolean(data.smtp_secure),
          smtp_user: data.smtp_user || '',
          smtp_pass: '',
          has_smtp_pass: Boolean(data.smtp_pass),
          from_name: data.from_name || 'Baby Memory',
          from_email: data.from_email || '',
          reply_to_email: data.reply_to_email || '',
          website_url: data.website_url || '',
        },
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/admin/email-settings', requireAdmin, async (req, res) => {
    try {
      const sb = getServiceSupabase();
      const body = req.body || {};
      const smtpPort = Number(body.smtp_port || 587);
      if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
        return res.status(400).json({ error: 'SMTP Port must be between 1 and 65535.' });
      }

      const { data: existing } = await sb
        .from('email_settings')
        .select('smtp_pass')
        .eq('setting_key', 'default')
        .maybeSingle();

      const nextPass = body.clear_smtp_pass
        ? ''
        : typeof body.smtp_pass === 'string' && body.smtp_pass.trim().length > 0
          ? body.smtp_pass
          : existing?.smtp_pass || '';

      const record = {
        setting_key: 'default',
        is_enabled: Boolean(body.is_enabled),
        smtp_host: String(body.smtp_host || 'smtp.gmail.com').trim(),
        smtp_port: smtpPort,
        smtp_secure: Boolean(body.smtp_secure),
        smtp_user: String(body.smtp_user || '').trim(),
        smtp_pass: nextPass,
        from_name: String(body.from_name || 'Baby Memory').trim(),
        from_email: String(body.from_email || '').trim(),
        reply_to_email: String(body.reply_to_email || '').trim(),
        website_url: body.website_url ? sanitizeHttpUrl(String(body.website_url), '') : '',
      };

      const { error } = await sb
        .from('email_settings')
        .upsert(record, { onConflict: 'setting_key' });

      if (error) return res.status(400).json({ error: error.message });

      return res.json({
        ok: true,
        has_smtp_pass: Boolean(nextPass),
      });
    } catch (err) {
      return res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/email-settings/test', requireAdmin, async (req, res) => {
    try {
      const sb = getServiceSupabase();
      const { testEmail, settings: draft } = req.body || {};
      const targetEmail = String(testEmail || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        return res.status(400).json({ error: 'Please enter a valid recipient email for the test.' });
      }

      const [{ data: savedEmail }, { data: site }] = await Promise.all([
        sb.from('email_settings').select('*').eq('setting_key', 'default').maybeSingle(),
        sb.from('site_settings').select('*').eq('setting_key', 'default').maybeSingle(),
      ]);

      const merged: EmailConfigRecord = {
        is_enabled: true,
        smtp_host: String(draft?.smtp_host || savedEmail?.smtp_host || '').trim(),
        smtp_port: Number(draft?.smtp_port || savedEmail?.smtp_port || 587),
        smtp_secure: Boolean(draft?.smtp_secure ?? savedEmail?.smtp_secure ?? false),
        smtp_user: String(draft?.smtp_user || savedEmail?.smtp_user || '').trim(),
        smtp_pass:
          typeof draft?.smtp_pass === 'string' && draft.smtp_pass.trim().length > 0
            ? draft.smtp_pass
            : savedEmail?.smtp_pass || '',
        from_name: String(draft?.from_name || savedEmail?.from_name || site?.brand_name || 'Baby Memory').trim(),
        from_email: String(draft?.from_email || savedEmail?.from_email || draft?.smtp_user || savedEmail?.smtp_user || '').trim(),
        reply_to_email: String(draft?.reply_to_email || savedEmail?.reply_to_email || '').trim(),
        website_url: String(draft?.website_url || savedEmail?.website_url || '').trim(),
      };

      if (!merged.smtp_host || !merged.smtp_user || !merged.smtp_pass) {
        return res.status(400).json({
          error: 'Please fill in SMTP Host, SMTP Username/Email, and SMTP Password / App Password first.',
        });
      }

      const reqOrigin = `${req.protocol}://${req.get('host')}`;
      const websiteBaseUrl = sanitizeHttpUrl(
        merged.website_url || process.env.APP_URL || reqOrigin,
        reqOrigin
      );

      await sendOrderConfirmationEmail(merged, {
        orderCode: 'BM-SAMPLE1',
        createdAtIso: new Date().toISOString(),
        currency: site?.currency || 'BDT',
        subtotal: 4500,
        customizationFee: 500,
        deliveryCharge: Number(site?.delivery_charge_inside || 120),
        discountAmount: 0,
        totalAmount: 5000 + Number(site?.delivery_charge_inside || 120),
        paymentMethod: 'bKash',
        paymentStatus: 'Pending Verification',
        customer: {
          full_name: 'Sample Parent',
          phone: '+880 1700-000000',
          email: targetEmail,
          full_address: 'House 24, Road 11, Banani',
          district: 'Dhaka',
          area: 'Banani',
          postal_code: '1213',
        },
        items: [
          {
            product_title: 'The Embroidered Keepsake Quilt',
            size_label: 'Medium',
            dimensions: '45 x 55 in (Toddler Bed)',
            quantity: 1,
            unit_price: 4500,
            customization_fee: 500,
            line_total: 5000,
          },
        ],
        customDesign: {
          blanket_size_label: 'Medium',
          baby_name: 'Arya',
          preferred_color: 'Blush Pink & Ivory',
          design_preference: 'Classic Grid Patchwork',
          special_message: 'Made with love from your first year',
          clothes_count: 16,
          clothes_types: 'Cotton onesies, sleepers & newborn cap',
        },
        studio: {
          brandName: site?.brand_name || 'Baby Memory',
          tagline: site?.tagline || 'Every Stitch Holds a Memory.',
          courierRecipient: site?.courier_recipient_name || 'Baby Memory Atelier — Receiving Desk',
          courierPhone: site?.courier_phone || '',
          courierAddress: site?.courier_address || '',
          courierInstructions: site?.courier_instructions || '',
          supportEmail: site?.support_email || '',
          whatsappNumber: site?.whatsapp_number || '',
        },
        websiteBaseUrl,
      });

      return res.json({ ok: true, message: `Test order confirmation email sent to ${targetEmail}` });
    } catch (err) {
      return res.status(400).json({ error: (err as Error).message });
    }
  });

  app.put('/api/admin/slides', requireAdmin, async (req, res) => {
    try {
      const sb = getServiceSupabase();
      const slides = req.body?.slides;
      if (!Array.isArray(slides)) return res.status(400).json({ error: 'Slides array required.' });
      for (const s of slides) {
        if (s.id && !String(s.id).startsWith('slide-')) {
          await sb
            .from('homepage_slides')
            .update({
              title: s.title,
              description: s.description,
              cta_label: s.cta_label,
              cta_target: s.cta_target,
              image_url: s.image_url,
              sort_order: s.sort_order,
              is_active: s.is_active,
            })
            .eq('id', s.id);
        }
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/reviews', requireAdmin, async (req, res) => {
    try {
      const sb = getServiceSupabase();
      const { customer_name, baby_age_label, location, rating, quote, before_image_url, after_image_url } = req.body || {};
      const { error } = await sb.from('reviews').insert({
        customer_name,
        baby_age_label,
        location,
        rating: Number(rating || 5),
        quote,
        before_image_url,
        after_image_url,
        is_published: true,
      });
      if (error) return res.status(400).json({ error: error.message });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
    try {
      const sb = getServiceSupabase();
      await sb.from('reviews').delete().eq('id', req.params.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Mount Vite middleware in development or serve built dist/ in production
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexPath)) {
        return res.status(404).send('App build not found.');
      }
      const baseUrl = resolvePublicBaseUrl(req);
      const safePath = (req.path || '/').replace(/["'<>\\]/g, '');
      const canonical = `${baseUrl}${safePath === '/' ? '/' : safePath.replace(/\/+$/, '')}`;
      const gscToken = String(process.env.GOOGLE_SITE_VERIFICATION || '').trim();

      const tags: string[] = [
        `<link rel="canonical" href="${canonical}" />`,
        `<meta property="og:url" content="${canonical}" />`,
      ];
      if (gscToken && /^[A-Za-z0-9_-]{8,120}$/.test(gscToken)) {
        tags.push(`<meta name="google-site-verification" content="${gscToken}" />`);
      }

      const html = fs.readFileSync(indexPath, 'utf8');
      const injected = html.replace('</head>', `  ${tags.join('\n  ')}\n  </head>`);
      return res.type('text/html').send(injected);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Baby Memory server listening on http://localhost:${PORT}`);
  });
}

startServer();
