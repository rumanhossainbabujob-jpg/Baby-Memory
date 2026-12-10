import { useCallback, useEffect, useRef, useState } from 'react';
import { Search, CheckCircle2, Truck, AlertCircle, Upload } from 'lucide-react';
import type { HealthStatus, PageRoute, PaymentMethod, SiteSettings, TrackedOrder } from '../types';
import { ORDER_TIMELINE_STEPS, formatMoney } from '../data/editorialDefaults';
import { useLanguage } from '../i18n/LanguageContext';

export function TrackOrderPage({
  settings,
  health,
  initialOrderCode = '',
  initialPhone = '',
  onNavigate,
}: {
  settings: SiteSettings;
  health: HealthStatus;
  initialOrderCode?: string;
  initialPhone?: string;
  onNavigate: (route: PageRoute) => void;
}) {
  const { lang, t, translateStatus } = useLanguage();
  const [orderCode, setOrderCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('orderId') || initialOrderCode;
  });
  const [phone, setPhone] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('phone') || initialPhone;
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);
  const didAutoTrackRef = useRef(false);

  const [courierCompany, setCourierCompany] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [clothesQty, setClothesQty] = useState('');
  const [courierNotes, setCourierNotes] = useState('');
  const [courierSaving, setCourierSaving] = useState(false);
  const [courierMessage, setCourierMessage] = useState('');

  const [payMethod, setPayMethod] = useState<PaymentMethod>('bKash');
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [proofPath, setProofPath] = useState('');
  const [paySaving, setPaySaving] = useState(false);
  const [payMessage, setPayMessage] = useState('');

  const fetchTrackedOrder = useCallback(async (overrideCode?: string, overridePhone?: string) => {
    const targetCode = (overrideCode ?? orderCode).trim();
    const targetPhone = (overridePhone ?? phone).trim();
    if (!targetCode || !targetPhone) return;

    setError('');
    if (!health.configured) {
      setError(
        lang === 'bn'
          ? 'লাইভ অর্ডার ট্র্যাকিং সাময়িকভাবে বন্ধ আছে। সাহায্যের জন্য আমাদের স্টুডিওতে যোগাযোগ করুন।'
          : 'Live order tracking is temporarily unavailable. Please contact our studio for an update.'
      );
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode: targetCode, phone: targetPhone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not locate order.');
      setTracked(data);
    } catch (err) {
      setTracked(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [health.configured, lang, orderCode, phone]);

  useEffect(() => {
    if (didAutoTrackRef.current || !health.configured) return;
    const params = new URLSearchParams(window.location.search);
    const qOrder = params.get('orderId');
    const qPhone = params.get('phone');
    if (qOrder && qPhone) {
      didAutoTrackRef.current = true;
      fetchTrackedOrder(qOrder, qPhone);
    }
  }, [health.configured, fetchTrackedOrder]);

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTrackedOrder();
  };

  const handleCourierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCourierMessage('');
    setCourierSaving(true);
    try {
      const res = await fetch('/api/orders/submit-courier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode: tracked?.order_code || orderCode,
          phone,
          courierCompany,
          trackingNumber,
          clothesQty: Number(clothesQty) || 0,
          notes: courierNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save courier details.');
      setCourierMessage(
        lang === 'bn'
          ? 'কুরিয়ার ট্র্যাকিং সংরক্ষিত হয়েছে। পোশাক পৌঁছানোর পর স্টুডিও তা পরীক্ষা করে নিশ্চিত করবে।'
          : 'Courier tracking submitted. Baby Memory will inspect and confirm receipt upon arrival.'
      );
      setCourierCompany('');
      setTrackingNumber('');
      await fetchTrackedOrder();
    } catch (err) {
      setCourierMessage((err as Error).message);
    } finally {
      setCourierSaving(false);
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/uploads/payment-proof', { method: 'POST', body: formData });
    const data = await res.json();
    if (res.ok) setProofPath(data.path);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayMessage('');
    setPaySaving(true);
    try {
      const res = await fetch('/api/orders/submit-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode: tracked?.order_code || orderCode,
          phone,
          paymentMethod: payMethod,
          senderNumber,
          transactionId: trxId,
          proofPath,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit payment details.');
      setPayMessage(
        lang === 'bn'
          ? 'পেমেন্ট তথ্য ম্যানুয়াল যাচাইয়ের জন্য জমা হয়েছে।'
          : 'Payment reference submitted for manual Admin verification.'
      );
      await fetchTrackedOrder();
    } catch (err) {
      setPayMessage((err as Error).message);
    } finally {
      setPaySaving(false);
    }
  };

  const currentStepIdx = tracked
    ? ORDER_TIMELINE_STEPS.indexOf(tracked.status as (typeof ORDER_TIMELINE_STEPS)[number])
    : -1;

  return (
    <div className="max-w-5xl mx-auto px-6 sm:px-8 py-12 sm:py-16 space-y-10">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-semibold text-[#C97891]">{t.track.kicker}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
          {t.track.heading}
        </h1>
        <p className="text-sm sm:text-base text-[#5E4F56]">{t.track.subtitle}</p>
      </div>

      {!health.configured && (
        <div className="bg-[#F7DDE5] border border-[#C97891]/40 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#C97891] shrink-0 mt-0.5" />
            <p className="text-sm text-[#3C3035]">{t.setupNotice}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="px-5 py-2.5 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {t.setupGuideBtn}
          </button>
        </div>
      )}

      <form
        onSubmit={handleTrackSubmit}
        className="bg-white border border-[#F0DDE3] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-5">
          <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.track.orderIdLabel}</label>
          <input
            type="text"
            required
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value)}
            placeholder="e.g. BM-8K4P9X2"
            className="w-full px-4 py-2.5 text-sm font-mono uppercase bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
          />
        </div>
        <div className="md:col-span-5">
          <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.track.phoneLabel}</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t.track.phonePlaceholder}
            className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#3C3035] hover:bg-[#C97891] text-white text-sm font-semibold py-2.5 px-5 rounded-xl transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? t.track.checking : t.track.trackBtn}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="bg-[#F7DDE5] border border-[#C97891] rounded-2xl p-4 text-sm text-[#3C3035]">
          {error}
        </div>
      )}

      {tracked && (
        <div className="space-y-8">
          <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#F0DDE3]">
              <div>
                <p className="text-xs text-[#5E4F56]">
                  {t.track.orderFor}: {tracked.customer_first_name} · {tracked.district}
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#3C3035] font-mono">
                  {tracked.order_code}
                </h2>
              </div>
              <div className="text-left sm:text-right text-sm">
                <p className="font-semibold text-[#C97891]">{translateStatus(tracked.status)}</p>
                <p className="text-xs text-[#5E4F56] tabular-nums">
                  {t.track.paymentLabel}: {translateStatus(tracked.payment_status)} ·{' '}
                  {formatMoney(tracked.total_amount, tracked.currency, lang)}
                </p>
              </div>
            </div>

            {tracked.status === 'Cancelled' ? (
              <div className="bg-[#F7DDE5] rounded-xl p-4 text-sm font-medium text-[#3C3035]">
                {translateStatus('Cancelled')}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {ORDER_TIMELINE_STEPS.map((step, idx) => {
                  const completed = idx <= currentStepIdx;
                  const isCurrent = idx === currentStepIdx;
                  return (
                    <div
                      key={step}
                      className={`p-3 rounded-xl border text-xs ${
                        isCurrent
                          ? 'bg-[#F7DDE5] border-[#C97891] text-[#3C3035] font-semibold'
                          : completed
                            ? 'bg-[#FFF8FA] border-[#E8A6B7] text-[#3C3035]'
                            : 'bg-white border-[#F0DDE3] text-[#5E4F56]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-[11px]">{String(idx + 1).padStart(2, '0')}</span>
                        {completed && <CheckCircle2 className="w-3.5 h-3.5 text-[#C97891]" />}
                      </div>
                      <p className="leading-snug">{translateStatus(step)}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-3 pt-4 border-t border-[#F0DDE3]">
              <h3 className="text-sm font-semibold text-[#3C3035]">{t.track.activityTimeline}</h3>
              <div className="space-y-2.5">
                {tracked.timeline.map((ev, i) => (
                  <div
                    key={i}
                    className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1 py-1.5 border-b border-[#F0DDE3]/60 last:border-0"
                  >
                    <div>
                      <span className="font-semibold text-[#3C3035]">{translateStatus(ev.status)}</span>
                      {ev.note && <span className="text-[#5E4F56]"> — {ev.note}</span>}
                    </div>
                    <span className="font-mono tabular-nums text-[#5E4F56] shrink-0">
                      {new Date(ev.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <form
              onSubmit={handleCourierSubmit}
              className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#C97891]" />
                <h3 className="font-display text-2xl font-semibold text-[#3C3035]">
                  {t.track.submitCourierTitle}
                </h3>
              </div>
              <p className="text-xs text-[#5E4F56] leading-relaxed">
                {t.track.mailParcelTo} <strong>{settings.courier_recipient_name}</strong>, {settings.courier_address}. {t.track.studioConfirmNote}
              </p>
              <input
                type="text"
                required
                value={courierCompany}
                onChange={(e) => setCourierCompany(e.target.value)}
                placeholder={t.track.courierCompanyPlaceholder}
                className="w-full px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder={t.track.trackingNumberPlaceholder}
                  className="w-full px-3.5 py-2 text-sm font-mono bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
                <input
                  type="number"
                  min={1}
                  value={clothesQty}
                  onChange={(e) => setClothesQty(e.target.value)}
                  placeholder={t.track.clothesQtyPlaceholder}
                  className="w-full px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <input
                type="text"
                value={courierNotes}
                onChange={(e) => setCourierNotes(e.target.value)}
                placeholder={t.track.courierNotesPlaceholder}
                className="w-full px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
              />
              {courierMessage && <p className="text-xs text-[#C97891]">{courierMessage}</p>}
              <button
                type="submit"
                disabled={courierSaving}
                className="w-full py-2.5 rounded-full bg-[#3C3035] hover:bg-[#C97891] text-white text-xs font-semibold cursor-pointer"
              >
                {courierSaving ? t.track.savingCourier : t.track.saveCourierBtn}
              </button>
            </form>

            <form
              onSubmit={handlePaymentSubmit}
              className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4"
            >
              <h3 className="font-display text-2xl font-semibold text-[#3C3035]">
                {t.track.submitPaymentTitle}
              </h3>
              <p className="text-xs text-[#5E4F56]">
                {t.track.currentPayStatus} <strong className="text-[#3C3035]">{translateStatus(tracked.payment_status)}</strong>. {t.track.manualVerifyNote}
              </p>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
              >
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder={t.track.senderPlaceholder}
                  className="w-full px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
                <input
                  type="text"
                  required
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder={t.track.trxPlaceholder}
                  className="w-full px-3.5 py-2 text-sm font-mono bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl"
                />
              </div>
              <label className="flex items-center justify-between px-3.5 py-2 rounded-xl border border-dashed border-[#E8A6B7] bg-[#FFF8FA] text-xs cursor-pointer">
                <span>{proofPath ? t.track.proofAttached : t.track.attachProof}</span>
                <Upload className="w-4 h-4 text-[#C97891]" />
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleProofUpload} className="hidden" />
              </label>
              {payMessage && <p className="text-xs text-[#C97891]">{payMessage}</p>}
              <button
                type="submit"
                disabled={paySaving}
                className="w-full py-2.5 rounded-full bg-[#E8A6B7] hover:bg-[#C97891] text-[#3C3035] hover:text-white text-xs font-semibold cursor-pointer"
              >
                {paySaving ? t.track.savingCourier : t.track.submitVerifyBtn}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
