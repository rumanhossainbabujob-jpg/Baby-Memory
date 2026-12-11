import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Scissors,
  Truck,
  CreditCard,
  Factory,
  FileText,
  Settings,
  LogOut,
  Search,
  Printer,
  Plus,
  Trash2,
  Upload,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Mail,
  Zap,
  Copy,
  Users,
} from 'lucide-react';
import type {
  AdminUserRecord,
  Category,
  EmailSettings,
  HealthStatus,
  HomepageSlide,
  OrderStatus,
  PageRoute,
  PaymentMethod,
  Product,
  ReviewItem,
  SiteSettings,
} from '../types';
import { formatMoney, getCodAdvancePercent } from '../data/editorialDefaults';
import { getBrowserSupabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';

type AdminTab =
  | 'dashboard'
  | 'quick-order'
  | 'products'
  | 'orders'
  | 'users'
  | 'fabric'
  | 'courier'
  | 'payments'
  | 'production'
  | 'content'
  | 'settings';

interface AdminOrderRecord {
  id: string;
  order_code: string;
  status: OrderStatus;
  payment_status: string;
  subtotal: number;
  customization_fee: number;
  delivery_charge: number;
  discount_amount: number;
  total_amount: number;
  currency: string;
  customer_notes?: string | null;
  created_at: string;
  customers: {
    full_name: string;
    phone: string;
    alt_phone?: string | null;
    email?: string | null;
    full_address: string;
    district: string;
    area: string;
    postal_code?: string | null;
  };
  order_items: Array<{
    id: string;
    product_title: string;
    size_label: string;
    dimensions: string;
    quantity: number;
    unit_price: number;
    customization_fee: number;
    line_total: number;
  }>;
  custom_designs: Array<{
    id: string;
    baby_name?: string | null;
    baby_dob?: string | null;
    preferred_color?: string | null;
    design_preference?: string | null;
    special_message?: string | null;
    clothes_count: number;
    clothes_types?: string | null;
    additional_instructions?: string | null;
    signed_reference_url?: string | null;
  }>;
  fabric_submissions: Array<{
    id: string;
    customer_declared_qty: number;
    clothes_description?: string | null;
    courier_company?: string | null;
    tracking_number?: string | null;
    dispatched_at?: string | null;
    received_at?: string | null;
    status: string;
    customer_notes?: string | null;
  }>;
  fabric_inspections: Array<{
    id: string;
    decision: string;
    usable_garments_count?: number | null;
    fabric_notes?: string | null;
    inspected_at?: string | null;
  }>;
  courier_records: Array<{
    id: string;
    direction: 'customer_to_studio' | 'studio_to_customer';
    courier_company: string;
    tracking_number: string;
    dispatch_date?: string | null;
    delivery_status: string;
    notes?: string | null;
  }>;
  payments: Array<{
    id: string;
    payment_method: string;
    sender_number?: string | null;
    transaction_id?: string | null;
    amount: number;
    status: string;
    admin_notes?: string | null;
    signed_proof_url?: string | null;
    created_at: string;
  }>;
  production: Array<{
    id: string;
    assigned_artisan?: string | null;
    stage: string;
    quality_check_passed: boolean;
    quality_notes?: string | null;
    production_notes?: string | null;
    completed_at?: string | null;
  }>;
}

interface OverviewPayload {
  stats: {
    totalOrders: number;
    totalRevenue: number;
    pendingOrders: number;
    clothesAwaiting: number;
    clothesReceived: number;
    activeProduction: number;
    deliveredOrders: number;
  };
  monthlyRevenue: Array<{ month: string; amount: number }>;
  recentOrders: Array<{
    id: string;
    order_code: string;
    status: string;
    payment_status: string;
    total_amount: number;
    currency: string;
    created_at: string;
    customers?: { full_name: string };
  }>;
}

const ALL_STATUSES: OrderStatus[] = [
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
  'Cancelled',
];

export function AdminPage({
  health,
  initialTab = 'dashboard',
  onNavigate,
  onRefreshStorefront,
  onAdminAuthChange,
}: {
  health: HealthStatus;
  initialTab?: AdminTab;
  onNavigate: (route: PageRoute) => void;
  onRefreshStorefront: () => Promise<void>;
  onAdminAuthChange?: (isAdmin: boolean) => void;
}) {
  const { t } = useLanguage();
  const [token, setToken] = useState<string>('');
  const [adminProfile, setAdminProfile] = useState<{ email: string; full_name: string } | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [slides, setSlides] = useState<HomepageSlide[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [emailSettings, setEmailSettings] = useState<EmailSettings>({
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
  });
  const [emailNeedsMigration, setEmailNeedsMigration] = useState(false);
  const [emailSaving, setEmailSaving] = useState(false);
  const [testEmailAddr, setTestEmailAddr] = useState('');
  const [testEmailSending, setTestEmailSending] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState('');

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRecord | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<string>('ALL');
  const [toast, setToast] = useState('');

  // Printable invoice modal state
  const [printOrder, setPrintOrder] = useState<AdminOrderRecord | null>(null);

  // New Product Modal
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [newProdTitle, setNewProdTitle] = useState('');
  const [newProdSub, setNewProdSub] = useState('');
  const [newProdDesc, setNewProdDesc] = useState('');
  const [newProdCat, setNewProdCat] = useState('');
  const [newProdEmbFee, setNewProdEmbFee] = useState(0);
  const [newProdImageUrl, setNewProdImageUrl] = useState('');
  const [newProdSizes, setNewProdSizes] = useState([
    { size_code: 'S', label: 'Small', dimensions: '36 x 42 in', min_clothes_qty: 8, max_clothes_qty: 12, price: 3200, production_days_min: 14, production_days_max: 18, is_available: true },
    { size_code: 'M', label: 'Medium', dimensions: '45 x 55 in', min_clothes_qty: 14, max_clothes_qty: 18, price: 4500, production_days_min: 16, production_days_max: 21, is_available: true },
    { size_code: 'L', label: 'Large', dimensions: '54 x 66 in', min_clothes_qty: 20, max_clothes_qty: 26, price: 6200, production_days_min: 20, production_days_max: 25, is_available: true },
    { size_code: 'XL', label: 'Extra Large', dimensions: '64 x 78 in', min_clothes_qty: 28, max_clothes_qty: 36, price: 8400, production_days_min: 24, production_days_max: 30, is_available: true },
  ]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3000);
  };

  const adminFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const res = await fetch(url, {
        ...options,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin request failed.');
      return data;
    },
    [token]
  );

  const loadAllAdminData = useCallback(async () => {
    if (!token) return;
    try {
      const [ov, ord, cat, emailRes, usersRes] = await Promise.all([
        adminFetch('/api/admin/overview'),
        adminFetch('/api/admin/orders'),
        adminFetch('/api/admin/catalog'),
        adminFetch('/api/admin/email-settings'),
        adminFetch('/api/admin/users').catch(() => ({ users: [] })),
      ]);
      setOverview(ov);
      setOrders(ord.orders || []);
      setUsers(usersRes.users || []);
      setProducts(cat.products || []);
      setCategories(cat.categories || []);
      setSlides(cat.slides || []);
      setReviews(cat.reviews || []);
      setSiteSettings(cat.settings || null);
      if (emailRes?.settings) {
        setEmailSettings(emailRes.settings);
        setEmailNeedsMigration(Boolean(emailRes.needsMigration));
      }
      if (ord.orders?.length && !selectedOrder) {
        setSelectedOrder(ord.orders[0]);
      }
    } catch (err) {
      notify((err as Error).message);
    }
  }, [adminFetch, selectedOrder, token]);

  useEffect(() => {
    const sb = getBrowserSupabase();
    if (!sb) {
      setAuthChecking(false);
      onAdminAuthChange?.(false);
      return;
    }

    sb.auth.getSession().then(async ({ data }) => {
      const accessToken = data.session?.access_token || '';
      if (accessToken) {
        try {
          const res = await fetch('/api/admin/me', {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (res.ok) {
            const me = await res.json();
            setToken(accessToken);
            setAdminProfile(me.admin);
            onAdminAuthChange?.(true);
          } else {
            onAdminAuthChange?.(false);
          }
        } catch {
          onAdminAuthChange?.(false);
        }
      } else {
        onAdminAuthChange?.(false);
      }
      setAuthChecking(false);
    });
  }, [onAdminAuthChange]);

  useEffect(() => {
    if (token && adminProfile) {
      loadAllAdminData();
    }
  }, [token, adminProfile, loadAllAdminData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const sb = getBrowserSupabase();
    if (!sb) {
      setLoginError('Supabase credentials are missing.');
      return;
    }
    setLoggingIn(true);
    try {
      const { data, error } = await sb.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error || !data.session) {
        throw new Error(error?.message || 'Sign-in failed.');
      }
      const res = await fetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
      const me = await res.json();
      if (!res.ok) {
        await sb.auth.signOut();
        onAdminAuthChange?.(false);
        throw new Error(me.error || 'Account is not registered in public.admins.');
      }
      setToken(data.session.access_token);
      setAdminProfile(me.admin);
      onAdminAuthChange?.(true);
    } catch (err) {
      setLoginError((err as Error).message);
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    const sb = getBrowserSupabase();
    if (sb) await sb.auth.signOut();
    setToken('');
    setAdminProfile(null);
    onAdminAuthChange?.(false);
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchFilter = orderFilter === 'ALL' || o.status === orderFilter;
      const q = orderSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        o.order_code.toLowerCase().includes(q) ||
        o.customers?.full_name?.toLowerCase().includes(q) ||
        o.customers?.phone?.toLowerCase().includes(q);
      return matchFilter && matchSearch;
    });
  }, [orders, orderFilter, orderSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.full_name?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.phone?.toLowerCase().includes(q) ||
        u.district?.toLowerCase().includes(q) ||
        u.area?.toLowerCase().includes(q) ||
        u.full_address?.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  if (!health.configured) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20">
        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-8 space-y-5">
          <div className="flex items-center gap-3 text-[#C97891]">
            <AlertCircle className="w-6 h-6" />
            <h1 className="font-display text-3xl font-semibold text-[#3C3035]">
              {t.admin.setupTitle}
            </h1>
          </div>
          <p className="text-sm text-[#5E4F56] leading-relaxed">
            {t.admin.setupDesc}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="px-6 py-3 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer"
          >
            {t.admin.openSetup}
          </button>
        </div>
      </div>
    );
  }

  if (authChecking) {
    return (
      <div className="max-w-md mx-auto px-6 py-24 text-center text-sm text-[#5E4F56]">
        {t.admin.verifying}
      </div>
    );
  }

  if (!adminProfile) {
    return (
      <div className="max-w-md mx-auto px-6 py-20">
        <form
          onSubmit={handleLogin}
          className="bg-white border border-[#F0DDE3] rounded-2xl p-8 space-y-5 shadow-sm"
        >
          <div>
            <p className="text-xs font-semibold text-[#C97891] mb-1">{t.admin.authOnly}</p>
            <h1 className="font-display text-3xl font-semibold text-[#3C3035]">{t.admin.signInHeading}</h1>
            <p className="text-xs text-[#5E4F56] mt-1">
              {t.admin.signInSub}
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.admin.emailLabel}</label>
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.admin.passLabel}</label>
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
            />
          </div>
          {loginError && (
            <div className="p-3 rounded-xl bg-[#F7DDE5] text-xs text-[#3C3035]">{loginError}</div>
          )}
          <button
            type="submit"
            disabled={loggingIn}
            className="w-full py-3 rounded-full bg-[#3C3035] hover:bg-[#C97891] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {loggingIn ? t.admin.signingIn : t.admin.signInBtn}
          </button>
        </form>
      </div>
    );
  }

  // Printable Invoice View Overlay
  if (printOrder) {
    return (
      <div className="max-w-3xl mx-auto p-8 bg-white my-8 border border-[#F0DDE3] rounded-2xl space-y-6">
        <div className="flex justify-between items-start border-b border-[#F0DDE3] pb-5">
          <div>
            <h1 className="font-display text-3xl font-semibold text-[#3C3035]">Baby Memory Atelier</h1>
            <p className="text-xs text-[#5E4F56]">Every Stitch Holds a Memory · Studio Invoice</p>
          </div>
          <div className="text-right text-xs">
            <p className="font-mono font-semibold text-base text-[#3C3035]">{printOrder.order_code}</p>
            <p className="text-[#5E4F56]">{new Date(printOrder.created_at).toLocaleDateString()}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-6 text-xs">
          <div>
            <p className="font-semibold text-[#3C3035] mb-1">Customer</p>
            <p>{printOrder.customers.full_name}</p>
            <p>{printOrder.customers.phone}</p>
            <p>{printOrder.customers.full_address}, {printOrder.customers.area}, {printOrder.customers.district}</p>
          </div>
          <div>
            <p className="font-semibold text-[#3C3035] mb-1">Order Status</p>
            <p>Workflow: {printOrder.status}</p>
            <p>Payment: {printOrder.payment_status}</p>
          </div>
        </div>
        <table className="w-full text-xs border-t border-b border-[#F0DDE3]">
          <thead>
            <tr className="text-left text-[#5E4F56]">
              <th className="py-2">Item</th>
              <th className="py-2">Size</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {printOrder.order_items.map((item) => (
              <tr key={item.id} className="border-t border-[#F0DDE3]">
                <td className="py-2.5 font-medium">{item.product_title}</td>
                <td className="py-2.5">{item.size_label} ({item.dimensions})</td>
                <td className="py-2.5 text-right tabular-nums">{item.quantity}</td>
                <td className="py-2.5 text-right tabular-nums">
                  {formatMoney(item.line_total, printOrder.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="text-right text-sm space-y-1">
          <p>Delivery: <span className="tabular-nums">{formatMoney(printOrder.delivery_charge, printOrder.currency)}</span></p>
          <p className="font-semibold text-base">
            Total: <span className="tabular-nums">{formatMoney(printOrder.total_amount, printOrder.currency)}</span>
          </p>
        </div>
        <div className="no-print flex gap-3 pt-4">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-5 py-2.5 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer"
          >
            Print Invoice
          </button>
          <button
            type="button"
            onClick={() => setPrintOrder(null)}
            className="px-5 py-2.5 rounded-full bg-[#F7DDE5] text-[#3C3035] text-xs font-semibold cursor-pointer"
          >
            Close Preview
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: t.admin.tabs.dashboard, icon: LayoutDashboard },
    { id: 'quick-order', label: t.admin.tabs.quickOrder, icon: Zap },
    { id: 'orders', label: t.admin.tabs.orders, icon: ShoppingBag },
    { id: 'users', label: t.admin.tabs.users, icon: Users },
    { id: 'fabric', label: t.admin.tabs.fabric, icon: Scissors },
    { id: 'courier', label: t.admin.tabs.courier, icon: Truck },
    { id: 'payments', label: t.admin.tabs.payments, icon: CreditCard },
    { id: 'production', label: t.admin.tabs.production, icon: Factory },
    { id: 'products', label: t.admin.tabs.products, icon: Package },
    { id: 'content', label: t.admin.tabs.content, icon: FileText },
    { id: 'settings', label: t.admin.tabs.settings, icon: Settings },
  ];

  const switchAdminTab = (nextTab: AdminTab) => {
    setTab(nextTab);
    onNavigate(nextTab === 'quick-order' ? 'admin-quick-order' : 'admin');
  };

  const currency = siteSettings?.currency || 'BDT';
  const maxRevenue = Math.max(1, ...(overview?.monthlyRevenue || []).map((m) => m.amount));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8">
      {toast && (
        <div className="fixed top-20 right-6 z-50 bg-[#3C3035] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#E8A6B7]" />
          <span>{toast}</span>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Admin Sidebar */}
        <aside className="w-full lg:w-64 bg-white border border-[#F0DDE3] rounded-2xl p-4 space-y-4 shrink-0">
          <div className="px-3 py-2 border-b border-[#F0DDE3]">
            <p className="text-xs font-semibold text-[#C97891]">{t.admin.studioAdmin}</p>
            <p className="text-sm font-semibold text-[#3C3035] truncate">{adminProfile.full_name}</p>
            <p className="text-[11px] text-[#5E4F56] truncate">{adminProfile.email}</p>
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchAdminTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F7DDE5] text-[#3C3035]'
                      : 'text-[#5E4F56] hover:bg-[#FFF8FA] hover:text-[#3C3035]'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#C97891]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#5E4F56] hover:text-[#C97891] border-t border-[#F0DDE3] pt-3 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.admin.signOut}</span>
          </button>
        </aside>

        {/* Admin Main Content */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          <div className="bg-white border border-[#F0DDE3] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#5E4F56]">
              <span className="font-semibold text-[#3C3035]">
                {navItems.find((n) => n.id === tab)?.label || t.admin.studioAdmin}
              </span>
              <span className="mx-2 text-[#C97891]">·</span>
              <span>/admin{tab === 'quick-order' ? '/quick-order' : ''}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {tab !== 'quick-order' ? (
                <button
                  type="button"
                  onClick={() => switchAdminTab('quick-order')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C97891] hover:bg-[#3C3035] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>+ {t.admin.tabs.quickOrder}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchAdminTab('orders')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F7DDE5] hover:bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{t.admin.tabs.orders}</span>
                </button>
              )}
            </div>
          </div>

          {tab === 'quick-order' && (
            <QuickOrderPanel
              products={products}
              settings={siteSettings}
              adminFetch={adminFetch}
              onOrderCreated={async (orderCode) => {
                notify(`Quick Order ${orderCode} created`);
                await loadAllAdminData();
              }}
              onPrintByCode={(orderCode) => {
                const found = orders.find((o) => o.order_code === orderCode);
                if (found) {
                  setPrintOrder(found);
                } else {
                  notify('Order saved — refresh or open Orders tab to print');
                }
              }}
            />
          )}

          {/* A. DASHBOARD */}
          {tab === 'dashboard' && overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Orders', value: overview.stats.totalOrders },
                  { label: 'Verified Revenue', value: formatMoney(overview.stats.totalRevenue, currency) },
                  { label: 'Pending Orders', value: overview.stats.pendingOrders },
                  { label: 'Clothes Awaiting', value: overview.stats.clothesAwaiting },
                  { label: 'Clothes Received', value: overview.stats.clothesReceived },
                  { label: 'Active Production', value: overview.stats.activeProduction },
                  { label: 'Delivered Orders', value: overview.stats.deliveredOrders },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white border border-[#F0DDE3] rounded-2xl p-5">
                    <p className="text-xs text-[#5E4F56]">{kpi.label}</p>
                    <p className="text-2xl font-semibold text-[#3C3035] tabular-nums mt-1">{kpi.value}</p>
                  </div>
                ))}
              </div>

              {/* Monthly Revenue Chart */}
              <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#3C3035]">Monthly Verified Revenue</h2>
                <div className="grid grid-cols-6 gap-4 items-end h-44 pt-4">
                  {overview.monthlyRevenue.map((m) => {
                    const pct = Math.max(6, Math.round((m.amount / maxRevenue) * 100));
                    return (
                      <div key={m.month} className="flex flex-col items-center gap-2 h-full justify-end">
                        <span className="text-[11px] font-mono tabular-nums text-[#5E4F56]">
                          {m.amount > 0 ? m.amount : '0'}
                        </span>
                        <div className="w-full max-w-[44px] bg-[#F7DDE5] rounded-t-xl relative overflow-hidden" style={{ height: `${pct}%` }}>
                          <div className="absolute inset-0 bg-[#E8A6B7]" />
                        </div>
                        <span className="text-xs text-[#3C3035] font-medium">{m.month}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Orders */}
              <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#3C3035]">Recent Orders</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-[#5E4F56] border-b border-[#F0DDE3]">
                        <th className="py-2">Order ID</th>
                        <th className="py-2">Customer</th>
                        <th className="py-2">Status</th>
                        <th className="py-2">Payment</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.recentOrders.map((o) => (
                        <tr key={o.id} className="border-b border-[#F0DDE3]/60 last:border-0">
                          <td className="py-3 font-mono font-semibold text-[#3C3035]">{o.order_code}</td>
                          <td className="py-3">{o.customers?.full_name || 'Guest'}</td>
                          <td className="py-3">{o.status}</td>
                          <td className="py-3">{o.payment_status}</td>
                          <td className="py-3 text-right tabular-nums">{formatMoney(o.total_amount, o.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* C. ORDER MANAGEMENT */}
          {tab === 'orders' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#F0DDE3] rounded-2xl p-5 flex flex-col sm:flex-row gap-3 justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#5E4F56] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search Order ID, name, or phone..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-[#FFF8FA] border border-[#F0DDE3] rounded-full"
                  />
                </div>
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  className="px-3.5 py-2 text-xs bg-[#FFF8FA] border border-[#F0DDE3] rounded-full"
                >
                  <option value="ALL">All Statuses</option>
                  {ALL_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-white border border-[#F0DDE3] rounded-2xl divide-y divide-[#F0DDE3] max-h-[650px] overflow-y-auto">
                  {filteredOrders.length === 0 ? (
                    <p className="p-6 text-xs text-[#5E4F56]">No matching orders found.</p>
                  ) : (
                    filteredOrders.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setSelectedOrder(o)}
                        className={`w-full text-left p-4 hover:bg-[#FFF8FA] transition-colors cursor-pointer ${
                          selectedOrder?.id === o.id ? 'bg-[#F7DDE5]/50' : ''
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-mono text-xs font-semibold text-[#3C3035]">{o.order_code}</span>
                          <span className="text-xs font-semibold text-[#C97891] tabular-nums">
                            {formatMoney(o.total_amount, o.currency)}
                          </span>
                        </div>
                        <p className="text-xs text-[#3C3035] mt-1">{o.customers?.full_name}</p>
                        <p className="text-[11px] text-[#5E4F56] mt-0.5">
                          {o.status} · Payment: {o.payment_status}
                        </p>
                      </button>
                    ))
                  )}
                </div>

                {selectedOrder && (
                  <div className="lg:col-span-7 bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-5">
                    <div className="flex items-start justify-between gap-4 border-b border-[#F0DDE3] pb-4">
                      <div>
                        <p className="font-mono text-lg font-semibold text-[#3C3035]">{selectedOrder.order_code}</p>
                        <p className="text-xs text-[#5E4F56]">
                          {selectedOrder.customers.full_name} · {selectedOrder.customers.phone}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPrintOrder(selectedOrder)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F7DDE5] text-xs font-semibold text-[#3C3035] cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print Invoice</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="bg-[#FFF8FA] rounded-xl p-4 space-y-1">
                        <p className="font-semibold text-[#3C3035]">Shipping Address</p>
                        <p className="text-[#5E4F56]">{selectedOrder.customers.full_address}</p>
                        <p className="text-[#5E4F56]">
                          {selectedOrder.customers.area}, {selectedOrder.customers.district} {selectedOrder.customers.postal_code}
                        </p>
                      </div>
                      <div className="bg-[#FFF8FA] rounded-xl p-4 space-y-1">
                        <p className="font-semibold text-[#3C3035]">Items</p>
                        {selectedOrder.order_items.map((it) => (
                          <p key={it.id} className="text-[#5E4F56]">
                            {it.product_title} · {it.size_label} × {it.quantity}
                          </p>
                        ))}
                      </div>
                    </div>

                    {selectedOrder.custom_designs?.[0] && (
                      <div className="bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl p-4 text-xs space-y-1.5">
                        <p className="font-semibold text-[#3C3035]">Custom Blanket Specifications</p>
                        <p>Baby Name: {selectedOrder.custom_designs[0].baby_name || '—'} · DOB: {selectedOrder.custom_designs[0].baby_dob || '—'}</p>
                        <p>Color: {selectedOrder.custom_designs[0].preferred_color || '—'} · Style: {selectedOrder.custom_designs[0].design_preference || '—'}</p>
                        <p>Declared Clothes: {selectedOrder.custom_designs[0].clothes_count} ({selectedOrder.custom_designs[0].clothes_types || '—'})</p>
                        {selectedOrder.custom_designs[0].signed_reference_url && (
                          <a
                            href={selectedOrder.custom_designs[0].signed_reference_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#C97891] font-semibold underline pt-1"
                          >
                            View Private Reference Photo <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}

                    {/* Status Update Controls */}
                    <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#F0DDE3]">
                      <select
                        value={selectedOrder.status}
                        onChange={async (e) => {
                          try {
                            await adminFetch(`/api/admin/orders/${selectedOrder.id}/status`, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ status: e.target.value }),
                            });
                            notify('Order status updated');
                            await loadAllAdminData();
                          } catch (err) {
                            notify((err as Error).message);
                          }
                        }}
                        className="px-3.5 py-2 text-xs bg-[#FFF8FA] border border-[#F0DDE3] rounded-full"
                      >
                        {ALL_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={async () => {
                          await adminFetch(`/api/admin/orders/${selectedOrder.id}/status`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: 'Cancelled', note: 'Cancelled by studio admin' }),
                          });
                          notify('Order cancelled');
                          await loadAllAdminData();
                        }}
                        className="px-4 py-2 rounded-full border border-[#C97891] text-xs font-semibold text-[#C97891] cursor-pointer"
                      >
                        Cancel Order
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* C2. REGISTERED USERS DIRECTORY */}
          {tab === 'users' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-[#F0DDE3] rounded-2xl p-5">
                  <p className="text-xs text-[#5E4F56]">Total Registered Users</p>
                  <p className="text-2xl font-semibold text-[#3C3035] tabular-nums mt-1">{users.length}</p>
                </div>
                <div className="bg-white border border-[#F0DDE3] rounded-2xl p-5">
                  <p className="text-xs text-[#5E4F56]">Customers With Orders</p>
                  <p className="text-2xl font-semibold text-[#C97891] tabular-nums mt-1">
                    {users.filter((u) => u.order_count > 0).length}
                  </p>
                </div>
                <div className="bg-white border border-[#F0DDE3] rounded-2xl p-5">
                  <p className="text-xs text-[#5E4F56]">Admin Accounts</p>
                  <p className="text-2xl font-semibold text-[#3C3035] tabular-nums mt-1">
                    {users.filter((u) => u.is_admin).length}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#F0DDE3] rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-[#5E4F56] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search registered users by name, email, phone, or district..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-[#FFF8FA] border border-[#F0DDE3] rounded-full"
                  />
                </div>
                <span className="text-xs text-[#5E4F56] shrink-0">
                  Showing {filteredUsers.length} of {users.length} users
                </span>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="bg-white border border-[#F0DDE3] rounded-2xl p-10 text-center text-xs text-[#5E4F56]">
                  No registered users matched your search.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredUsers.map((u) => (
                    <div
                      key={u.id}
                      className="bg-white border border-[#F0DDE3] rounded-2xl p-5 space-y-3 text-xs"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#F0DDE3] pb-3">
                        <div className="flex items-center gap-3">
                          <span className="w-10 h-10 rounded-full bg-[#3C3035] text-white font-semibold text-sm flex items-center justify-center shrink-0">
                            {(u.full_name?.[0] || u.email?.[0] || 'U').toUpperCase()}
                          </span>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-[#3C3035]">
                                {u.full_name || 'Member'}
                              </span>
                              {u.is_admin && (
                                <span className="px-2.5 py-0.5 rounded-full bg-[#F7DDE5] text-[#C97891] text-[10px] font-bold">
                                  Studio Admin
                                </span>
                              )}
                            </div>
                            <p className="text-[#5E4F56] font-mono">{u.email || '—'}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-left md:text-right">
                          <div>
                            <p className="text-[11px] text-[#5E4F56]">Orders</p>
                            <p className="font-semibold text-[#3C3035] tabular-nums">{u.order_count}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-[#5E4F56]">Total Spent</p>
                            <p className="font-semibold text-[#C97891] tabular-nums">
                              {u.total_spent > 0 ? formatMoney(u.total_spent, u.currency) : '0'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[#5E4F56]">
                        <div>
                          <p className="font-semibold text-[#3C3035]">Contact Phone</p>
                          <p className="font-mono mt-0.5">{u.phone || 'Not provided'}</p>
                          {u.alt_phone && <p className="font-mono text-[11px]">Alt: {u.alt_phone}</p>}
                        </div>
                        <div>
                          <p className="font-semibold text-[#3C3035]">Delivery Address</p>
                          <p className="mt-0.5">
                            {[u.full_address, u.area, u.district, u.postal_code].filter(Boolean).join(', ') ||
                              'Not set yet'}
                          </p>
                        </div>
                        <div>
                          <p className="font-semibold text-[#3C3035]">Account Activity</p>
                          <p className="mt-0.5">Joined: {new Date(u.created_at).toLocaleDateString()}</p>
                          <p className="text-[11px]">
                            Last Login:{' '}
                            {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString() : 'Never'}
                          </p>
                        </div>
                      </div>

                      {u.recent_orders.length > 0 && (
                        <div className="pt-2 border-t border-[#F0DDE3] flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#3C3035]">Recent Orders:</span>
                          {u.recent_orders.map((ro) => (
                            <span
                              key={ro.order_code}
                              className="px-2.5 py-1 rounded-lg bg-[#FFF8FA] border border-[#F0DDE3] text-[11px] font-mono text-[#3C3035]"
                            >
                              {ro.order_code} · {ro.status} · {ro.payment_status}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* D. FABRIC MANAGEMENT */}
          {tab === 'fabric' && (
            <div className="space-y-4">
              <h2 className="font-display text-3xl font-semibold text-[#3C3035]">Fabric Intake &amp; Inspection</h2>
              {orders.map((o) => {
                const sub = o.fabric_submissions?.[0];
                const insp = o.fabric_inspections?.[0];
                if (!sub) return null;
                return (
                  <FabricInspectionRow
                    key={o.id}
                    order={o}
                    submission={sub}
                    inspection={insp}
                    onSave={async (payload) => {
                      await adminFetch(`/api/admin/orders/${o.id}/fabric`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                      });
                      notify(`Fabric inspection saved for ${o.order_code}`);
                      await loadAllAdminData();
                    }}
                  />
                );
              })}
            </div>
          )}

          {/* E. COURIER MANAGEMENT */}
          {tab === 'courier' && (
            <div className="space-y-4">
              <h2 className="font-display text-3xl font-semibold text-[#3C3035]">Inbound &amp; Outbound Courier Tracking</h2>
              {orders.map((o) => (
                <CourierRow
                  key={o.id}
                  order={o}
                  onAddCourier={async (payload) => {
                    await adminFetch(`/api/admin/orders/${o.id}/courier`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(payload),
                    });
                    notify(`Courier record added to ${o.order_code}`);
                    await loadAllAdminData();
                  }}
                />
              ))}
            </div>
          )}

          {/* F. PAYMENT MANAGEMENT */}
          {tab === 'payments' && (
            <div className="space-y-4">
              <h2 className="font-display text-3xl font-semibold text-[#3C3035]">Manual Payment Verification</h2>
              {orders.map((o) => (
                <PaymentRow
                  key={o.id}
                  order={o}
                  onVerify={async (payload) => {
                    await adminFetch(`/api/admin/orders/${o.id}/payment`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(payload),
                    });
                    notify(`Payment updated for ${o.order_code}`);
                    await loadAllAdminData();
                  }}
                />
              ))}
            </div>
          )}

          {/* G. PRODUCTION MANAGEMENT */}
          {tab === 'production' && (
            <div className="space-y-4">
              <h2 className="font-display text-3xl font-semibold text-[#3C3035]">Atelier Production Queue</h2>
              {orders
                .filter((o) => o.status !== 'Cancelled')
                .map((o) => (
                  <ProductionRow
                    key={o.id}
                    order={o}
                    onUpdate={async (payload) => {
                      await adminFetch(`/api/admin/orders/${o.id}/production`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload),
                      });
                      notify(`Production stage updated for ${o.order_code}`);
                      await loadAllAdminData();
                    }}
                  />
                ))}
            </div>
          )}

          {/* B. PRODUCT MANAGEMENT */}
          {tab === 'products' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-3xl font-semibold text-[#3C3035]">Products, Sizes &amp; Pricing</h2>
                <button
                  type="button"
                  onClick={() => setShowNewProduct((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Product</span>
                </button>
              </div>

              {showNewProduct && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await adminFetch('/api/admin/products', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        title: newProdTitle,
                        subtitle: newProdSub,
                        description: newProdDesc,
                        categoryId: newProdCat || categories[0]?.id || null,
                        baseEmbroideryFee: newProdEmbFee,
                        isFeatured: true,
                        isAvailable: true,
                        sizes: newProdSizes,
                        imageUrls: newProdImageUrl ? [newProdImageUrl] : [],
                      }),
                    });
                    notify('New product created');
                    setShowNewProduct(false);
                    setNewProdTitle('');
                    setNewProdDesc('');
                    await loadAllAdminData();
                    await onRefreshStorefront();
                  }}
                  className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4"
                >
                  <h3 className="font-display text-2xl font-semibold text-[#3C3035]">New Memory Blanket</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      required
                      value={newProdTitle}
                      onChange={(e) => setNewProdTitle(e.target.value)}
                      placeholder="Product title"
                      className="px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                    />
                    <input
                      type="text"
                      value={newProdSub}
                      onChange={(e) => setNewProdSub(e.target.value)}
                      placeholder="Short subtitle"
                      className="px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                    />
                    <select
                      value={newProdCat}
                      onChange={(e) => setNewProdCat(e.target.value)}
                      className="px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={newProdEmbFee}
                      onChange={(e) => setNewProdEmbFee(Number(e.target.value))}
                      placeholder="Embroidery fee"
                      className="px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                    />
                  </div>
                  <textarea
                    rows={3}
                    required
                    value={newProdDesc}
                    onChange={(e) => setNewProdDesc(e.target.value)}
                    placeholder="Product description"
                    className="w-full px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      value={newProdImageUrl}
                      onChange={(e) => setNewProdImageUrl(e.target.value)}
                      placeholder="Image URL or upload to bucket ->"
                      className="flex-1 px-3.5 py-2 text-xs bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                    />
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F7DDE5] text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const fd = new FormData();
                          fd.append('file', file);
                          fd.append('bucket', 'products');
                          const data = await adminFetch('/api/admin/uploads/public', { method: 'POST', body: fd });
                          setNewProdImageUrl(data.publicUrl);
                          notify('Uploaded image to Supabase products bucket');
                        }}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {newProdSizes.map((sz, idx) => (
                      <div key={sz.size_code} className="p-3 bg-[#FFF8FA] rounded-xl border border-[#F0DDE3] flex items-center gap-2 text-xs">
                        <span className="font-semibold w-20">{sz.label}</span>
                        <input
                          type="number"
                          value={sz.price}
                          onChange={(e) => {
                            const copy = [...newProdSizes];
                            copy[idx] = { ...copy[idx], price: Number(e.target.value) };
                            setNewProdSizes(copy);
                          }}
                          className="w-24 px-2 py-1 bg-white border border-[#F0DDE3] rounded-lg tabular-nums"
                          placeholder="Price"
                        />
                        <input
                          type="number"
                          value={sz.min_clothes_qty}
                          onChange={(e) => {
                            const copy = [...newProdSizes];
                            copy[idx] = { ...copy[idx], min_clothes_qty: Number(e.target.value) };
                            setNewProdSizes(copy);
                          }}
                          className="w-16 px-2 py-1 bg-white border border-[#F0DDE3] rounded-lg tabular-nums"
                          placeholder="Min qty"
                        />
                      </div>
                    ))}
                  </div>
                  <button type="submit" className="px-6 py-2.5 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer">
                    Save Product
                  </button>
                </form>
              )}

              <div className="space-y-4">
                {products.map((prod) => (
                  <ProductEditorCard
                    key={prod.id}
                    product={prod}
                    currency={currency}
                    onSave={async (updated) => {
                      await adminFetch(`/api/admin/products/${prod.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(updated),
                      });
                      notify('Product updated');
                      await loadAllAdminData();
                      await onRefreshStorefront();
                    }}
                    onDelete={async () => {
                      await adminFetch(`/api/admin/products/${prod.id}`, { method: 'DELETE' });
                      notify('Product deleted');
                      await loadAllAdminData();
                      await onRefreshStorefront();
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* H. WEBSITE CONTENT MANAGEMENT */}
          {tab === 'content' && siteSettings && (
            <div className="space-y-6">
              <h2 className="font-display text-3xl font-semibold text-[#3C3035]">Website Content Management</h2>

              {/* Slides */}
              <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
                <h3 className="font-display text-2xl font-semibold text-[#3C3035]">Homepage Hero Slides</h3>
                {slides.map((s, idx) => (
                  <div key={s.id} className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#FFF8FA] rounded-xl border border-[#F0DDE3] text-xs">
                    <input
                      type="text"
                      value={s.title}
                      onChange={(e) => {
                        const copy = [...slides];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setSlides(copy);
                      }}
                      className="px-3 py-2 bg-white border border-[#F0DDE3] rounded-lg"
                    />
                    <input
                      type="text"
                      value={s.description}
                      onChange={(e) => {
                        const copy = [...slides];
                        copy[idx] = { ...copy[idx], description: e.target.value };
                        setSlides(copy);
                      }}
                      className="px-3 py-2 bg-white border border-[#F0DDE3] rounded-lg"
                    />
                    <input
                      type="text"
                      value={s.cta_label}
                      onChange={(e) => {
                        const copy = [...slides];
                        copy[idx] = { ...copy[idx], cta_label: e.target.value };
                        setSlides(copy);
                      }}
                      className="px-3 py-2 bg-white border border-[#F0DDE3] rounded-lg"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch('/api/admin/slides', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ slides }),
                    });
                    notify('Homepage slides saved');
                    await onRefreshStorefront();
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Slides
                </button>
              </div>

              {/* About Story & FAQ */}
              <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
                <h3 className="font-display text-2xl font-semibold text-[#3C3035]">About Page Story</h3>
                <textarea
                  rows={4}
                  value={siteSettings.about_story}
                  onChange={(e) => setSiteSettings({ ...siteSettings, about_story: e.target.value })}
                  className="w-full px-4 py-3 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch('/api/admin/settings', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(siteSettings),
                    });
                    notify('Content updated');
                    await onRefreshStorefront();
                  }}
                  className="px-5 py-2.5 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Editorial Content
                </button>
              </div>

              {/* Testimonials */}
              <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
                <h3 className="font-display text-2xl font-semibold text-[#3C3035]">Published Testimonials</h3>
                <div className="space-y-2">
                  {reviews.map((r) => (
                    <div key={r.id} className="flex items-center justify-between p-3 bg-[#FFF8FA] rounded-xl text-xs">
                      <div>
                        <p className="font-semibold text-[#3C3035]">{r.customer_name} ({r.location})</p>
                        <p className="text-[#5E4F56]">{r.quote}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                          notify('Testimonial removed');
                          await loadAllAdminData();
                          await onRefreshStorefront();
                        }}
                        className="text-[#5E4F56] hover:text-[#C97891] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* I. SETTINGS */}
          {tab === 'settings' && siteSettings && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminFetch('/api/admin/settings', {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(siteSettings),
                });
                notify('Studio settings saved');
                await onRefreshStorefront();
              }}
              className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-6"
            >
              <h2 className="font-display text-3xl font-semibold text-[#3C3035]">Studio &amp; Storefront Settings</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Website Name</label>
                  <input
                    type="text"
                    value={siteSettings.brand_name}
                    onChange={(e) => setSiteSettings({ ...siteSettings, brand_name: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Currency Code</label>
                  <input
                    type="text"
                    value={siteSettings.currency}
                    onChange={(e) => setSiteSettings({ ...siteSettings, currency: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Support Email</label>
                  <input
                    type="email"
                    value={siteSettings.support_email}
                    onChange={(e) => setSiteSettings({ ...siteSettings, support_email: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Delivery Inside City</label>
                  <input
                    type="number"
                    value={siteSettings.delivery_charge_inside}
                    onChange={(e) => setSiteSettings({ ...siteSettings, delivery_charge_inside: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Delivery Outside City</label>
                  <input
                    type="number"
                    value={siteSettings.delivery_charge_outside}
                    onChange={(e) => setSiteSettings({ ...siteSettings, delivery_charge_outside: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">WhatsApp Number</label>
                  <input
                    type="text"
                    value={siteSettings.whatsapp_number}
                    onChange={(e) => setSiteSettings({ ...siteSettings, whatsapp_number: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Facebook URL</label>
                  <input
                    type="url"
                    value={siteSettings.facebook_url}
                    onChange={(e) => setSiteSettings({ ...siteSettings, facebook_url: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Messenger URL</label>
                  <input
                    type="url"
                    value={siteSettings.messenger_url}
                    onChange={(e) => setSiteSettings({ ...siteSettings, messenger_url: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Courier Desk Phone</label>
                  <input
                    type="text"
                    value={siteSettings.courier_phone}
                    onChange={(e) => setSiteSettings({ ...siteSettings, courier_phone: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Courier Recipient Name</label>
                  <input
                    type="text"
                    value={siteSettings.courier_recipient_name}
                    onChange={(e) => setSiteSettings({ ...siteSettings, courier_recipient_name: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Courier Receiving Address</label>
                  <input
                    type="text"
                    value={siteSettings.courier_address}
                    onChange={(e) => setSiteSettings({ ...siteSettings, courier_address: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#FDF2F7] border border-[#E2136E]/25">
                  <div>
                    <label className="block font-bold mb-1 text-[#E2136E]">
                      bKash Personal Number (Send Money)
                    </label>
                    <input
                      type="text"
                      value={siteSettings.payment_instructions?.bkash_number || ''}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          payment_instructions: {
                            ...siteSettings.payment_instructions,
                            bkash_number: e.target.value,
                          },
                        })
                      }
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3.5 py-2 bg-white border border-[#E2136E]/30 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-[#3C3035]">
                      bKash Payment Instructions
                    </label>
                    <input
                      type="text"
                      value={siteSettings.payment_instructions?.bKash || ''}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          payment_instructions: { ...siteSettings.payment_instructions, bKash: e.target.value },
                        })
                      }
                      className="w-full px-3.5 py-2 bg-white border border-[#F0DDE3] rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#FFF6F2] border border-[#ED1C24]/25">
                  <div>
                    <label className="block font-bold mb-1 text-[#D8232A]">
                      Nagad Personal Number (Send Money)
                    </label>
                    <input
                      type="text"
                      value={siteSettings.payment_instructions?.nagad_number || ''}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          payment_instructions: {
                            ...siteSettings.payment_instructions,
                            nagad_number: e.target.value,
                          },
                        })
                      }
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3.5 py-2 bg-white border border-[#ED1C24]/30 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-[#3C3035]">
                      Nagad Payment Instructions
                    </label>
                    <input
                      type="text"
                      value={siteSettings.payment_instructions?.Nagad || ''}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          payment_instructions: { ...siteSettings.payment_instructions, Nagad: e.target.value },
                        })
                      }
                      className="w-full px-3.5 py-2 bg-white border border-[#F0DDE3] rounded-xl"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Bank Transfer Instructions</label>
                  <input
                    type="text"
                    value={siteSettings.payment_instructions?.['Bank Transfer'] || ''}
                    onChange={(e) =>
                      setSiteSettings({
                        ...siteSettings,
                        payment_instructions: { ...siteSettings.payment_instructions, 'Bank Transfer': e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-[#FFF8FA] border border-[#E8A6B7]">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1 text-[#3C3035]">
                      Cash on Delivery (COD) Instructions
                    </label>
                    <input
                      type="text"
                      value={siteSettings.payment_instructions?.['Cash on Delivery'] || ''}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          payment_instructions: {
                            ...siteSettings.payment_instructions,
                            'Cash on Delivery': e.target.value,
                          },
                        })
                      }
                      className="w-full px-3.5 py-2 bg-white border border-[#F0DDE3] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-[#C97891]">
                      COD Advance Required (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={getCodAdvancePercent(siteSettings)}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          payment_instructions: {
                            ...siteSettings.payment_instructions,
                            cod_advance_percent: String(
                              Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)))
                            ),
                          },
                        })
                      }
                      className="w-full px-3.5 py-2 bg-white border border-[#E8A6B7] rounded-xl font-mono tabular-nums"
                    />
                    <p className="text-[11px] text-[#5E4F56] mt-1">
                      Customers pay this % via bKash/Nagad up front (0 = no advance).
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold mb-1">SEO Title</label>
                    <input
                      type="text"
                      value={siteSettings.seo_title}
                      onChange={(e) => setSiteSettings({ ...siteSettings, seo_title: e.target.value })}
                      className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">SEO Description</label>
                    <input
                      type="text"
                      value={siteSettings.seo_description}
                      onChange={(e) => setSiteSettings({ ...siteSettings, seo_description: e.target.value })}
                      className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="px-6 py-3 rounded-full bg-[#3C3035] hover:bg-[#C97891] text-white text-xs font-semibold cursor-pointer"
              >
                Save All Settings
              </button>
            </form>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setEmailSaving(true);
                try {
                  const res = await adminFetch('/api/admin/email-settings', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(emailSettings),
                  });
                  setEmailSettings((prev) => ({
                    ...prev,
                    smtp_pass: '',
                    has_smtp_pass: Boolean(res?.has_smtp_pass),
                  }));
                  notify('Email configuration saved');
                } catch (err) {
                  notify((err as Error).message);
                } finally {
                  setEmailSaving(false);
                }
              }}
              className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-6 mt-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl font-semibold text-[#3C3035] flex items-center gap-2.5">
                    <Mail className="w-6 h-6 text-[#C97891]" />
                    <span>Order Confirmation Email Configuration</span>
                  </h2>
                  <p className="text-xs text-[#5E4F56] mt-1">
                    Automatically send a Baby Memory confirmation email with Order ID, phone number, Track Order Now button, website link, and full order summary whenever a customer places an order.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FFF8FA] border border-[#F0DDE3] text-xs font-semibold text-[#3C3035] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailSettings.is_enabled}
                    onChange={(e) => setEmailSettings({ ...emailSettings, is_enabled: e.target.checked })}
                    className="accent-[#C97891]"
                  />
                  <span>Enable Auto Order Emails</span>
                </label>
              </div>

              {emailNeedsMigration && (
                <div className="rounded-xl bg-[#F7DDE5] border border-[#C97891]/40 p-4 text-xs text-[#3C3035]">
                  Please run <code className="font-mono font-semibold">supabase/migrations/005_email_settings.sql</code> in your Supabase SQL Editor before saving SMTP credentials.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-semibold mb-1">SMTP Host</label>
                  <input
                    type="text"
                    value={emailSettings.smtp_host}
                    onChange={(e) => setEmailSettings({ ...emailSettings, smtp_host: e.target.value })}
                    placeholder="smtp.gmail.com"
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SMTP Port</label>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={emailSettings.smtp_port}
                    onChange={(e) => setEmailSettings({ ...emailSettings, smtp_port: Number(e.target.value) })}
                    placeholder="587"
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono tabular-nums"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs text-[#3C3035] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={emailSettings.smtp_secure}
                      onChange={(e) => setEmailSettings({ ...emailSettings, smtp_secure: e.target.checked })}
                      className="accent-[#C97891]"
                    />
                    <span>Use SSL/TLS (checked for Port 465)</span>
                  </label>
                </div>

                <div>
                  <label className="block font-semibold mb-1">SMTP Username / Email</label>
                  <input
                    type="text"
                    value={emailSettings.smtp_user}
                    onChange={(e) => setEmailSettings({ ...emailSettings, smtp_user: e.target.value })}
                    placeholder="yourgmail@gmail.com"
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    SMTP Password / Gmail App Password
                    {emailSettings.has_smtp_pass && (
                      <span className="ml-2 text-[11px] font-normal text-[#C97891]">(Saved)</span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={emailSettings.smtp_pass}
                    onChange={(e) => setEmailSettings({ ...emailSettings, smtp_pass: e.target.value })}
                    placeholder={
                      emailSettings.has_smtp_pass
                        ? 'Leave blank to keep saved password'
                        : '16-character Gmail App Password'
                    }
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Sender Display Name</label>
                  <input
                    type="text"
                    value={emailSettings.from_name}
                    onChange={(e) => setEmailSettings({ ...emailSettings, from_name: e.target.value })}
                    placeholder="Baby Memory"
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">From Email</label>
                  <input
                    type="email"
                    value={emailSettings.from_email}
                    onChange={(e) => setEmailSettings({ ...emailSettings, from_email: e.target.value })}
                    placeholder="orders@babymemory.studio"
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Reply-To Email (Optional)</label>
                  <input
                    type="email"
                    value={emailSettings.reply_to_email}
                    onChange={(e) => setEmailSettings({ ...emailSettings, reply_to_email: e.target.value })}
                    placeholder="care@babymemory.studio"
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Website URL (for Track Order Now button)</label>
                  <input
                    type="url"
                    value={emailSettings.website_url}
                    onChange={(e) => setEmailSettings({ ...emailSettings, website_url: e.target.value })}
                    placeholder={typeof window !== 'undefined' ? window.location.origin : 'https://your-site.onrender.com'}
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={emailSaving || emailNeedsMigration}
                  className="px-6 py-3 rounded-full bg-[#3C3035] hover:bg-[#C97891] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {emailSaving ? 'Saving Email Settings...' : 'Save Email Configuration'}
                </button>
              </div>

              <div className="pt-4 border-t border-[#F0DDE3] space-y-3">
                <p className="text-xs font-semibold text-[#3C3035]">Send Test Confirmation Email</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="email"
                    value={testEmailAddr}
                    onChange={(e) => setTestEmailAddr(e.target.value)}
                    placeholder="Enter email to test (e.g. yourname@gmail.com)"
                    className="flex-1 min-w-[240px] px-3.5 py-2 text-xs bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                  <button
                    type="button"
                    disabled={testEmailSending || !testEmailAddr.trim()}
                    onClick={async () => {
                      setTestEmailStatus('');
                      setTestEmailSending(true);
                      try {
                        const res = await adminFetch('/api/admin/email-settings/test', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ testEmail: testEmailAddr.trim(), settings: emailSettings }),
                        });
                        setTestEmailStatus(res.message || 'Test email sent!');
                      } catch (err) {
                        setTestEmailStatus((err as Error).message);
                      } finally {
                        setTestEmailSending(false);
                      }
                    }}
                    className="px-5 py-2 rounded-full bg-[#F7DDE5] hover:bg-[#E8A6B7] disabled:opacity-50 text-[#3C3035] text-xs font-semibold cursor-pointer"
                  >
                    {testEmailSending ? 'Sending Test...' : 'Send Test Email'}
                  </button>
                </div>
                {testEmailStatus && (
                  <p className="text-xs text-[#C97891] font-medium">{testEmailStatus}</p>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// Helper Subcomponents for clean Admin workflows

function FabricInspectionRow({
  order,
  submission,
  inspection,
  onSave,
}: {
  order: AdminOrderRecord;
  submission: AdminOrderRecord['fabric_submissions'][0];
  inspection?: AdminOrderRecord['fabric_inspections'][0];
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [decision, setDecision] = useState(inspection?.decision || 'Accepted');
  const [usableCount, setUsableCount] = useState(
    inspection?.usable_garments_count ?? submission.customer_declared_qty ?? 0
  );
  const [notes, setNotes] = useState(inspection?.fabric_notes || '');

  return (
    <div className="bg-white border border-[#F0DDE3] rounded-2xl p-5 space-y-3 text-xs">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <span className="font-mono font-semibold text-sm text-[#3C3035]">{order.order_code}</span>
          <span className="text-[#5E4F56] ml-2">{order.customers?.full_name}</span>
        </div>
        <span className="font-semibold text-[#C97891]">{submission.status}</span>
      </div>
      <p className="text-[#5E4F56]">
        Courier: {submission.courier_company || 'Not dispatched'} · Tracking: {submission.tracking_number || '—'} · Declared: {submission.customer_declared_qty} items
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
        <select
          value={decision}
          onChange={(e) => setDecision(e.target.value)}
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
        >
          <option value="Pending">Inspection In Progress</option>
          <option value="Accepted">Accepted (Ready for Production)</option>
          <option value="Rejected">Rejected / Insufficient Clothes</option>
        </select>
        <input
          type="number"
          min={0}
          value={usableCount}
          onChange={(e) => setUsableCount(Number(e.target.value))}
          placeholder="Usable garments count"
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl tabular-nums"
        />
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Inspection notes"
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
        />
        <button
          type="button"
          onClick={() => onSave({ decision, usableGarmentsCount: usableCount, fabricNotes: notes })}
          className="px-4 py-2 rounded-full bg-[#3C3035] text-white font-semibold cursor-pointer"
        >
          Confirm Inspection
        </button>
      </div>
    </div>
  );
}

function CourierRow({
  order,
  onAddCourier,
}: {
  order: AdminOrderRecord;
  onAddCourier: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [direction, setDirection] = useState<'customer_to_studio' | 'studio_to_customer'>('studio_to_customer');
  const [company, setCompany] = useState('');
  const [tracking, setTracking] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState('Dispatched');

  return (
    <div className="bg-white border border-[#F0DDE3] rounded-2xl p-5 space-y-3 text-xs">
      <div className="flex justify-between">
        <span className="font-mono font-semibold text-sm text-[#3C3035]">{order.order_code}</span>
        <span className="text-[#5E4F56]">{order.customers?.full_name} · {order.customers?.district}</span>
      </div>
      {order.courier_records?.length > 0 && (
        <div className="space-y-1 text-[#5E4F56]">
          {order.courier_records.map((c) => (
            <p key={c.id}>
              {c.direction === 'customer_to_studio' ? 'Customer -> Studio' : 'Studio -> Customer'}: {c.courier_company} #{c.tracking_number} ({c.delivery_status})
            </p>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 pt-1">
        <select
          value={direction}
          onChange={(e) => setDirection(e.target.value as 'customer_to_studio' | 'studio_to_customer')}
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
        >
          <option value="studio_to_customer">Studio -&gt; Customer</option>
          <option value="customer_to_studio">Customer -&gt; Studio</option>
        </select>
        <input
          type="text"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Courier company"
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
        />
        <input
          type="text"
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          placeholder="Tracking number"
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono"
        />
        <select
          value={deliveryStatus}
          onChange={(e) => setDeliveryStatus(e.target.value)}
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
        >
          <option value="Dispatched">Dispatched</option>
          <option value="In Transit">In Transit</option>
          <option value="Delivered">Delivered</option>
        </select>
        <button
          type="button"
          onClick={() => onAddCourier({ direction, courierCompany: company, trackingNumber: tracking, deliveryStatus })}
          className="px-4 py-2 rounded-full bg-[#3C3035] text-white font-semibold cursor-pointer"
        >
          Log Shipment
        </button>
      </div>
    </div>
  );
}

function PaymentRow({
  order,
  onVerify,
}: {
  order: AdminOrderRecord;
  onVerify: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const latestPayment = order.payments?.[0];
  const [notes, setNotes] = useState(latestPayment?.admin_notes || '');

  return (
    <div className="bg-white border border-[#F0DDE3] rounded-2xl p-5 space-y-3 text-xs">
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <span className="font-mono font-semibold text-sm text-[#3C3035]">{order.order_code}</span>
          <span className="text-[#5E4F56] ml-2">{order.customers?.full_name}</span>
        </div>
        <span className="font-semibold text-[#C97891] tabular-nums">
          {order.payment_status} · {formatMoney(order.total_amount, order.currency)}
        </span>
      </div>
      {latestPayment ? (
        <div className="text-[#5E4F56] space-y-1">
          <p>
            Method: {latestPayment.payment_method} · Sender: {latestPayment.sender_number || '—'} · TrxID: <span className="font-mono text-[#3C3035]">{latestPayment.transaction_id || '—'}</span>
          </p>
          {latestPayment.signed_proof_url && (
            <a
              href={latestPayment.signed_proof_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#C97891] font-semibold underline"
            >
              View Payment Proof Screenshot <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      ) : (
        <p className="text-[#5E4F56]">No manual payment submission recorded yet.</p>
      )}
      <div className="flex flex-wrap gap-2.5 items-center pt-1">
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Verification or refund notes"
          className="flex-1 min-w-[200px] px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
        />
        <button
          type="button"
          onClick={() => onVerify({ paymentId: latestPayment?.id, status: 'Verified', adminNotes: notes })}
          className="px-4 py-2 rounded-full bg-[#3C3035] text-white font-semibold cursor-pointer"
        >
          Verify
        </button>
        <button
          type="button"
          onClick={() => onVerify({ paymentId: latestPayment?.id, status: 'Rejected', adminNotes: notes })}
          className="px-4 py-2 rounded-full bg-[#F7DDE5] text-[#3C3035] font-semibold cursor-pointer"
        >
          Reject
        </button>
        <button
          type="button"
          onClick={() => onVerify({ paymentId: latestPayment?.id, status: 'Refunded', adminNotes: notes, refundAmount: order.total_amount })}
          className="px-4 py-2 rounded-full border border-[#F0DDE3] text-[#5E4F56] font-semibold cursor-pointer"
        >
          Record Refund
        </button>
      </div>
    </div>
  );
}

function ProductionRow({
  order,
  onUpdate,
}: {
  order: AdminOrderRecord;
  onUpdate: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const prod = order.production?.[0];
  const [stage, setStage] = useState(prod?.stage || 'Queued');
  const [artisan, setArtisan] = useState(prod?.assigned_artisan || '');
  const [qcPassed, setQcPassed] = useState(Boolean(prod?.quality_check_passed));
  const [notes, setNotes] = useState(prod?.production_notes || '');

  return (
    <div className="bg-white border border-[#F0DDE3] rounded-2xl p-5 space-y-3 text-xs">
      <div className="flex justify-between">
        <span className="font-mono font-semibold text-sm text-[#3C3035]">{order.order_code}</span>
        <span className="text-[#5E4F56]">Order Status: {order.status}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-center">
        <select
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
        >
          <option value="Queued">Queued</option>
          <option value="Cutting & Layout">Cutting &amp; Layout</option>
          <option value="Quilting & Stitching">Quilting &amp; Stitching</option>
          <option value="Embroidery & Finishing">Embroidery &amp; Finishing</option>
          <option value="Quality Check">Quality Check</option>
          <option value="Completed">Completed</option>
        </select>
        <input
          type="text"
          value={artisan}
          onChange={(e) => setArtisan(e.target.value)}
          placeholder="Assigned artisan"
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
        />
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Production notes"
          className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
        />
        <label className="flex items-center gap-2 px-2">
          <input type="checkbox" checked={qcPassed} onChange={(e) => setQcPassed(e.target.checked)} className="accent-[#C97891]" />
          <span>QC Passed</span>
        </label>
        <button
          type="button"
          onClick={() => onUpdate({ stage, assignedArtisan: artisan, qualityCheckPassed: qcPassed, productionNotes: notes })}
          className="px-4 py-2 rounded-full bg-[#3C3035] text-white font-semibold cursor-pointer"
        >
          Update Production
        </button>
      </div>
    </div>
  );
}

function ProductEditorCard({
  product,
  currency,
  onSave,
  onDelete,
}: {
  product: Product;
  currency: string;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [title, setTitle] = useState(product.title);
  const [isAvailable, setIsAvailable] = useState(product.is_available);
  const [sizes, setSizes] = useState(product.blanket_sizes || []);

  return (
    <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="font-display text-2xl font-semibold text-[#3C3035] bg-transparent border-b border-transparent focus:border-[#C97891] focus:outline-none"
        />
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} className="accent-[#C97891]" />
            <span>In Stock / Active</span>
          </label>
          <button
            type="button"
            onClick={onDelete}
            className="text-[#5E4F56] hover:text-[#C97891] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {sizes.map((sz, idx) => (
          <div key={sz.id} className="p-3 bg-[#FFF8FA] rounded-xl border border-[#F0DDE3] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-[#3C3035]">{sz.label}</span>
              <span className="text-[#5E4F56] ml-2">{sz.dimensions}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#5E4F56]">{currency}</span>
              <input
                type="number"
                value={sz.price}
                onChange={(e) => {
                  const copy = [...sizes];
                  copy[idx] = { ...copy[idx], price: Number(e.target.value) };
                  setSizes(copy);
                }}
                className="w-24 px-2 py-1 bg-white border border-[#F0DDE3] rounded-lg tabular-nums"
              />
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() =>
          onSave({
            title,
            subtitle: product.subtitle,
            description: product.description,
            craftsmanshipNotes: product.craftsmanship_notes,
            careInstructions: product.care_instructions,
            categoryId: product.category_id,
            baseEmbroideryFee: product.base_embroidery_fee,
            isFeatured: product.is_featured,
            isAvailable,
            sizes,
          })
        }
        className="px-5 py-2 rounded-full bg-[#3C3035] text-white font-semibold cursor-pointer"
      >
        Save Changes
      </button>
    </div>
  );
}

interface QuickOrderItemDraft {
  key: string;
  productId: string;
  blanketSizeId: string;
  productTitle: string;
  sizeLabel: string;
  dimensions: string;
  quantity: number;
  unitPrice: number;
  includeEmbroidery: boolean;
  embroideryFee: number;
}

function QuickOrderPanel({
  products,
  settings,
  adminFetch,
  onOrderCreated,
  onPrintByCode,
}: {
  products: Product[];
  settings: SiteSettings | null;
  adminFetch: (url: string, options?: RequestInit) => Promise<Record<string, unknown>>;
  onOrderCreated: (orderCode: string) => Promise<void>;
  onPrintByCode: (orderCode: string) => void;
}) {
  const currency = settings?.currency || 'BDT';
  const defaultCodPct = getCodAdvancePercent(settings);
  const insideFee = Number(settings?.delivery_charge_inside || 0);
  const outsideFee = Number(settings?.delivery_charge_outside || 0);

  const createEmptyItem = useCallback((): QuickOrderItemDraft => {
    const firstProd = products[0];
    const firstSize = firstProd?.blanket_sizes?.[0];
    return {
      key: `qo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: firstProd?.id || '',
      blanketSizeId: firstSize?.id || '',
      productTitle: firstProd?.title || 'Custom Memory Blanket',
      sizeLabel: firstSize?.label || 'Medium',
      dimensions: firstSize?.dimensions || '45 x 55 in',
      quantity: 1,
      unitPrice: Number(firstSize?.price || 0),
      includeEmbroidery: false,
      embroideryFee: Number(firstProd?.base_embroidery_fee || 0),
    };
  }, [products]);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [email, setEmail] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [area, setArea] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<'inside' | 'outside'>('inside');
  const [deliveryCharge, setDeliveryCharge] = useState<number>(insideFee);
  const [discountAmount, setDiscountAmount] = useState<number>(0);

  const [items, setItems] = useState<QuickOrderItemDraft[]>(() => [createEmptyItem()]);

  const [babyName, setBabyName] = useState('');
  const [babyDob, setBabyDob] = useState('');
  const [preferredColor, setPreferredColor] = useState('Soft Blush & Ivory (Signature)');
  const [designPreference, setDesignPreference] = useState('Classic Balanced Grid');
  const [specialMessage, setSpecialMessage] = useState('');
  const [clothesCount, setClothesCount] = useState<number>(14);
  const [clothesTypes, setClothesTypes] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bKash');
  const [codAdvanceChannel, setCodAdvanceChannel] = useState<'bKash' | 'Nagad'>('bKash');
  const [codAdvancePercent, setCodAdvancePercent] = useState<number>(defaultCodPct);
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'Verified' | 'Pending Verification' | 'Unpaid'>('Verified');
  const [initialOrderStatus, setInitialOrderStatus] = useState<'Awaiting Clothes' | 'Clothes Received' | 'Ready for Production'>('Awaiting Clothes');
  const [customerNotes, setCustomerNotes] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [sendEmail, setSendEmail] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [lastCreated, setLastCreated] = useState<{
    orderCode: string;
    customerName: string;
    totalAmount: number;
    paymentStatus: string;
    emailSent: boolean;
  } | null>(null);

  useEffect(() => {
    setDeliveryCharge(deliveryZone === 'outside' ? outsideFee : insideFee);
  }, [deliveryZone, insideFee, outsideFee]);

  useEffect(() => {
    setCodAdvancePercent(defaultCodPct);
  }, [defaultCodPct]);

  useEffect(() => {
    if (products.length > 0 && items.length === 1 && !items[0].productId && items[0].unitPrice === 0) {
      setItems([createEmptyItem()]);
    }
  }, [products, items, createEmptyItem]);

  const resetFormForNextOrder = () => {
    setFullName('');
    setPhone('');
    setAltPhone('');
    setEmail('');
    setFullAddress('');
    setDistrict('Dhaka');
    setArea('');
    setPostalCode('');
    setDeliveryZone('inside');
    setDeliveryCharge(insideFee);
    setDiscountAmount(0);
    setItems([createEmptyItem()]);
    setBabyName('');
    setBabyDob('');
    setPreferredColor('Soft Blush & Ivory (Signature)');
    setDesignPreference('Classic Balanced Grid');
    setSpecialMessage('');
    setClothesCount(14);
    setClothesTypes('');
    setAdditionalInstructions('');
    setPaymentMethod('bKash');
    setCodAdvanceChannel('bKash');
    setCodAdvancePercent(defaultCodPct);
    setSenderNumber('');
    setTransactionId('');
    setPaymentStatus('Verified');
    setInitialOrderStatus('Awaiting Clothes');
    setCustomerNotes('');
    setAdminNotes('');
    setFormError('');
  };

  const subtotal = items.reduce((sum, it) => sum + Number(it.unitPrice || 0) * Number(it.quantity || 1), 0);
  const embroideryTotal = items.reduce(
    (sum, it) => sum + (it.includeEmbroidery ? Number(it.embroideryFee || 0) : 0) * Number(it.quantity || 1),
    0
  );
  const grandTotal = Math.max(0, subtotal + embroideryTotal + Number(deliveryCharge || 0) - Number(discountAmount || 0));
  const isCodAdvance = paymentMethod === 'Cash on Delivery' && codAdvancePercent > 0 && grandTotal > 0;
  const codAdvanceAmount = isCodAdvance ? Math.round((grandTotal * codAdvancePercent) / 100) : 0;
  const codRemainingAmount = Math.max(0, grandTotal - codAdvanceAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const custNameSnapshot = fullName.trim();
      const res = await adminFetch('/api/admin/quick-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: {
            full_name: custNameSnapshot,
            phone: phone.trim(),
            alt_phone: altPhone.trim(),
            email: email.trim(),
            full_address: fullAddress.trim(),
            district: district.trim(),
            area: area.trim(),
            postal_code: postalCode.trim(),
          },
          items: items.map((it) => ({
            productId: it.productId,
            blanketSizeId: it.blanketSizeId,
            productTitle: it.productTitle,
            sizeLabel: it.sizeLabel,
            dimensions: it.dimensions,
            quantity: Number(it.quantity || 1),
            unitPrice: Number(it.unitPrice || 0),
            includeEmbroidery: it.includeEmbroidery,
            embroideryFee: Number(it.embroideryFee || 0),
          })),
          customDesign: {
            blanketSizeLabel: items[0]?.sizeLabel || 'Custom',
            babyName: babyName.trim(),
            babyDob,
            preferredColor,
            designPreference,
            specialMessage: specialMessage.trim(),
            clothesCount: Number(clothesCount || 0),
            clothesTypes: clothesTypes.trim(),
            additionalInstructions: additionalInstructions.trim(),
          },
          deliveryCharge: Number(deliveryCharge || 0),
          discountAmount: Number(discountAmount || 0),
          customerNotes: customerNotes.trim(),
          payment: {
            paymentMethod,
            codAdvanceChannel: isCodAdvance ? codAdvanceChannel : undefined,
            codAdvancePercent: isCodAdvance ? codAdvancePercent : 0,
            senderNumber: senderNumber.trim(),
            transactionId: transactionId.trim(),
            paymentStatus,
            adminNotes: adminNotes.trim(),
          },
          initialOrderStatus,
          sendEmail,
        }),
      });

      const createdCode = String(res.order_code || '');
      setLastCreated({
        orderCode: createdCode,
        customerName: custNameSnapshot,
        totalAmount: Number(res.total_amount ?? grandTotal),
        paymentStatus: String(res.payment_status || paymentStatus),
        emailSent: Boolean(res.email_sent),
      });

      resetFormForNextOrder();
      await onOrderCreated(createdCode);
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#C97891]">Admin Desk · Manual Order Entry</p>
          <h2 className="font-display text-3xl font-semibold text-[#3C3035]">
            Quick Order Entry
          </h2>
          <p className="text-xs text-[#5E4F56] mt-0.5">
            Enter customer, blanket items, custom pricing, and payment details. Submitting creates the order and resets the form immediately for the next order.
          </p>
        </div>
        <button
          type="button"
          onClick={resetFormForNextOrder}
          className="px-4 py-2 rounded-full border border-[#F0DDE3] bg-white hover:bg-[#FFF8FA] text-xs font-semibold text-[#3C3035] cursor-pointer"
        >
          Clear Form
        </button>
      </div>

      {lastCreated && (
        <div className="bg-[#F7DDE5] border border-[#C97891] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#C97891] shrink-0 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-sm text-[#3C3035]">
                Order Submitted: <span className="font-mono">{lastCreated.orderCode}</span> · {lastCreated.customerName}
              </p>
              <p className="text-[#5E4F56]">
                Total: <strong>{formatMoney(lastCreated.totalAmount, currency)}</strong> · Payment: {lastCreated.paymentStatus}
                {lastCreated.emailSent ? ' · Confirmation email sent' : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(lastCreated.orderCode)}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-white text-xs font-semibold text-[#3C3035] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy ID
            </button>
            <button
              type="button"
              onClick={() => onPrintByCode(lastCreated.orderCode)}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Invoice
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Customer Delivery Details */}
          <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#3C3035]">01. Customer &amp; Delivery Info</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[#3C3035] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#3C3035] mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 1XXX-XXXXXX"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#3C3035] mb-1">Alternative Phone</label>
                <input
                  type="tel"
                  value={altPhone}
                  onChange={(e) => setAltPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#3C3035] mb-1">Customer Email (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="customer@example.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-[#3C3035] mb-1">Full Address *</label>
              <input
                type="text"
                required
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder="House, Road, Flat/Floor"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[#3C3035] mb-1">District *</label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#3C3035] mb-1">Area / Thana *</label>
                <input
                  type="text"
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#3C3035] mb-1">Postal Code</label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-1">
              <button
                type="button"
                onClick={() => setDeliveryZone('inside')}
                className={`p-3 rounded-xl border text-left cursor-pointer ${
                  deliveryZone === 'inside'
                    ? 'bg-[#FFF8FA] border-[#C97891] font-semibold text-[#3C3035]'
                    : 'border-[#F0DDE3] text-[#5E4F56]'
                }`}
              >
                Inside City ({formatMoney(insideFee, currency)})
              </button>
              <button
                type="button"
                onClick={() => setDeliveryZone('outside')}
                className={`p-3 rounded-xl border text-left cursor-pointer ${
                  deliveryZone === 'outside'
                    ? 'bg-[#FFF8FA] border-[#C97891] font-semibold text-[#3C3035]'
                    : 'border-[#F0DDE3] text-[#5E4F56]'
                }`}
              >
                Outside City ({formatMoney(outsideFee, currency)})
              </button>
            </div>
          </div>

          {/* 2. Blanket Items & Custom Pricing */}
          <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#3C3035]">02. Blanket Items &amp; Pricing</h3>
              <button
                type="button"
                onClick={() => setItems((prev) => [...prev, createEmptyItem()])}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#F7DDE5] text-xs font-semibold text-[#3C3035] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Blanket
              </button>
            </div>

            <div className="space-y-4">
              {items.map((item, idx) => {
                const matchedProd = products.find((p) => p.id === item.productId);
                const availSizes = matchedProd?.blanket_sizes || [];
                return (
                  <div key={item.key} className="p-4 rounded-xl bg-[#FFF8FA] border border-[#F0DDE3] space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#C97891]">Item #{idx + 1}</span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((x) => x.key !== item.key))}
                          className="text-[#5E4F56] hover:text-[#C97891] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold mb-1">Catalog Product</label>
                        <select
                          value={item.productId}
                          onChange={(e) => {
                            const nextProd = products.find((p) => p.id === e.target.value);
                            const nextSz = nextProd?.blanket_sizes?.[0];
                            setItems((prev) =>
                              prev.map((row) =>
                                row.key === item.key
                                  ? {
                                      ...row,
                                      productId: e.target.value,
                                      blanketSizeId: nextSz?.id || '',
                                      productTitle: nextProd?.title || row.productTitle,
                                      sizeLabel: nextSz?.label || row.sizeLabel,
                                      dimensions: nextSz?.dimensions || row.dimensions,
                                      unitPrice: nextSz ? Number(nextSz.price || 0) : row.unitPrice,
                                      embroideryFee: nextProd ? Number(nextProd.base_embroidery_fee || 0) : row.embroideryFee,
                                    }
                                  : row
                              )
                            );
                          }}
                          className="w-full px-3 py-2 bg-white border border-[#F0DDE3] rounded-xl"
                        >
                          <option value="">Custom / Manual Entry</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>{p.title}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Blanket Size</label>
                        {availSizes.length > 0 ? (
                          <select
                            value={item.blanketSizeId}
                            onChange={(e) => {
                              const nextSz = availSizes.find((s) => s.id === e.target.value);
                              setItems((prev) =>
                                prev.map((row) =>
                                  row.key === item.key
                                    ? {
                                        ...row,
                                        blanketSizeId: e.target.value,
                                        sizeLabel: nextSz?.label || row.sizeLabel,
                                        dimensions: nextSz?.dimensions || row.dimensions,
                                        unitPrice: nextSz ? Number(nextSz.price || 0) : row.unitPrice,
                                      }
                                    : row
                                )
                              );
                            }}
                            className="w-full px-3 py-2 bg-white border border-[#F0DDE3] rounded-xl"
                          >
                            {availSizes.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label} ({s.dimensions}) — {formatMoney(s.price, currency)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={item.sizeLabel}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((row) => (row.key === item.key ? { ...row, sizeLabel: e.target.value } : row))
                              )
                            }
                            placeholder="Size label"
                            className="w-full px-3 py-2 bg-white border border-[#F0DDE3] rounded-xl"
                          />
                        )}
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Item Title</label>
                        <input
                          type="text"
                          required
                          value={item.productTitle}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((row) => (row.key === item.key ? { ...row, productTitle: e.target.value } : row))
                            )
                          }
                          className="w-full px-3 py-2 bg-white border border-[#F0DDE3] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Dimensions</label>
                        <input
                          type="text"
                          value={item.dimensions}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((row) => (row.key === item.key ? { ...row, dimensions: e.target.value } : row))
                            )
                          }
                          className="w-full px-3 py-2 bg-white border border-[#F0DDE3] rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block font-semibold mb-1">Unit Price ({currency})</label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={item.unitPrice}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((row) =>
                                row.key === item.key ? { ...row, unitPrice: Number(e.target.value) } : row
                              )
                            )
                          }
                          className="w-full px-3 py-2 bg-white border border-[#F0DDE3] rounded-xl tabular-nums font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">Qty</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          required
                          value={item.quantity}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((row) =>
                                row.key === item.key ? { ...row, quantity: Number(e.target.value) } : row
                              )
                            )
                          }
                          className="w-full px-3 py-2 bg-white border border-[#F0DDE3] rounded-xl tabular-nums font-mono"
                        />
                      </div>
                      <div>
                        <label className="flex items-center gap-1.5 font-semibold mb-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.includeEmbroidery}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((row) =>
                                  row.key === item.key ? { ...row, includeEmbroidery: e.target.checked } : row
                                )
                              )
                            }
                            className="accent-[#C97891]"
                          />
                          <span>Embroidery Fee</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          disabled={!item.includeEmbroidery}
                          value={item.embroideryFee}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((row) =>
                                row.key === item.key ? { ...row, embroideryFee: Number(e.target.value) } : row
                              )
                            )
                          }
                          className="w-full px-3 py-2 bg-white border border-[#F0DDE3] rounded-xl tabular-nums font-mono disabled:opacity-50"
                        />
                      </div>
                      <div className="text-right pb-2">
                        <span className="text-[#5E4F56] block text-[11px]">Line Total</span>
                        <span className="font-semibold text-sm text-[#3C3035] tabular-nums">
                          {formatMoney(
                            (Number(item.unitPrice || 0) + (item.includeEmbroidery ? Number(item.embroideryFee || 0) : 0)) *
                              Number(item.quantity || 1),
                            currency
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Custom Blanket & Clothes Details */}
          <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#3C3035]">03. Custom Details &amp; Baby Clothes</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Baby&apos;s Name</label>
                <input
                  type="text"
                  value={babyName}
                  onChange={(e) => setBabyName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={babyDob}
                  onChange={(e) => setBabyDob(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Declared Clothes Qty</label>
                <input
                  type="number"
                  min={0}
                  value={clothesCount}
                  onChange={(e) => setClothesCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Backing / Trim Tone</label>
                <input
                  type="text"
                  value={preferredColor}
                  onChange={(e) => setPreferredColor(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Layout Style</label>
                <input
                  type="text"
                  value={designPreference}
                  onChange={(e) => setDesignPreference(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Clothes Types</label>
                <input
                  type="text"
                  value={clothesTypes}
                  onChange={(e) => setClothesTypes(e.target.value)}
                  placeholder="Onesies, rompers, cap..."
                  className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Embroidered Dedication Message</label>
                <input
                  type="text"
                  value={specialMessage}
                  onChange={(e) => setSpecialMessage(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Tailoring Instructions / Customer Notes</label>
                <input
                  type="text"
                  value={additionalInstructions}
                  onChange={(e) => {
                    setAdditionalInstructions(e.target.value);
                    setCustomerNotes(e.target.value);
                  }}
                  className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Summary + Payment + Submit */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-5 text-xs">
          <h3 className="font-display text-2xl font-semibold text-[#3C3035]">Payment &amp; Submit</h3>

          <div className="space-y-3">
            <div>
              <label className="block font-semibold mb-1">Payment Method</label>
              <div className="grid grid-cols-2 gap-2">
                {(['bKash', 'Nagad', 'Bank Transfer', 'Cash on Delivery'] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      paymentMethod === m
                        ? 'bg-[#E8A6B7] border-[#C97891] text-[#3C3035]'
                        : 'bg-[#FFF8FA] border-[#F0DDE3] text-[#5E4F56]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === 'Cash on Delivery' && (
              <div className="p-3 rounded-xl bg-[#FFF8FA] border border-[#E8A6B7] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#3C3035]">COD Advance (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={codAdvancePercent}
                    onChange={(e) =>
                      setCodAdvancePercent(Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))))
                    }
                    className="w-20 px-2 py-1 bg-white border border-[#F0DDE3] rounded-lg font-mono text-right tabular-nums"
                  />
                </div>
                {isCodAdvance && (
                  <>
                    <div className="flex gap-2">
                      {(['bKash', 'Nagad'] as const).map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setCodAdvanceChannel(ch)}
                          className={`flex-1 py-1 rounded-full border font-semibold cursor-pointer ${
                            codAdvanceChannel === ch
                              ? 'bg-[#E8A6B7] border-[#C97891] text-[#3C3035]'
                              : 'bg-white border-[#F0DDE3] text-[#5E4F56]'
                          }`}
                        >
                          {ch}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between text-[#C97891] font-semibold">
                      <span>Advance ({codAdvancePercent}%):</span>
                      <span className="tabular-nums">{formatMoney(codAdvanceAmount, currency)}</span>
                    </div>
                    <div className="flex justify-between text-[#5E4F56]">
                      <span>Due on Delivery:</span>
                      <span className="tabular-nums">{formatMoney(codRemainingAmount, currency)}</span>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">Sender Number</label>
                <input
                  type="text"
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Transaction ID</label>
                <input
                  type="text"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="TrxID"
                  className="w-full px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">Payment Status</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as 'Verified' | 'Pending Verification' | 'Unpaid')}
                  className="w-full px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                >
                  <option value="Verified">Verified</option>
                  <option value="Pending Verification">Pending Verification</option>
                  <option value="Unpaid">Unpaid</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Initial Order Status</label>
                <select
                  value={initialOrderStatus}
                  onChange={(e) =>
                    setInitialOrderStatus(
                      e.target.value as 'Awaiting Clothes' | 'Clothes Received' | 'Ready for Production'
                    )
                  }
                  className="w-full px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                >
                  <option value="Awaiting Clothes">Awaiting Clothes</option>
                  <option value="Clothes Received">Clothes Received</option>
                  <option value="Ready for Production">Ready for Production</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">Delivery ({currency})</label>
                <input
                  type="number"
                  min={0}
                  value={deliveryCharge}
                  onChange={(e) => setDeliveryCharge(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Discount ({currency})</label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Payment / Admin Note (Optional)</label>
              <input
                type="text"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="e.g. Taken via WhatsApp / Phone call"
                className="w-full px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#F0DDE3] space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#5E4F56]">Blankets Subtotal</span>
              <span className="tabular-nums font-medium">{formatMoney(subtotal, currency)}</span>
            </div>
            {embroideryTotal > 0 && (
              <div className="flex justify-between">
                <span className="text-[#5E4F56]">Embroidery</span>
                <span className="tabular-nums font-medium">{formatMoney(embroideryTotal, currency)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#5E4F56]">Delivery</span>
              <span className="tabular-nums font-medium">{formatMoney(deliveryCharge, currency)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#C97891]">
                <span>Discount</span>
                <span className="tabular-nums">− {formatMoney(discountAmount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-[#F0DDE3] text-base font-semibold">
              <span>Grand Total</span>
              <span className="text-[#C97891] tabular-nums">{formatMoney(grandTotal, currency)}</span>
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-xs text-[#3C3035]">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="accent-[#C97891]"
            />
            <span>Send confirmation email (when customer email is entered)</span>
          </label>

          {formError && (
            <div className="rounded-xl bg-[#F7DDE5] border border-[#C97891] p-3 text-xs text-[#3C3035]">
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-full bg-[#3C3035] hover:bg-[#C97891] disabled:opacity-50 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            {submitting ? 'Creating Order...' : 'Submit Order & Reset Form'}
          </button>
        </aside>
      </form>
    </div>
  );
}
