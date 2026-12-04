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
} from 'lucide-react';
import type {
  Category,
  HealthStatus,
  HomepageSlide,
  OrderStatus,
  PageRoute,
  Product,
  ReviewItem,
  SiteSettings,
} from '../types';
import { formatMoney } from '../data/editorialDefaults';
import { getBrowserSupabase } from '../lib/supabase';
import { useLanguage } from '../i18n/LanguageContext';

type AdminTab =
  | 'dashboard'
  | 'products'
  | 'orders'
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
  onNavigate,
  onRefreshStorefront,
}: {
  health: HealthStatus;
  onNavigate: (route: PageRoute) => void;
  onRefreshStorefront: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const [token, setToken] = useState<string>('');
  const [adminProfile, setAdminProfile] = useState<{ email: string; full_name: string } | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [slides, setSlides] = useState<HomepageSlide[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);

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
      const [ov, ord, cat] = await Promise.all([
        adminFetch('/api/admin/overview'),
        adminFetch('/api/admin/orders'),
        adminFetch('/api/admin/catalog'),
      ]);
      setOverview(ov);
      setOrders(ord.orders || []);
      setProducts(cat.products || []);
      setCategories(cat.categories || []);
      setSlides(cat.slides || []);
      setReviews(cat.reviews || []);
      setSiteSettings(cat.settings || null);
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
          }
        } catch {
          // Not verified admin
        }
      }
      setAuthChecking(false);
    });
  }, []);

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
        throw new Error(me.error || 'Account is not registered in public.admins.');
      }
      setToken(data.session.access_token);
      setAdminProfile(me.admin);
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
          <p className="text-sm text-[#8D7C83] leading-relaxed">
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
      <div className="max-w-md mx-auto px-6 py-24 text-center text-sm text-[#8D7C83]">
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
            <p className="text-xs text-[#8D7C83] mt-1">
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
            <p className="text-xs text-[#8D7C83]">Every Stitch Holds a Memory · Studio Invoice</p>
          </div>
          <div className="text-right text-xs">
            <p className="font-mono font-semibold text-base text-[#3C3035]">{printOrder.order_code}</p>
            <p className="text-[#8D7C83]">{new Date(printOrder.created_at).toLocaleDateString()}</p>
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
            <tr className="text-left text-[#8D7C83]">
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
    { id: 'orders', label: t.admin.tabs.orders, icon: ShoppingBag },
    { id: 'fabric', label: t.admin.tabs.fabric, icon: Scissors },
    { id: 'courier', label: t.admin.tabs.courier, icon: Truck },
    { id: 'payments', label: t.admin.tabs.payments, icon: CreditCard },
    { id: 'production', label: t.admin.tabs.production, icon: Factory },
    { id: 'products', label: t.admin.tabs.products, icon: Package },
    { id: 'content', label: t.admin.tabs.content, icon: FileText },
    { id: 'settings', label: t.admin.tabs.settings, icon: Settings },
  ];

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
            <p className="text-[11px] text-[#8D7C83] truncate">{adminProfile.email}</p>
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F7DDE5] text-[#3C3035]'
                      : 'text-[#8D7C83] hover:bg-[#FFF8FA] hover:text-[#3C3035]'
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
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#8D7C83] hover:text-[#C97891] border-t border-[#F0DDE3] pt-3 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.admin.signOut}</span>
          </button>
        </aside>

        {/* Admin Main Content */}
        <div className="flex-1 min-w-0 w-full space-y-6">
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
                    <p className="text-xs text-[#8D7C83]">{kpi.label}</p>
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
                        <span className="text-[11px] font-mono tabular-nums text-[#8D7C83]">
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
                      <tr className="text-left text-[#8D7C83] border-b border-[#F0DDE3]">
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
                  <Search className="w-4 h-4 text-[#8D7C83] absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                    <p className="p-6 text-xs text-[#8D7C83]">No matching orders found.</p>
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
                        <p className="text-[11px] text-[#8D7C83] mt-0.5">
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
                        <p className="text-xs text-[#8D7C83]">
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
                        <p className="text-[#8D7C83]">{selectedOrder.customers.full_address}</p>
                        <p className="text-[#8D7C83]">
                          {selectedOrder.customers.area}, {selectedOrder.customers.district} {selectedOrder.customers.postal_code}
                        </p>
                      </div>
                      <div className="bg-[#FFF8FA] rounded-xl p-4 space-y-1">
                        <p className="font-semibold text-[#3C3035]">Items</p>
                        {selectedOrder.order_items.map((it) => (
                          <p key={it.id} className="text-[#8D7C83]">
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
                        <p className="text-[#8D7C83]">{r.quote}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                          notify('Testimonial removed');
                          await loadAllAdminData();
                          await onRefreshStorefront();
                        }}
                        className="text-[#8D7C83] hover:text-[#C97891] cursor-pointer"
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
                <div>
                  <label className="block font-semibold mb-1">bKash Payment Instructions</label>
                  <input
                    type="text"
                    value={siteSettings.payment_instructions?.bKash || ''}
                    onChange={(e) =>
                      setSiteSettings({
                        ...siteSettings,
                        payment_instructions: { ...siteSettings.payment_instructions, bKash: e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nagad Payment Instructions</label>
                  <input
                    type="text"
                    value={siteSettings.payment_instructions?.Nagad || ''}
                    onChange={(e) =>
                      setSiteSettings({
                        ...siteSettings,
                        payment_instructions: { ...siteSettings.payment_instructions, Nagad: e.target.value },
                      })
                    }
                    className="w-full px-3.5 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                  />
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
          <span className="text-[#8D7C83] ml-2">{order.customers?.full_name}</span>
        </div>
        <span className="font-semibold text-[#C97891]">{submission.status}</span>
      </div>
      <p className="text-[#8D7C83]">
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
        <span className="text-[#8D7C83]">{order.customers?.full_name} · {order.customers?.district}</span>
      </div>
      {order.courier_records?.length > 0 && (
        <div className="space-y-1 text-[#8D7C83]">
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
          <span className="text-[#8D7C83] ml-2">{order.customers?.full_name}</span>
        </div>
        <span className="font-semibold text-[#C97891] tabular-nums">
          {order.payment_status} · {formatMoney(order.total_amount, order.currency)}
        </span>
      </div>
      {latestPayment ? (
        <div className="text-[#8D7C83] space-y-1">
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
        <p className="text-[#8D7C83]">No manual payment submission recorded yet.</p>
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
          className="px-4 py-2 rounded-full border border-[#F0DDE3] text-[#8D7C83] font-semibold cursor-pointer"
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
        <span className="text-[#8D7C83]">Order Status: {order.status}</span>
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
            className="text-[#8D7C83] hover:text-[#C97891] cursor-pointer"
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
              <span className="text-[#8D7C83] ml-2">{sz.dimensions}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#8D7C83]">{currency}</span>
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
