import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Trash2,
  ArrowRight,
  Upload,
  CheckCircle2,
  AlertCircle,
  Package,
  ShieldCheck,
  Ticket,
  Lock,
} from 'lucide-react';
import type {
  CartItem,
  HealthStatus,
  PageRoute,
  PaymentMethod,
  SiteSettings,
  UserCouponItem,
  UserProfile,
} from '../types';
import { formatMoney, getCodAdvancePercent } from '../data/editorialDefaults';
import { useLanguage } from '../i18n/LanguageContext';
import { SafeImage } from '../components/SafeImage';
import { MobileWalletPaymentBox } from '../components/MobileWalletPaymentBox';
import { getBrowserSupabase } from '../lib/supabase';

export function CartDrawer({
  open,
  onClose,
  items,
  settings,
  onUpdateQty,
  onRemoveItem,
  onGoCheckout,
  onGoCart,
}: {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  settings: SiteSettings;
  onUpdateQty: (cartItemId: string, qty: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onGoCheckout: () => void;
  onGoCart: () => void;
}) {
  const { lang, t } = useLanguage();
  if (!open) return null;
  const subtotal = items.reduce(
    (sum, item) => sum + (item.unitPrice + (item.includeEmbroidery ? item.embroideryFee : 0)) * item.quantity,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#3C3035]/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-[#F0DDE3] shadow-2xl">
        <div className="px-6 py-5 border-b border-[#F0DDE3] flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.cartCheckout.drawerTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="w-9 h-9 rounded-full hover:bg-[#FFF8FA] flex items-center justify-center text-[#5E4F56] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="font-display text-2xl text-[#3C3035]">{t.cartCheckout.emptyTitle}</p>
              <p className="text-sm text-[#5E4F56]">{t.cartCheckout.emptySub}</p>
            </div>
          ) : (
            items.map((item) => {
              const unitTotal = item.unitPrice + (item.includeEmbroidery ? item.embroideryFee : 0);
              return (
                <div key={item.cartItemId} className="bg-[#FFF8FA] border border-[#F0DDE3] rounded-2xl p-4 flex gap-3.5">
                  <div className="w-18 h-18 rounded-xl overflow-hidden shrink-0 border border-[#F0DDE3]">
                    <SafeImage src={item.productImage} alt={item.productTitle} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#3C3035] truncate">{item.productTitle}</p>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartItemId)}
                        aria-label="Remove item"
                        className="text-[#5E4F56] hover:text-[#C97891] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#5E4F56]">
                      {item.sizeLabel} · {item.dimensions}
                    </p>
                    {item.customDesign?.babyName && (
                      <p className="text-xs text-[#C97891] mt-0.5">{item.customDesign.babyName}</p>
                    )}
                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-[#F0DDE3] bg-white rounded-full px-2.5 py-0.5 gap-3">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartItemId, Math.max(1, item.quantity - 1))}
                          className="text-xs font-semibold cursor-pointer"
                        >
                          −
                        </button>
                        <span className="font-mono tabular-nums text-xs">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartItemId, Math.min(10, item.quantity + 1))}
                          className="text-xs font-semibold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-xs font-semibold text-[#3C3035] tabular-nums">
                        {formatMoney(unitTotal * item.quantity, settings.currency, lang)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-[#F0DDE3] bg-[#FFF8FA] space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-[#5E4F56]">{t.cartCheckout.subtotal}</span>
              <span className="font-semibold text-[#3C3035] tabular-nums">
                {subtotal > 0 ? formatMoney(subtotal, settings.currency, lang) : t.home.priceSetByStudio}
              </span>
            </div>
            <button
              type="button"
              onClick={onGoCheckout}
              className="w-full bg-[#3C3035] hover:bg-[#C97891] text-white text-sm font-semibold py-3.5 rounded-full transition-colors cursor-pointer"
            >
              {t.cartCheckout.proceedCheckout}
            </button>
            <button
              type="button"
              onClick={onGoCart}
              className="w-full text-xs font-semibold text-[#5E4F56] hover:text-[#3C3035] py-1 cursor-pointer"
            >
              {t.cartCheckout.viewFullBag}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function CartPage({
  items,
  settings,
  onUpdateQty,
  onRemoveItem,
  onNavigate,
}: {
  items: CartItem[];
  settings: SiteSettings;
  onUpdateQty: (cartItemId: string, qty: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onNavigate: (route: PageRoute) => void;
}) {
  const { lang, t } = useLanguage();
  const subtotal = items.reduce(
    (sum, item) => sum + (item.unitPrice + (item.includeEmbroidery ? item.embroideryFee : 0)) * item.quantity,
    0
  );

  return (
    <div className="max-w-5xl mx-auto px-6 sm:px-8 py-12 sm:py-16 space-y-8">
      <div>
        <p className="text-xs font-semibold text-[#C97891] mb-2">{t.cartCheckout.bagSummary}</p>
        <h1 className="font-display text-4xl font-semibold text-[#3C3035]">{t.nav.cart}</h1>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-12 text-center space-y-4">
          <p className="font-display text-2xl text-[#3C3035]">{t.cartCheckout.emptyTitle}</p>
          <p className="text-sm text-[#5E4F56]">{t.cartCheckout.emptySub}</p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="px-6 py-3 rounded-full bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold cursor-pointer"
            >
              {t.cartCheckout.browseBtn}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => {
              const unitTotal = item.unitPrice + (item.includeEmbroidery ? item.embroideryFee : 0);
              return (
                <div
                  key={item.cartItemId}
                  className="bg-white border border-[#F0DDE3] rounded-2xl p-5 flex flex-col sm:flex-row gap-5 items-start"
                >
                  <div className="w-28 h-24 rounded-xl overflow-hidden border border-[#F0DDE3] shrink-0">
                    <SafeImage src={item.productImage} alt={item.productTitle} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{item.productTitle}</h2>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartItemId)}
                        className="text-xs text-[#5E4F56] hover:text-[#C97891] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> {t.cartCheckout.remove}
                      </button>
                    </div>
                    <p className="text-xs text-[#5E4F56]">
                      {item.sizeLabel} ({item.dimensions}) · {t.shop.requiresOutfits} {item.minClothesQty} {t.home.outfitsUnit}
                    </p>
                    {item.customDesign && (
                      <p className="text-xs text-[#C97891]">
                        {[
                          item.customDesign.babyName,
                          item.customDesign.preferredColor,
                          item.customDesign.clothesCount && `${item.customDesign.clothesCount} ${t.home.outfitsUnit}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    <div className="pt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#F0DDE3] rounded-full px-3 py-1 gap-4">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartItemId, Math.max(1, item.quantity - 1))}
                          className="text-sm font-semibold cursor-pointer"
                        >
                          −
                        </button>
                        <span className="font-mono tabular-nums text-sm">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartItemId, Math.min(10, item.quantity + 1))}
                          className="text-sm font-semibold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#3C3035] tabular-nums">
                        {formatMoney(unitTotal * item.quantity, settings.currency, lang)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4 bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.cartCheckout.bagSummary}</h2>
            <div className="flex justify-between text-sm">
              <span className="text-[#5E4F56]">{t.cartCheckout.subtotal}</span>
              <span className="font-semibold text-[#3C3035] tabular-nums">
                {subtotal > 0 ? formatMoney(subtotal, settings.currency, lang) : t.home.priceSetByStudio}
              </span>
            </div>
            <p className="text-xs text-[#5E4F56] leading-relaxed">{t.cartCheckout.bagNote}</p>
            <button
              type="button"
              onClick={() => onNavigate('checkout')}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#3C3035] hover:bg-[#C97891] text-white text-sm font-semibold py-3.5 rounded-full transition-colors cursor-pointer"
            >
              <span>{t.cartCheckout.continueCheckout}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export interface ConfirmedOrderPayload {
  orderCode: string;
  totalAmount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  customerPhone: string;
  customerEmail?: string;
  emailSent?: boolean;
  codAdvancePercent?: number;
  codAdvanceAmount?: number;
  codRemainingAmount?: number;
  codAdvanceChannel?: string;
}

export function CheckoutPage({
  items,
  settings,
  health,
  memberUser,
  memberProfile,
  accessToken,
  memberCoupons = [],
  preselectedCouponCode,
  onAuthChanged,
  onNavigate,
  onOrderConfirmed,
}: {
  items: CartItem[];
  settings: SiteSettings;
  health: HealthStatus;
  memberUser?: { id: string; email: string; fullName?: string } | null;
  memberProfile?: UserProfile | null;
  accessToken?: string;
  memberCoupons?: UserCouponItem[];
  preselectedCouponCode?: string;
  onAuthChanged?: () => Promise<void>;
  onNavigate: (route: PageRoute) => void;
  onOrderConfirmed: (payload: ConfirmedOrderPayload) => void;
}) {
  const { lang, t } = useLanguage();
  const [idempotencyKey] = useState(() => `bm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

  // Member Auth Gate State (required before ordering)
  const [gateMode, setGateMode] = useState<'login' | 'register'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authFullName, setAuthFullName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authAddress, setAuthAddress] = useState('');
  const [authDistrict, setAuthDistrict] = useState('Dhaka');
  const [authArea, setAuthArea] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authErr, setAuthErr] = useState('');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [email, setEmail] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [area, setArea] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<'inside' | 'outside'>('inside');
  const [customerNotes, setCustomerNotes] = useState('');

  const [couponCode, setCouponCode] = useState(preselectedCouponCode || '');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bKash');
  const [codAdvanceChannel, setCodAdvanceChannel] = useState<'bKash' | 'Nagad'>('bKash');
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [proofPath, setProofPath] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);

  const [courierAck, setCourierAck] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!memberProfile) return;
    setFullName((prev) => prev || memberProfile.full_name || '');
    setPhone((prev) => prev || memberProfile.phone || '');
    setAltPhone((prev) => prev || memberProfile.alt_phone || '');
    setEmail((prev) => prev || memberProfile.email || '');
    setFullAddress((prev) => prev || memberProfile.full_address || '');
    setDistrict((prev) => (prev === 'Dhaka' && memberProfile.district ? memberProfile.district : prev || memberProfile.district || 'Dhaka'));
    setArea((prev) => prev || memberProfile.area || '');
    setPostalCode((prev) => prev || memberProfile.postal_code || '');
  }, [memberProfile]);

  useEffect(() => {
    if (preselectedCouponCode) {
      setCouponCode(preselectedCouponCode);
    }
  }, [preselectedCouponCode]);

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    [items]
  );
  const embroideryTotal = useMemo(
    () => items.reduce((sum, i) => sum + (i.includeEmbroidery ? i.embroideryFee : 0) * i.quantity, 0),
    [items]
  );
  const deliveryCharge =
    deliveryZone === 'outside'
      ? Number(settings.delivery_charge_outside || 0)
      : Number(settings.delivery_charge_inside || 0);
  const grandTotal = Math.max(0, subtotal + embroideryTotal + deliveryCharge - couponDiscount);
  const codAdvancePercent = getCodAdvancePercent(settings);
  const requiresCodAdvance = paymentMethod === 'Cash on Delivery' && codAdvancePercent > 0 && grandTotal > 0;
  const codAdvanceAmount = requiresCodAdvance ? Math.round((grandTotal * codAdvancePercent) / 100) : 0;
  const codRemainingAmount = Math.max(0, grandTotal - codAdvanceAmount);

  const activeMemberCoupons = useMemo(() => {
    const now = Date.now();
    return memberCoupons.filter((c) => {
      const notExpired = !c.expires_at || new Date(c.expires_at).getTime() >= now;
      const hasUses = Number(c.used_count || 0) < Number(c.max_uses || 1);
      return c.is_active && notExpired && hasUses;
    });
  }, [memberCoupons]);

  const applyCouponCode = async (rawCode: string) => {
    const clean = rawCode.trim();
    setCouponMessage('');
    if (!clean) return;
    if (!health.configured) {
      setCouponMessage(lang === 'bn' ? 'এই মুহূর্তে কুপন যাচাই করা যাচ্ছে না।' : 'Coupon validation is temporarily unavailable.');
      return;
    }
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers,
        body: JSON.stringify({ code: clean, subtotal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid coupon.');
      setCouponCode(data.code || clean);
      setCouponDiscount(Number(data.discountAmount || 0));
      setCouponMessage(
        lang === 'bn'
          ? `${data.code} প্রয়োগ হয়েছে: -${formatMoney(data.discountAmount, settings.currency, lang)}`
          : `Applied ${data.code}: -${formatMoney(data.discountAmount, settings.currency, lang)}`
      );
    } catch (err) {
      setCouponDiscount(0);
      setCouponMessage((err as Error).message);
    }
  };

  const handleApplyCoupon = () => applyCouponCode(couponCode);

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!health.configured) {
      setError(lang === 'bn' ? 'স্ক্রিনশট আপলোড সাময়িকভাবে বন্ধ আছে। অনুগ্রহ করে ট্রানজেকশন আইডি লিখুন।' : 'Screenshot upload is temporarily unavailable. Please enter your Transaction ID instead.');
      return;
    }
    setUploadingProof(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/uploads/payment-proof', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Proof upload failed.');
      setProofPath(data.path);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploadingProof(false);
    }
  };

  const handleGateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErr('');
    const sb = getBrowserSupabase();
    if (!sb) {
      setAuthErr('Member authentication is unavailable.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const { error: signErr } = await sb.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });
      if (signErr) throw new Error(signErr.message);
      setAuthPassword('');
      if (onAuthChanged) await onAuthChanged();
    } catch (err) {
      setAuthErr((err as Error).message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleGateRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErr('');
    const sb = getBrowserSupabase();
    if (!sb) {
      setAuthErr('Member authentication is unavailable.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: authFullName.trim(),
          phone: authPhone.trim(),
          email: authEmail.trim(),
          password: authPassword,
          fullAddress: authAddress.trim(),
          district: authDistrict.trim() || 'Dhaka',
          area: authArea.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create account.');

      const { error: signErr } = await sb.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });
      if (signErr) throw new Error(signErr.message);
      setAuthPassword('');
      if (onAuthChanged) await onAuthChanged();
    } catch (err) {
      setAuthErr((err as Error).message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!health.configured) {
      setError(t.cartCheckout.setupRequiredDesc);
      return;
    }
    if (!memberUser || !accessToken) {
      setError(t.account.checkoutAuthDesc);
      return;
    }
    if (!courierAck || !termsAccepted) {
      setError(lang === 'bn' ? 'দয়া করে পোশাক পাঠানো এবং শর্তাবলী উভয়টি স্বীকার করুন।' : 'Please acknowledge both the baby clothes mailing requirement and terms.');
      return;
    }

    setSubmitting(true);
    try {
      const firstCustom = items.find((i) => i.customDesign)?.customDesign || null;
      const orderHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) orderHeaders.Authorization = `Bearer ${accessToken}`;
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: orderHeaders,
        body: JSON.stringify({
          idempotencyKey,
          customer: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            alt_phone: altPhone.trim(),
            email: email.trim(),
            full_address: fullAddress.trim(),
            district: district.trim(),
            area: area.trim(),
            postal_code: postalCode.trim(),
          },
          items: items.map((i) => ({
            blanketSizeId: i.blanketSizeId,
            quantity: i.quantity,
            includeEmbroidery: i.includeEmbroidery,
          })),
          customDesign: firstCustom,
          payment: {
            paymentMethod,
            codAdvanceChannel: requiresCodAdvance ? codAdvanceChannel : undefined,
            senderNumber: senderNumber.trim(),
            transactionId: transactionId.trim(),
            proofPath,
          },
          deliveryZone,
          couponCode: couponDiscount > 0 ? couponCode.trim() : null,
          customerNotes: customerNotes.trim(),
          courierInstructionsAck: courierAck,
          termsAccepted,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not place order.');

      onOrderConfirmed({
        orderCode: data.order_code,
        totalAmount: Number(data.total_amount ?? grandTotal),
        currency: data.currency || settings.currency,
        paymentMethod,
        paymentStatus: transactionId.trim() || proofPath ? 'Pending Verification' : 'Unpaid',
        customerPhone: phone.trim(),
        customerEmail: email.trim(),
        emailSent: Boolean(data.email_sent),
        codAdvancePercent: Number(data.cod_advance_percent || (requiresCodAdvance ? codAdvancePercent : 0)),
        codAdvanceAmount: Number(data.cod_advance_amount || codAdvanceAmount),
        codRemainingAmount: Number(data.cod_remaining_amount ?? codRemainingAmount),
        codAdvanceChannel: data.cod_advance_channel || (requiresCodAdvance ? codAdvanceChannel : undefined),
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#3C3035]">{t.cartCheckout.emptyTitle}</h1>
        <button
          type="button"
          onClick={() => onNavigate('shop')}
          className="px-6 py-3 rounded-full bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold cursor-pointer"
        >
          {t.cartCheckout.browseBtn}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16">
      <div className="mb-10">
        <p className="text-xs font-semibold text-[#C97891] mb-2">{t.cartCheckout.checkoutKicker}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
          {t.cartCheckout.checkoutHeading}
        </h1>
      </div>

      {!health.configured && (
        <div className="mb-8 bg-[#F7DDE5] border border-[#C97891]/40 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#C97891] shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold text-[#3C3035]">{t.cartCheckout.setupRequiredTitle}</p>
              <p className="text-[#3C3035]/80 mt-0.5">{t.cartCheckout.setupRequiredDesc}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="px-5 py-2.5 rounded-full bg-[#3C3035] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.cartCheckout.openSetup}
          </button>
        </div>
      )}

      {!memberUser ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#F7DDE5] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 text-[#C97891]" />
              </div>
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#3C3035]">
                  {t.account.checkoutAuthTitle}
                </h2>
                <p className="text-xs text-[#5E4F56] mt-1 leading-relaxed">
                  {t.account.checkoutAuthDesc}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 p-1 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl gap-1">
              <button
                type="button"
                onClick={() => {
                  setGateMode('register');
                  setAuthErr('');
                }}
                className={`py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  gateMode === 'register' ? 'bg-white text-[#3C3035] shadow-sm' : 'text-[#5E4F56] hover:text-[#3C3035]'
                }`}
              >
                {t.account.registerTab}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGateMode('login');
                  setAuthErr('');
                }}
                className={`py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  gateMode === 'login' ? 'bg-white text-[#3C3035] shadow-sm' : 'text-[#5E4F56] hover:text-[#3C3035]'
                }`}
              >
                {t.account.signInTab}
              </button>
            </div>

            {gateMode === 'login' ? (
              <form onSubmit={handleGateLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.account.emailLabel}</label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.account.passwordLabel}</label>
                  <input
                    type="password"
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                  />
                </div>
                {authErr && (
                  <div className="p-3 rounded-xl bg-[#F7DDE5] border border-[#C97891] text-xs text-[#3C3035]">
                    {authErr}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={authSubmitting || !health.configured}
                  className="w-full py-3.5 rounded-full bg-[#3C3035] hover:bg-[#C97891] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {authSubmitting ? t.account.signingIn : t.account.signInBtn}
                </button>
              </form>
            ) : (
              <form onSubmit={handleGateRegister} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.account.fullNameLabel}</label>
                    <input
                      type="text"
                      required
                      value={authFullName}
                      onChange={(e) => setAuthFullName(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.account.phoneLabel}</label>
                    <input
                      type="tel"
                      required
                      value={authPhone}
                      onChange={(e) => setAuthPhone(e.target.value)}
                      placeholder="+880 1XXX-XXXXXX"
                      className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.account.emailLabel}</label>
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.account.passwordLabel}</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder={t.account.passwordHint}
                      className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.account.addressLabel}</label>
                  <input
                    type="text"
                    value={authAddress}
                    onChange={(e) => setAuthAddress(e.target.value)}
                    placeholder={t.cartCheckout.addressPlaceholder}
                    className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.account.districtLabel}</label>
                    <input
                      type="text"
                      value={authDistrict}
                      onChange={(e) => setAuthDistrict(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.account.areaLabel}</label>
                    <input
                      type="text"
                      value={authArea}
                      onChange={(e) => setAuthArea(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                    />
                  </div>
                </div>
                {authErr && (
                  <div className="p-3 rounded-xl bg-[#F7DDE5] border border-[#C97891] text-xs text-[#3C3035]">
                    {authErr}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={authSubmitting || !health.configured}
                  className="w-full py-3.5 rounded-full bg-[#3C3035] hover:bg-[#C97891] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {authSubmitting ? t.account.registering : t.account.registerBtn}
                </button>
              </form>
            )}
          </div>

          <aside className="lg:col-span-5 bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.cartCheckout.orderReview}</h2>
            <div className="space-y-3 border-b border-[#F0DDE3] pb-4">
              {items.map((item) => (
                <div key={item.cartItemId} className="flex justify-between text-sm gap-3">
                  <div>
                    <p className="font-medium text-[#3C3035]">
                      {item.productTitle} × {item.quantity}
                    </p>
                    <p className="text-xs text-[#5E4F56]">
                      {item.sizeLabel} ({item.dimensions})
                    </p>
                  </div>
                  <span className="font-semibold text-[#3C3035] tabular-nums shrink-0">
                    {formatMoney(
                      (item.unitPrice + (item.includeEmbroidery ? item.embroideryFee : 0)) * item.quantity,
                      settings.currency,
                      lang
                    )}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#5E4F56]">{t.cartCheckout.subtotal}</span>
              <span className="font-semibold text-[#3C3035] tabular-nums">
                {formatMoney(subtotal + embroideryTotal, settings.currency, lang)}
              </span>
            </div>
          </aside>
        </div>
      ) : (
      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.cartCheckout.sec1}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.cartCheckout.fullName}</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.cartCheckout.mobile}</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 1XXX-XXXXXX"
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.cartCheckout.altPhone}</label>
                <input
                  type="tel"
                  value={altPhone}
                  onChange={(e) => setAltPhone(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.cartCheckout.email}</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
                <p className="text-[11px] text-[#5E4F56] mt-1">{t.cartCheckout.emailHint}</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.cartCheckout.address}</label>
              <input
                type="text"
                required
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder={t.cartCheckout.addressPlaceholder}
                className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.cartCheckout.district}</label>
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.cartCheckout.area}</label>
                <input
                  type="text"
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.cartCheckout.postal}</label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeliveryZone('inside')}
                className={`p-3.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                  deliveryZone === 'inside'
                    ? 'bg-[#FFF8FA] border-[#C97891] font-semibold text-[#3C3035]'
                    : 'border-[#F0DDE3] text-[#5E4F56]'
                }`}
              >
                <div>{t.cartCheckout.insideCity}</div>
                <div className="font-mono mt-1 text-[#C97891]">
                  {formatMoney(settings.delivery_charge_inside, settings.currency, lang)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setDeliveryZone('outside')}
                className={`p-3.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                  deliveryZone === 'outside'
                    ? 'bg-[#FFF8FA] border-[#C97891] font-semibold text-[#3C3035]'
                    : 'border-[#F0DDE3] text-[#5E4F56]'
                }`}
              >
                <div>{t.cartCheckout.outsideCity}</div>
                <div className="font-mono mt-1 text-[#C97891]">
                  {formatMoney(settings.delivery_charge_outside, settings.currency, lang)}
                </div>
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.cartCheckout.sec2}</h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['bKash', 'Nagad', 'Bank Transfer', 'Cash on Delivery'] as PaymentMethod[]).map((method) => {
                const selected = paymentMethod === method;
                const activeClasses =
                  method === 'bKash'
                    ? 'bg-[#FDF2F7] border-[#E2136E] text-[#E2136E]'
                    : method === 'Nagad'
                      ? 'bg-[#FFF6F2] border-[#ED1C24] text-[#D8232A]'
                      : 'bg-[#F7DDE5] border-[#C97891] text-[#3C3035]';
                const subTag =
                  method === 'Cash on Delivery'
                    ? lang === 'bn'
                      ? `${codAdvancePercent}% অগ্রিম`
                      : `${codAdvancePercent}% Advance`
                    : lang === 'bn'
                      ? '১০০% সম্পূর্ণ পেমেন্ট'
                      : '100% Full Payment';
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-2.5 px-3 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                      selected
                        ? activeClasses
                        : 'bg-[#FFF8FA] border-[#F0DDE3] text-[#5E4F56] hover:border-[#E8A6B7]'
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight">{method}</div>
                    <div className="text-[10px] opacity-85 mt-0.5 font-medium">{subTag}</div>
                  </button>
                );
              })}
            </div>

            {/* Clear Bangla Note explaining Full Payment vs 50% COD Advance */}
            <div className="rounded-xl bg-[#FFF8FA] border border-[#E8A6B7] p-4 text-xs leading-relaxed text-[#3C3035] space-y-1">
              <p className="font-bold text-[#C97891]">
                {lang === 'bn' ? 'গুরুত্বপূর্ণ পেমেন্ট নোট:' : 'Payment Policy Note (বাংলা নোট):'}
              </p>
              <p>
                সরাসরি <strong>bKash</strong> বা <strong>Nagad</strong> সিলেক্ট করলে মোট বিলের{' '}
                <strong>সম্পূর্ণ ১০০% টাকা</strong> অগ্রিম পাঠাতে হবে। আর{' '}
                <strong>Cash on Delivery (COD)</strong> সিলেক্ট করলে অর্ডার কনফার্ম করতে{' '}
                <strong>{codAdvancePercent}% অগ্রিম</strong> (bKash বা Nagad-এ) পাঠিয়ে বাকি{' '}
                <strong>{100 - codAdvancePercent}%</strong> ডেলিভারির সময় পরিশোধ করতে হবে।
              </p>
            </div>

            {requiresCodAdvance && (
              <div className="rounded-xl bg-[#FFF8FA] border border-[#F0DDE3] p-4 space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-[#C97891]">
                    {t.cartCheckout.codAdvanceNoticeTitle} ({codAdvancePercent}%)
                  </p>
                  <p className="text-[#5E4F56] mt-0.5">{t.cartCheckout.codAdvanceNoticeDesc}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 bg-white border border-[#E8A6B7] rounded-xl p-3">
                  <div>
                    <p className="text-[11px] text-[#5E4F56]">
                      {t.cartCheckout.codAdvanceNow} ({codAdvancePercent}%)
                    </p>
                    <p className="font-semibold text-sm text-[#C97891] tabular-nums">
                      {formatMoney(codAdvanceAmount, settings.currency, lang)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#5E4F56]">{t.cartCheckout.codDueOnDelivery}</p>
                    <p className="font-semibold text-sm text-[#3C3035] tabular-nums">
                      {formatMoney(codRemainingAmount, settings.currency, lang)}
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="font-semibold text-[#3C3035]">{t.cartCheckout.codAdvanceChannel}</p>
                  <div className="flex gap-2">
                    {(['bKash', 'Nagad'] as const).map((ch) => {
                      const active = codAdvanceChannel === ch;
                      const styleCls =
                        ch === 'bKash'
                          ? active
                            ? 'bg-[#E2136E] border-[#E2136E] text-white'
                            : 'bg-white border-[#E2136E]/40 text-[#E2136E]'
                          : active
                            ? 'bg-[#ED1C24] border-[#ED1C24] text-white'
                            : 'bg-white border-[#ED1C24]/40 text-[#D8232A]';
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setCodAdvanceChannel(ch)}
                          className={`px-4 py-1.5 rounded-full border text-xs font-bold cursor-pointer ${styleCls}`}
                        >
                          {ch}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <MobileWalletPaymentBox
              settings={settings}
              totalAmount={grandTotal}
              currency={settings.currency}
              channel={paymentMethod === 'Cash on Delivery' ? codAdvanceChannel : paymentMethod}
              isCodAdvance={requiresCodAdvance}
              codAdvancePercent={codAdvancePercent}
              payableAmount={requiresCodAdvance ? codAdvanceAmount : grandTotal}
              remainingAmount={requiresCodAdvance ? codRemainingAmount : 0}
              interactive={false}
            />

            {(paymentMethod !== 'Cash on Delivery' || requiresCodAdvance) && (
              <div className="space-y-4 pt-1">
                <p className="text-xs text-[#5E4F56]">
                  {lang === 'bn'
                    ? 'আপনি এখনই ট্রানজেকশন আইডি ও স্ক্রিনশট দিতে পারেন অথবা অর্ডার সাবমিট করার সাথে সাথেই পরবর্তী পেজে জমা দিতে পারবেন।'
                    : 'Optional now: fill in your Sender Number & TrxID below, or submit your order first and pay immediately on the confirmation screen.'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                      {t.cartCheckout.senderAcc}
                    </label>
                    <input
                      type="text"
                      value={senderNumber}
                      onChange={(e) => setSenderNumber(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                      {t.cartCheckout.trxId}
                    </label>
                    <input
                      type="text"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="e.g. 9HG42KL8M"
                      className="w-full px-4 py-2.5 text-sm font-mono uppercase bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-dashed border-[#E8A6B7] bg-[#FFF8FA]">
                  <div className="text-xs text-[#5E4F56]">
                    <p className="font-semibold text-[#3C3035]">{t.cartCheckout.proofLabel}</p>
                    <p>{t.cartCheckout.proofSub}</p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#F0DDE3] text-xs font-semibold text-[#3C3035] cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#C97891]" />
                    <span>
                      {uploadingProof
                        ? t.cartCheckout.uploading
                        : proofPath
                          ? t.cartCheckout.proofUploaded
                          : t.cartCheckout.uploadProof}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleProofUpload}
                      disabled={uploadingProof}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.cartCheckout.orderNotes}</label>
              <textarea
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
              />
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.cartCheckout.orderReview}</h2>

          <div className="space-y-3 border-b border-[#F0DDE3] pb-4">
            {items.map((item) => (
              <div key={item.cartItemId} className="flex justify-between text-sm gap-3">
                <div>
                  <p className="font-medium text-[#3C3035]">
                    {item.productTitle} × {item.quantity}
                  </p>
                  <p className="text-xs text-[#5E4F56]">
                    {item.sizeLabel} ({item.dimensions})
                  </p>
                </div>
                <span className="font-semibold text-[#3C3035] tabular-nums shrink-0">
                  {formatMoney(
                    (item.unitPrice + (item.includeEmbroidery ? item.embroideryFee : 0)) * item.quantity,
                    settings.currency,
                    lang
                  )}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder={t.cartCheckout.couponPlaceholder}
                className="flex-1 px-3.5 py-2 text-xs bg-[#FFF8FA] border border-[#F0DDE3] rounded-full focus:outline-none focus:border-[#C97891]"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-4 py-2 rounded-full bg-[#F7DDE5] text-[#3C3035] text-xs font-semibold cursor-pointer"
              >
                {t.cartCheckout.apply}
              </button>
            </div>
            {couponMessage && <p className="text-xs text-[#C97891]">{couponMessage}</p>}
            {activeMemberCoupons.length > 0 && (
              <div className="rounded-xl bg-[#FFF8FA] border border-[#F0DDE3] p-3 space-y-2">
                <p className="text-[11px] font-semibold text-[#5E4F56] flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5 text-[#C97891]" />
                  {t.coupons.walletHeading}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeMemberCoupons.slice(0, 4).map((c) => {
                    const valueText =
                      c.discount_type === 'percentage'
                        ? `${c.discount_value}%`
                        : formatMoney(Number(c.discount_value), settings.currency, lang);
                    const selected = couponCode.toUpperCase() === c.code.toUpperCase() && couponDiscount > 0;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setCouponCode(c.code);
                          applyCouponCode(c.code);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-mono border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#3C3035] text-white border-[#3C3035]'
                            : 'bg-white text-[#3C3035] border-[#E8A6B7] hover:bg-[#F7DDE5]'
                        }`}
                      >
                        {c.code} · −{valueText}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2 text-sm pt-2 border-t border-[#F0DDE3]">
            <div className="flex justify-between">
              <span className="text-[#5E4F56]">{t.cartCheckout.blanketSubtotal}</span>
              <span className="tabular-nums font-medium">{formatMoney(subtotal, settings.currency, lang)}</span>
            </div>
            {embroideryTotal > 0 && (
              <div className="flex justify-between">
                <span className="text-[#5E4F56]">{t.cartCheckout.embroideryCustom}</span>
                <span className="tabular-nums font-medium">{formatMoney(embroideryTotal, settings.currency, lang)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#5E4F56]">{t.cartCheckout.deliveryCharge}</span>
              <span className="tabular-nums font-medium">{formatMoney(deliveryCharge, settings.currency, lang)}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-[#C97891]">
                <span>{t.cartCheckout.couponDiscount}</span>
                <span className="tabular-nums">− {formatMoney(couponDiscount, settings.currency, lang)}</span>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t border-[#F0DDE3] text-base">
              <span className="font-semibold text-[#3C3035]">{t.cartCheckout.totalPayable}</span>
              <span className="font-semibold text-[#C97891] tabular-nums">
                {grandTotal > 0 ? formatMoney(grandTotal, settings.currency, lang) : t.home.priceSetByStudio}
              </span>
            </div>
            {requiresCodAdvance && (
              <div className="pt-2 space-y-1.5 text-xs border-t border-dashed border-[#F0DDE3]">
                <div className="flex justify-between text-[#C97891] font-semibold">
                  <span>{t.cartCheckout.codAdvanceNow} ({codAdvancePercent}% · {codAdvanceChannel})</span>
                  <span className="tabular-nums">{formatMoney(codAdvanceAmount, settings.currency, lang)}</span>
                </div>
                <div className="flex justify-between text-[#5E4F56]">
                  <span>{t.cartCheckout.codDueOnDelivery}</span>
                  <span className="tabular-nums font-medium">{formatMoney(codRemainingAmount, settings.currency, lang)}</span>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#FFF8FA] border border-[#F0DDE3] p-4 text-xs space-y-1">
            <p className="font-semibold text-[#3C3035] flex items-center gap-1.5">
              <Package className="w-4 h-4 text-[#C97891]" />
              {t.cartCheckout.courierTo}
            </p>
            <p className="text-[#5E4F56]">
              {settings.courier_recipient_name} · {settings.courier_address}
            </p>
          </div>

          <div className="space-y-3 text-xs text-[#3C3035]">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={courierAck}
                onChange={(e) => setCourierAck(e.target.checked)}
                className="mt-0.5 accent-[#C97891]"
              />
              <span>{t.cartCheckout.ackClothes}</span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 accent-[#C97891]"
              />
              <span>{t.cartCheckout.ackTerms}</span>
            </label>
          </div>

          {error && (
            <div className="rounded-xl bg-[#F7DDE5] border border-[#C97891] p-3.5 text-xs text-[#3C3035]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !health.configured}
            className="w-full bg-[#3C3035] hover:bg-[#C97891] disabled:opacity-50 text-white font-semibold text-sm py-3.5 rounded-full transition-colors cursor-pointer"
          >
            {submitting ? t.cartCheckout.creatingOrder : t.cartCheckout.placeOrder}
          </button>
        </aside>
      </form>
      )}
    </div>
  );
}

export function OrderConfirmationPage({
  confirmation,
  settings,
  isMember,
  onNavigate,
}: {
  confirmation: ConfirmedOrderPayload | null;
  settings: SiteSettings;
  isMember?: boolean;
  onNavigate: (route: PageRoute) => void;
}) {
  const { lang, t, translateStatus } = useLanguage();
  const [payStatus, setPayStatus] = useState(confirmation?.paymentStatus || 'Unpaid');
  const [selectedChannel, setSelectedChannel] = useState<PaymentMethod>(() => {
    if (confirmation?.codAdvanceChannel === 'Nagad') return 'Nagad';
    if (confirmation?.paymentMethod === 'Nagad') return 'Nagad';
    if (confirmation?.paymentMethod === 'Bank Transfer') return 'Bank Transfer';
    return 'bKash';
  });

  useEffect(() => {
    if (!confirmation) return;
    setPayStatus(confirmation.paymentStatus || 'Unpaid');
    if (confirmation.codAdvanceChannel === 'Nagad' || confirmation.paymentMethod === 'Nagad') {
      setSelectedChannel('Nagad');
    } else if (confirmation.paymentMethod === 'Bank Transfer') {
      setSelectedChannel('Bank Transfer');
    } else {
      setSelectedChannel('bKash');
    }
  }, [confirmation]);

  if (!confirmation) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#3C3035]">{t.track.heading}</h1>
        <button
          type="button"
          onClick={() => onNavigate('track-order')}
          className="px-6 py-3 rounded-full bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold cursor-pointer"
        >
          {t.nav.trackOrder}
        </button>
      </div>
    );
  }

  const isCodOrder = confirmation.paymentMethod === 'Cash on Delivery';
  const codPct = confirmation.codAdvancePercent || getCodAdvancePercent(settings);
  const codPayNow =
    isCodOrder && Number(confirmation.codAdvanceAmount || 0) > 0
      ? Number(confirmation.codAdvanceAmount)
      : isCodOrder && codPct > 0
        ? Math.round((confirmation.totalAmount * codPct) / 100)
        : confirmation.totalAmount;
  const codRemaining = Math.max(0, confirmation.totalAmount - codPayNow);
  const needsPaymentSubmission = payStatus === 'Unpaid' || payStatus === 'Rejected';

  return (
    <div className="max-w-3xl mx-auto px-6 sm:px-8 py-14 sm:py-18">
      <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-10 space-y-7">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-full bg-[#F7DDE5] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-[#C97891]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#C97891]">{t.cartCheckout.confirmBadge}</p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3C3035] mt-1">
              {t.cartCheckout.confirmHeading}
            </h1>
          </div>
        </div>

        <div className="bg-[#FFF8FA] border border-[#F0DDE3] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-xs text-[#5E4F56]">{t.cartCheckout.uniqueOrderId}</p>
            <p className="font-mono font-semibold text-lg text-[#3C3035] mt-0.5">{confirmation.orderCode}</p>
          </div>
          <div>
            <p className="text-xs text-[#5E4F56]">{t.cartCheckout.orderTotal}</p>
            <p className="font-semibold text-lg text-[#C97891] tabular-nums mt-0.5">
              {formatMoney(confirmation.totalAmount, confirmation.currency, lang)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5E4F56]">{t.cartCheckout.paymentStatus}</p>
            <p className="font-semibold text-[#3C3035] mt-0.5">{translateStatus(payStatus)}</p>
          </div>
        </div>

        {needsPaymentSubmission ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold text-[#3C3035]">
                {isCodOrder
                  ? lang === 'bn'
                    ? `এখনই ${codPct}% অগ্রিম পেমেন্ট সম্পন্ন করুন`
                    : `Complete Your ${codPct}% COD Advance Payment`
                  : lang === 'bn'
                    ? 'এখনই আপনার পেমেন্ট সম্পন্ন করে TrxID ও স্ক্রিনশট দিন'
                    : 'Complete Payment & Submit TrxID / Proof'}
              </h2>
              <p className="text-xs text-[#5E4F56]">
                {lang === 'bn'
                  ? 'টাকা পাঠিয়ে নিচে প্রেরকের নম্বর, TrxID এবং পেমেন্ট স্ক্রিনশট দিলে তা আপনার অর্ডার হিস্টোরিতে সংরক্ষিত হবে।'
                  : 'Send money to the Personal number below and enter your Sender Number, TrxID & proof image to save it with your order.'}
              </p>
            </div>
            <MobileWalletPaymentBox
              settings={settings}
              orderCode={confirmation.orderCode}
              customerPhone={confirmation.customerPhone}
              totalAmount={confirmation.totalAmount}
              currency={confirmation.currency}
              channel={selectedChannel}
              onChannelChange={setSelectedChannel}
              allowedChannels={isCodOrder ? ['bKash', 'Nagad'] : ['bKash', 'Nagad', 'Bank Transfer']}
              isCodAdvance={isCodOrder && codPct > 0}
              codAdvancePercent={codPct}
              payableAmount={isCodOrder ? codPayNow : confirmation.totalAmount}
              remainingAmount={isCodOrder ? codRemaining : 0}
              interactive={true}
              onPaymentSubmitted={(res) => {
                setPayStatus(res.paymentStatus || 'Pending Verification');
              }}
            />
          </div>
        ) : (
          <div className="rounded-xl bg-[#FFF8FA] border border-[#E8A6B7] px-5 py-4 text-xs text-[#3C3035] flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#C97891] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                {lang === 'bn'
                  ? 'আপনার পেমেন্ট তথ্য সংরক্ষিত হয়েছে (যাচাইয়ের অপেক্ষায়)।'
                  : 'Your payment reference & proof are saved with this order (Pending Admin Verification).'}
              </p>
              <p className="text-[#5E4F56]">
                {lang === 'bn'
                  ? 'অ্যাডমিন পেমেন্ট অনুমোদন করলে অর্ডার ইতিহাসে পেমেন্ট ও কাজের সর্বশেষ অবস্থা দেখা যাবে।'
                  : 'Once approved by Studio Admin, your Order History will show Payment Approved along with your live order stage.'}
              </p>
            </div>
          </div>
        )}

        {confirmation.emailSent && confirmation.customerEmail && (
          <div className="rounded-xl bg-[#FFF8FA] border border-[#E8A6B7] px-4 py-3 text-xs text-[#3C3035] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#C97891] shrink-0" />
            <span>
              {t.cartCheckout.emailSentNotice}{' '}
              <strong className="font-mono">{confirmation.customerEmail}</strong>
            </span>
          </div>
        )}

        <div className="space-y-3 text-sm">
          <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.cartCheckout.nextStepTitle}</h2>
          <p className="text-[#5E4F56] leading-relaxed">
            {t.cartCheckout.nextStepDesc} (<strong className="font-mono text-[#3C3035]">{confirmation.orderCode}</strong>)
          </p>
          <div className="bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl p-4 space-y-1 text-xs">
            <p className="font-semibold text-[#3C3035]">{settings.courier_recipient_name}</p>
            <p className="text-[#5E4F56]">{settings.courier_address}</p>
            {settings.courier_phone && <p className="font-mono text-[#3C3035]">{settings.courier_phone}</p>}
            <p className="text-[#5E4F56] pt-2">{settings.courier_instructions}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate(isMember ? 'order-history' : 'track-order')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isMember ? t.nav.orderHistory : t.cartCheckout.trackAndCourierCta}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-6 py-3 rounded-full bg-[#F7DDE5] text-[#3C3035] text-xs font-semibold cursor-pointer"
          >
            {t.cartCheckout.returnHome}
          </button>
        </div>
      </div>
    </div>
  );
}
