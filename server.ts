import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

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

  // Validate coupon preview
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
      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        return res.status(400).json({ error: 'This coupon has expired.' });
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
        !customer?.full_address ||
        !customer?.district ||
        !customer?.area
      ) {
        return res.status(400).json({ error: 'Please complete all required delivery details.' });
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
        .select('currency, delivery_charge_inside, delivery_charge_outside')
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

      if (couponCode) {
        const { data: coupon } = await sb
          .from('coupons')
          .select('*')
          .eq('code', String(couponCode).trim().toUpperCase())
          .eq('is_active', true)
          .maybeSingle();

        if (coupon && subtotal >= Number(coupon.min_order_amount)) {
          couponId = coupon.id;
          discountAmount =
            coupon.discount_type === 'percentage'
              ? Math.round((subtotal * Number(coupon.discount_value)) / 100)
              : Number(coupon.discount_value);
        }
      }

      const totalAmount = Math.max(0, subtotal + totalCustomizationFee + deliveryCharge - discountAmount);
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

      return res.json({
        ...(data as object),
        total_amount: totalAmount,
        currency: settings?.currency || 'BDT',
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

  // Guest Manual Payment Submission
  app.post('/api/orders/submit-payment', async (req, res) => {
    if (!isSupabaseReady()) {
      return res.status(503).json({ code: 'SUPABASE_NOT_CONFIGURED', error: 'Payment submission is temporarily unavailable.' });
    }

    try {
      const { orderCode, phone, paymentMethod, senderNumber, transactionId, proofPath } = req.body || {};
      if (!orderCode || !phone || !paymentMethod) {
        return res.status(400).json({ error: 'Order ID, phone, and payment method are required.' });
      }

      const sb = getServiceSupabase();
      const { data: order } = await sb
        .from('orders')
        .select('id, total_amount, customers(phone)')
        .eq('order_code', String(orderCode).trim().toUpperCase())
        .single();

      if (!order) return res.status(404).json({ error: 'Order not found.' });
      const custPhone = (order.customers as unknown as { phone: string }).phone;
      if (normalizePhone(custPhone) !== normalizePhone(String(phone))) {
        return res.status(403).json({ error: 'Verification failed.' });
      }

      await sb.from('payments').insert({
        order_id: order.id,
        payment_method: paymentMethod,
        sender_number: senderNumber || null,
        transaction_id: transactionId || null,
        amount: order.total_amount,
        proof_path: proofPath || null,
        status: 'Pending Verification',
      });

      await sb.from('orders').update({ payment_status: 'Pending Verification' }).eq('id', order.id);
      return res.json({ ok: true, payment_status: 'Pending Verification' });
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
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Baby Memory server listening on http://localhost:${PORT}`);
  });
}

startServer();
