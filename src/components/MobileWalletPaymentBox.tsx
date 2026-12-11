import { useState } from 'react';
import { Check, Copy, Upload, Smartphone, Building2, CheckCircle2, Info } from 'lucide-react';
import type { PaymentMethod, SiteSettings } from '../types';
import { formatMoney, getCodAdvancePercent, getPaymentPersonalNumber } from '../data/editorialDefaults';
import { useLanguage } from '../i18n/LanguageContext';

interface MobileWalletPaymentBoxProps {
  settings: SiteSettings;
  orderCode?: string;
  customerPhone?: string;
  totalAmount: number;
  currency?: string;
  channel: PaymentMethod;
  onChannelChange?: (next: PaymentMethod) => void;
  allowedChannels?: PaymentMethod[];
  isCodAdvance?: boolean;
  codAdvancePercent?: number;
  payableAmount?: number;
  remainingAmount?: number;
  interactive?: boolean;
  onPaymentSubmitted?: (result: {
    paymentStatus: string;
    paidAmount: number;
    method: PaymentMethod;
    senderNumber: string;
    transactionId: string;
    proofPath: string;
  }) => void | Promise<void>;
}

export function MobileWalletPaymentBox({
  settings,
  orderCode,
  customerPhone,
  totalAmount,
  currency,
  channel,
  onChannelChange,
  allowedChannels,
  isCodAdvance = false,
  codAdvancePercent,
  payableAmount,
  remainingAmount,
  interactive = false,
  onPaymentSubmitted,
}: MobileWalletPaymentBoxProps) {
  const { lang } = useLanguage();
  const activeCurrency = currency || settings.currency || 'BDT';
  const effectiveCodPct = codAdvancePercent ?? getCodAdvancePercent(settings);
  const dueNow =
    payableAmount != null
      ? payableAmount
      : isCodAdvance && effectiveCodPct > 0
        ? Math.round((totalAmount * effectiveCodPct) / 100)
        : totalAmount;
  const dueLater =
    remainingAmount != null ? remainingAmount : Math.max(0, totalAmount - dueNow);

  const [copiedKey, setCopiedKey] = useState<'number' | 'order' | null>(null);
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [proofPath, setProofPath] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const displayChannel: 'bKash' | 'Nagad' | 'Bank Transfer' =
    channel === 'Nagad' ? 'Nagad' : channel === 'Bank Transfer' ? 'Bank Transfer' : 'bKash';

  const personalNumber =
    displayChannel === 'bKash' || displayChannel === 'Nagad'
      ? getPaymentPersonalNumber(settings, displayChannel)
      : '';

  const instructionText = settings.payment_instructions?.[displayChannel] || '';

  const copyValue = async (text: string, which: 'number' | 'order') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(which);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard fallback not needed
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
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
      setProofPath(data.path || '');
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderCode || !customerPhone) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (!senderNumber.trim() || (!transactionId.trim() && !proofPath)) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে প্রেরকের নম্বর এবং ট্রানজেকশন আইডি (TrxID) অথবা পেমেন্ট স্ক্রিনশট দিন।'
          : 'Please enter your Sender Mobile Number and Transaction ID (or upload a payment proof screenshot).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders/submit-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode,
          phone: customerPhone,
          paymentMethod: displayChannel,
          senderNumber: senderNumber.trim(),
          transactionId: transactionId.trim(),
          proofPath,
          isCodAdvance,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save payment details.');

      setSuccessMsg(
        lang === 'bn'
          ? 'পেমেন্ট তথ্য সফলভাবে জমা হয়েছে এবং আপনার অর্ডার হিস্টোরিতে সংরক্ষিত হয়েছে। অ্যাডমিন যাচাই করার সাথে সাথে আপডেট দেখতে পাবেন।'
          : 'Payment proof & TrxID saved with your order! Admin verification is in progress.'
      );
      if (onPaymentSubmitted) {
        await onPaymentSubmitted({
          paymentStatus: data.payment_status || 'Pending Verification',
          paidAmount: Number(data.paid_amount ?? dueNow),
          method: displayChannel,
          senderNumber: senderNumber.trim(),
          transactionId: transactionId.trim(),
          proofPath,
        });
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const theme =
    displayChannel === 'bKash'
      ? {
          headerBg: 'bg-[#E2136E]',
          softBg: 'bg-[#FDF2F7]',
          border: 'border-[#E2136E]/35',
          accentText: 'text-[#E2136E]',
          badgeBg: 'bg-white/20 text-white',
          btnBg: 'bg-[#E2136E] hover:bg-[#C20E5D] text-white',
          ringFocus: 'focus:border-[#E2136E]',
        }
      : displayChannel === 'Nagad'
        ? {
            headerBg: 'bg-gradient-to-r from-[#ED1C24] to-[#F7941D]',
            softBg: 'bg-[#FFF6F2]',
            border: 'border-[#ED1C24]/35',
            accentText: 'text-[#D8232A]',
            badgeBg: 'bg-white/20 text-white',
            btnBg: 'bg-[#ED1C24] hover:bg-[#C9151C] text-white',
            ringFocus: 'focus:border-[#ED1C24]',
          }
        : {
            headerBg: 'bg-[#3C3035]',
            softBg: 'bg-[#FFF8FA]',
            border: 'border-[#E8A6B7]',
            accentText: 'text-[#3C3035]',
            badgeBg: 'bg-white/15 text-white',
            btnBg: 'bg-[#3C3035] hover:bg-[#C97891] text-white',
            ringFocus: 'focus:border-[#C97891]',
          };

  return (
    <div className={`rounded-2xl border-2 ${theme.border} overflow-hidden bg-white shadow-sm`}>
      {/* Brand-Colored Header */}
      <div className={`${theme.headerBg} px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center font-display text-xl font-bold shrink-0">
            {displayChannel === 'bKash' ? (
              'bK'
            ) : displayChannel === 'Nagad' ? (
              'ন'
            ) : (
              <Building2 className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold tracking-tight">
                {displayChannel === 'bKash'
                  ? 'bKash (বিকাশ)'
                  : displayChannel === 'Nagad'
                    ? 'Nagad (নগদ)'
                    : 'Bank Transfer'}
              </h3>
              <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${theme.badgeBg}`}>
                {displayChannel === 'Bank Transfer'
                  ? lang === 'bn'
                    ? 'ব্যাংক ট্রান্সফার'
                    : 'Bank Account'
                  : lang === 'bn'
                    ? 'পার্সোনাল · সেন্ড মানি'
                    : 'Personal · Send Money'}
              </span>
            </div>
            <p className="text-xs text-white/90 mt-0.5">
              {isCodAdvance
                ? lang === 'bn'
                  ? `ক্যাশ অন ডেলিভারি কনফার্ম করতে ${effectiveCodPct}% অগ্রিম পাঠান`
                  : `Send ${effectiveCodPct}% Cash on Delivery advance to confirm order`
                : lang === 'bn'
                  ? 'সম্পূর্ণ ১০০% বিল সেন্ড মানি করুন'
                  : 'Send 100% full order payment'}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-[11px] uppercase tracking-wider text-white/85">
            {isCodAdvance
              ? lang === 'bn'
                ? `এখনই পাঠাতে হবে (${effectiveCodPct}%)`
                : `Pay Now (${effectiveCodPct}%)`
              : lang === 'bn'
                ? 'মোট পরিশোধযোগ্য (১০০%)'
                : 'Total Payable (100%)'}
          </p>
          <p className="text-xl font-bold tabular-nums">
            {dueNow > 0 ? formatMoney(dueNow, activeCurrency, lang) : formatMoney(totalAmount, activeCurrency, lang)}
          </p>
        </div>
      </div>

      <div className={`${theme.softBg} p-5 space-y-4 text-xs`}>
        {/* Optional Channel Switcher (e.g. switch between bKash and Nagad after COD/order submit) */}
        {allowedChannels && allowedChannels.length > 1 && onChannelChange && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#3C3035]">
              {lang === 'bn' ? 'পেমেন্ট মাধ্যম বেছে নিন:' : 'Choose Wallet:'}
            </span>
            {allowedChannels.map((ch) => {
              const active = displayChannel === ch;
              const pillColor =
                ch === 'bKash'
                  ? active
                    ? 'bg-[#E2136E] text-white border-[#E2136E]'
                    : 'bg-white text-[#E2136E] border-[#E2136E]/40 hover:bg-[#FDF2F7]'
                  : ch === 'Nagad'
                    ? active
                      ? 'bg-[#ED1C24] text-white border-[#ED1C24]'
                      : 'bg-white text-[#D8232A] border-[#ED1C24]/40 hover:bg-[#FFF6F2]'
                    : active
                      ? 'bg-[#3C3035] text-white border-[#3C3035]'
                      : 'bg-white text-[#3C3035] border-[#F0DDE3]';
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => onChannelChange(ch)}
                  className={`px-3.5 py-1.5 rounded-full border font-semibold transition-colors cursor-pointer ${pillColor}`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        )}

        {/* Personal Number & Reference Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {displayChannel !== 'Bank Transfer' ? (
            <div className="bg-white rounded-xl border border-[#F0DDE3] p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#5E4F56] flex items-center gap-1">
                  <Smartphone className={`w-3.5 h-3.5 ${theme.accentText}`} />
                  <span>
                    {displayChannel} Personal Number ({lang === 'bn' ? 'পার্সোনাল' : 'Send Money'})
                  </span>
                </p>
                {personalNumber ? (
                  <p className={`font-mono text-base font-bold mt-0.5 select-all ${theme.accentText}`}>
                    {personalNumber}
                  </p>
                ) : (
                  <p className="text-xs text-[#5E4F56] mt-0.5">
                    {lang === 'bn'
                      ? 'অ্যাডমিন সেটিংসে পার্সোনাল নম্বর সেট করা হয়নি।'
                      : 'Configure Personal number in Admin Settings.'}
                  </p>
                )}
              </div>
              {personalNumber && (
                <button
                  type="button"
                  onClick={() => copyValue(personalNumber, 'number')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF8FA] border border-[#F0DDE3] hover:border-[#3C3035] text-[11px] font-semibold text-[#3C3035] shrink-0 cursor-pointer"
                >
                  {copiedKey === 'number' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#F0DDE3] p-3.5">
              <p className="text-[11px] font-semibold text-[#5E4F56]">Bank Transfer Details</p>
              <p className="text-xs text-[#3C3035] mt-1">{instructionText}</p>
            </div>
          )}

          {orderCode ? (
            <div className="bg-white rounded-xl border border-[#F0DDE3] p-3.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-[#5E4F56]">
                  {lang === 'bn' ? 'রেফারেন্স / অর্ডার আইডি' : 'Reference / Order ID'}
                </p>
                <p className="font-mono text-base font-bold text-[#3C3035] mt-0.5">{orderCode}</p>
              </div>
              <button
                type="button"
                onClick={() => copyValue(orderCode, 'order')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF8FA] border border-[#F0DDE3] hover:border-[#3C3035] text-[11px] font-semibold text-[#3C3035] shrink-0 cursor-pointer"
              >
                {copiedKey === 'order' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#F0DDE3] p-3.5">
              <p className="text-[11px] font-semibold text-[#5E4F56]">
                {isCodAdvance
                  ? lang === 'bn'
                    ? 'ডেলিভারির সময় বাকি প্রদেয়'
                    : 'Remaining Due on Delivery'
                  : lang === 'bn'
                    ? 'পেমেন্ট ধরন'
                    : 'Payment Policy'}
              </p>
              <p className="text-sm font-bold text-[#3C3035] mt-0.5 tabular-nums">
                {isCodAdvance
                  ? formatMoney(dueLater, activeCurrency, lang)
                  : lang === 'bn'
                    ? '১০০% সম্পূর্ণ অগ্রিম পেমেন্ট'
                    : '100% Full Advance Payment'}
              </p>
            </div>
          )}
        </div>

        {/* Remaining COD balance callout when orderCode is present */}
        {orderCode && isCodAdvance && dueLater > 0 && (
          <div className="bg-white border border-[#F0DDE3] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#5E4F56]">
              {lang === 'bn'
                ? `এখন ${effectiveCodPct}% অগ্রিম পাঠালে ডেলিভারির সময় বাকি দিতে হবে:`
                : `After ${effectiveCodPct}% advance now, remaining due on delivery:`}
            </span>
            <strong className="text-[#3C3035] tabular-nums">
              {formatMoney(dueLater, activeCurrency, lang)}
            </strong>
          </div>
        )}

        {/* Bangla + Instruction Steps */}
        <div className="bg-white/90 border border-[#F0DDE3] rounded-xl p-3.5 space-y-1.5 text-[#3C3035] leading-relaxed">
          <p className={`font-semibold flex items-center gap-1.5 ${theme.accentText}`}>
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              {displayChannel === 'Bank Transfer'
                ? lang === 'bn'
                  ? 'ব্যাংক পেমেন্ট নির্দেশনা'
                  : 'Bank Payment Steps'
                : `${displayChannel} Send Money নির্দেশনা (বাংলা নোট)`}
            </span>
          </p>
          {displayChannel !== 'Bank Transfer' ? (
            <ol className="list-decimal list-inside space-y-1 text-[11px] sm:text-xs text-[#5E4F56]">
              <li>
                আপনার <strong className="text-[#3C3035]">{displayChannel} অ্যাপ</strong> বা USSD ডায়াল করে{' '}
                <strong className="text-[#3C3035]">Send Money</strong> অপশনে যান।
              </li>
              <li>
                উপরের <strong className={theme.accentText}>{displayChannel} পার্সোনাল নম্বর</strong>-এ মোট{' '}
                <strong className="text-[#3C3035] tabular-nums">
                  {dueNow > 0 ? formatMoney(dueNow, activeCurrency, 'bn') : 'নির্ধারিত টাকা'}
                </strong>{' '}
                পাঠান{orderCode ? ` (রেফারেন্সে ${orderCode} দিতে পারেন)` : ''}।
              </li>
              <li>
                টাকা পাঠানোর পর নিচে <strong className="text-[#3C3035]">প্রেরকের নম্বর</strong>,{' '}
                <strong className="text-[#3C3035]">Transaction ID (TrxID)</strong> এবং চাইলে{' '}
                <strong className="text-[#3C3035]">পেমেন্ট স্ক্রিনশট</strong> জমা দিন।
              </li>
            </ol>
          ) : (
            <p className="text-xs text-[#5E4F56]">
              টাকা পাঠানোর পর আপনার প্রেরকের অ্যাকাউন্ট নম্বর, TrxID এবং রসিদ/স্ক্রিনশট জমা দিন।
            </p>
          )}
          {instructionText && (
            <p className="text-[11px] text-[#5E4F56] pt-1 border-t border-[#F0DDE3]">
              {instructionText}
            </p>
          )}
        </div>

        {/* Interactive Submission Form (used on Order Submitted / Confirmation, Account Order History, Track Order) */}
        {interactive && orderCode && customerPhone && (
          <form onSubmit={handleSubmitPayment} className="bg-white border border-[#F0DDE3] rounded-xl p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C3035] mb-1">
                  {lang === 'bn'
                    ? `যে নম্বর থেকে ${displayChannel} করেছেন *`
                    : `Sender ${displayChannel} Number *`}
                </label>
                <input
                  type="text"
                  required
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className={`w-full px-3.5 py-2 text-xs bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none ${theme.ringFocus}`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C3035] mb-1">
                  {lang === 'bn' ? 'ট্রানজেকশন আইডি (TrxID) *' : 'Transaction ID (TrxID) *'}
                </label>
                <input
                  type="text"
                  required={!proofPath}
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="e.g. BHG492KL1M"
                  className={`w-full px-3.5 py-2 text-xs font-mono uppercase bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none ${theme.ringFocus}`}
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-dashed border-[#E8A6B7] bg-[#FFF8FA]">
              <div className="text-[11px] text-[#5E4F56]">
                <p className="font-semibold text-[#3C3035]">
                  {lang === 'bn' ? 'পেমেন্ট প্রুফ স্ক্রিনশট আপলোড করুন' : 'Upload Payment Proof Image'}
                </p>
                <p>
                  {lang === 'bn'
                    ? 'স্ক্রিনশট ও TrxID আপনার অর্ডার হিস্টোরিতে সংরক্ষিত হবে।'
                    : 'Saved directly with your order for Admin verification.'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#F0DDE3] hover:border-[#3C3035] text-xs font-semibold text-[#3C3035] cursor-pointer shrink-0">
                <Upload className={`w-3.5 h-3.5 ${theme.accentText}`} />
                <span>
                  {uploadingProof
                    ? lang === 'bn'
                      ? 'আপলোড হচ্ছে...'
                      : 'Uploading...'
                    : proofPath
                      ? lang === 'bn'
                        ? 'স্ক্রিনশট যুক্ত হয়েছে ✓'
                        : 'Proof Uploaded ✓'
                      : lang === 'bn'
                        ? 'ছবি নির্বাচন করুন'
                        : 'Choose Screenshot'}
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

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#F7DDE5] border border-[#C97891] text-xs text-[#3C3035]">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploadingProof}
              className={`w-full py-3 rounded-full text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${theme.btnBg}`}
            >
              {submitting
                ? lang === 'bn'
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Submitting Payment...'
                : lang === 'bn'
                  ? `${displayChannel} পেমেন্ট তথ্য ও প্রমাণ জমা দিন`
                  : `Submit ${displayChannel} TrxID & Proof`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
