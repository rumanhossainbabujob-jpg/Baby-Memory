import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Truck,
  Ticket,
  LogOut,
  ChevronDown,
  ChevronUp,
  Link2,
  Upload,
  RefreshCw,
  Camera,
  Trash2,
} from 'lucide-react';
import type {
  HealthStatus,
  PageRoute,
  PaymentMethod,
  SiteSettings,
  UserOrderRecord,
  UserProfile,
} from '../types';
import { ORDER_TIMELINE_STEPS, formatMoney } from '../data/editorialDefaults';
import { getBrowserSupabase } from '../lib/supabase';
import {
  clearLocalAvatar,
  getNameInitial,
  resizeImageToAvatarDataUrl,
  saveLocalAvatar,
} from '../lib/localAvatar';
import { useLanguage } from '../i18n/LanguageContext';

export function AccountPage({
  initialSection = 'orders',
  health,
  settings,
  accessToken,
  memberUser,
  avatarUrl = '',
  onAvatarChange,
  onAuthChanged,
  onProfileUpdated,
  onNavigate,
}: {
  initialSection?: 'orders' | 'profile';
  health: HealthStatus;
  settings: SiteSettings;
  accessToken: string;
  memberUser: { id: string; email: string; fullName?: string } | null;
  avatarUrl?: string;
  onAvatarChange?: (url: string) => void;
  onAuthChanged: () => Promise<void>;
  onProfileUpdated: (profile: UserProfile | null) => void;
  onNavigate: (route: PageRoute) => void;
}) {
  const { lang, t, translateStatus } = useLanguage();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [section, setSection] = useState<'orders' | 'profile'>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  // Login / Registration form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regFullName, setRegFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regDistrict, setRegDistrict] = useState('Dhaka');
  const [regArea, setRegArea] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Member data states
  const [loadingData, setLoadingData] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [orders, setOrders] = useState<UserOrderRecord[]>([]);
  const [expandedOrderId, setExpandedOrderId] = useState<string>('');
  const [profile, setProfile] = useState<UserProfile>({
    auth_user_id: '',
    email: '',
    full_name: '',
    phone: '',
    alt_phone: '',
    full_address: '',
    district: 'Dhaka',
    area: '',
    postal_code: '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Password change states (Profile Settings)
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordErr, setPasswordErr] = useState('');

  // Browser-local profile photo upload state
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState('');
  const [avatarErr, setAvatarErr] = useState('');

  // Link guest order form
  const [linkOrderCode, setLinkOrderCode] = useState('');
  const [linkPhone, setLinkPhone] = useState('');
  const [linkingOrder, setLinkingOrder] = useState(false);
  const [linkMessage, setLinkMessage] = useState('');
  const [linkError, setLinkError] = useState('');

  const loadMemberPortal = useCallback(async () => {
    if (!accessToken || !memberUser) return;
    setLoadingData(true);
    try {
      const [profRes, ordRes] = await Promise.all([
        fetch('/api/account/profile', {
          headers: { Authorization: `Bearer ${accessToken}` },
        }).then((r) => r.json()),
        fetch('/api/account/orders', {
          headers: { Authorization: `Bearer ${accessToken}` },
        }).then((r) => r.json()),
      ]);

      if (profRes?.needsMigration || ordRes?.needsMigration) {
        setNeedsMigration(true);
      } else {
        setNeedsMigration(false);
      }

      if (profRes?.profile) {
        setProfile(profRes.profile);
        onProfileUpdated(profRes.profile);
      }
      if (Array.isArray(ordRes?.orders)) {
        setOrders(ordRes.orders);
        if (ordRes.orders.length > 0) {
          setExpandedOrderId((prev) => prev || ordRes.orders[0].id);
        }
      }
    } catch {
      // Handled gracefully in UI
    } finally {
      setLoadingData(false);
    }
  }, [accessToken, memberUser, onProfileUpdated]);

  useEffect(() => {
    if (memberUser && accessToken) {
      loadMemberPortal();
    }
  }, [memberUser, accessToken, loadMemberPortal]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const sb = getBrowserSupabase();
    if (!sb) {
      setAuthError('Account login is temporarily unavailable.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const { error } = await sb.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw new Error(error.message);
      setPassword('');
      await onAuthChanged();
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const sb = getBrowserSupabase();
    if (!sb) {
      setAuthError('Account registration is temporarily unavailable.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: regFullName.trim(),
          phone: regPhone.trim(),
          email: email.trim(),
          password,
          fullAddress: regAddress.trim(),
          district: regDistrict.trim() || 'Dhaka',
          area: regArea.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create account.');

      const { error: signErr } = await sb.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signErr) throw new Error(signErr.message);

      setPassword('');
      await onAuthChanged();
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setProfileSaving(true);
    try {
      const res = await fetch('/api/account/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save profile.');
      setProfile(data.profile);
      onProfileUpdated(data.profile);
      setProfileMsg(t.account.profileSaved);
    } catch (err) {
      setProfileErr((err as Error).message);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg('');
    setPasswordErr('');
    if (newPassword.length < 6) {
      setPasswordErr(t.account.passwordHint);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordErr(
        lang === 'bn' ? 'দুইবারের পাসওয়ার্ড মেলেনি।' : 'Passwords do not match.'
      );
      return;
    }
    const sb = getBrowserSupabase();
    if (!sb) {
      setPasswordErr('Authentication client is unavailable.');
      return;
    }
    setPasswordSaving(true);
    try {
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg(t.account.passwordUpdated);
    } catch (err) {
      setPasswordErr((err as Error).message);
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !memberUser?.id) return;
    setAvatarErr('');
    setAvatarMsg('');
    setAvatarBusy(true);
    try {
      const dataUrl = await resizeImageToAvatarDataUrl(file);
      saveLocalAvatar(memberUser.id, dataUrl);
      onAvatarChange?.(dataUrl);
      setAvatarMsg(
        lang === 'bn'
          ? 'প্রোফাইল ছবি শুধুমাত্র আপনার ব্রাউজারে সংরক্ষিত হয়েছে।'
          : 'Profile photo saved in this browser only.'
      );
    } catch (err) {
      setAvatarErr((err as Error).message);
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = () => {
    if (!memberUser?.id) return;
    clearLocalAvatar(memberUser.id);
    onAvatarChange?.('');
    setAvatarErr('');
    setAvatarMsg(
      lang === 'bn'
        ? 'ছবি মুছে ফেলা হয়েছে। নামের প্রথম অক্ষরের অ্যাভাটার ফিরে এসেছে।'
        : 'Photo removed. Using automatic initial avatar.'
    );
  };

  const handleLinkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError('');
    setLinkMessage('');
    setLinkingOrder(true);
    try {
      const res = await fetch('/api/account/link-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          orderCode: linkOrderCode.trim().toUpperCase(),
          phone: linkPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not link order.');
      setLinkOrderCode('');
      setLinkPhone('');
      setLinkMessage(
        lang === 'bn'
          ? 'অর্ডারটি আপনার অর্ডার ইতিহাসে যুক্ত হয়েছে।'
          : 'Order linked to your Order History.'
      );
      await loadMemberPortal();
    } catch (err) {
      setLinkError((err as Error).message);
    } finally {
      setLinkingOrder(false);
    }
  };

  const handleSignOut = async () => {
    const sb = getBrowserSupabase();
    if (sb) await sb.auth.signOut();
    onProfileUpdated(null);
    await onAuthChanged();
  };

  if (!health.configured) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-8 space-y-4">
          <div className="flex items-center gap-3 text-[#C97891]">
            <AlertCircle className="w-5 h-5" />
            <h1 className="font-display text-3xl font-semibold text-[#3C3035]">{t.account.heading}</h1>
          </div>
          <p className="text-sm text-[#5E4F56]">{t.setupNotice}</p>
        </div>
      </div>
    );
  }

  // LOGGED OUT VIEW: Sign In or Register
  if (!memberUser) {
    return (
      <div className="max-w-xl mx-auto px-6 sm:px-8 py-12 sm:py-16 space-y-8">
        <div className="space-y-2 text-center">
          <p className="text-xs font-semibold text-[#C97891]">{t.account.kicker}</p>
          <h1 className="font-display text-4xl font-semibold text-[#3C3035]">{t.account.heading}</h1>
          <p className="text-sm text-[#5E4F56]">{t.account.subtitle}</p>
        </div>

        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-2 p-1 bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl gap-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                authMode === 'login' ? 'bg-white text-[#3C3035] shadow-sm' : 'text-[#5E4F56] hover:text-[#3C3035]'
              }`}
            >
              {t.account.signInTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              className={`py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                authMode === 'register' ? 'bg-white text-[#3C3035] shadow-sm' : 'text-[#5E4F56] hover:text-[#3C3035]'
              }`}
            >
              {t.account.registerTab}
            </button>
          </div>

          {authMode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.emailLabel}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.passwordLabel}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              {authError && (
                <div className="p-3 rounded-xl bg-[#F7DDE5] border border-[#C97891] text-xs text-[#3C3035]">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 rounded-full bg-[#3C3035] hover:bg-[#C97891] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {authSubmitting ? t.account.signingIn : t.account.signInBtn}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                    {t.account.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                    {t.account.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+880 1XXX-XXXXXX"
                    className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.emailLabel}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.passwordLabel}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.account.passwordHint}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.addressLabel}
                </label>
                <input
                  type="text"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  placeholder={t.cartCheckout.addressPlaceholder}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                    {t.account.districtLabel}
                  </label>
                  <input
                    type="text"
                    value={regDistrict}
                    onChange={(e) => setRegDistrict(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                    {t.account.areaLabel}
                  </label>
                  <input
                    type="text"
                    value={regArea}
                    onChange={(e) => setRegArea(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                  />
                </div>
              </div>
              {authError && (
                <div className="p-3 rounded-xl bg-[#F7DDE5] border border-[#C97891] text-xs text-[#3C3035]">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 rounded-full bg-[#3C3035] hover:bg-[#C97891] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {authSubmitting ? t.account.registering : t.account.registerBtn}
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-[#F0DDE3] text-center">
            <button
              type="button"
              onClick={() => onNavigate('track-order')}
              className="text-xs font-medium text-[#5E4F56] hover:text-[#C97891] cursor-pointer"
            >
              {lang === 'bn'
                ? 'অ্যাকাউন্ট ছাড়া গেস্ট অর্ডার ট্র্যাক করতে চান? এখানে যান →'
                : 'Tracking a guest order without signing in? Use Order ID & Phone →'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const memberInitial = getNameInitial(profile.full_name || memberUser.fullName, memberUser.email);

  // SIGNED IN MEMBER PORTAL: Order History + Live Tracking & Profile
  return (
    <div className="max-w-6xl mx-auto px-6 sm:px-8 py-12 sm:py-16 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#F0DDE3]">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={profile.full_name || memberUser.fullName || 'Avatar'}
              className="w-14 h-14 rounded-full object-cover border-2 border-[#E8A6B7] shrink-0"
            />
          ) : (
            <span className="w-14 h-14 rounded-full bg-[#3C3035] text-white font-display text-2xl font-semibold flex items-center justify-center shrink-0">
              {memberInitial}
            </span>
          )}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#C97891]">{t.account.kicker}</p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3C3035]">
              {profile.full_name || memberUser.fullName || memberUser.email}
            </h1>
            <p className="text-xs text-[#5E4F56]">
              {memberUser.email}
              {profile.phone ? ` · ${profile.phone}` : ''}
              {` · ${orders.length} ${lang === 'bn' ? 'টি অর্ডার' : orders.length === 1 ? 'order' : 'orders'}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('coupons')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F7DDE5] hover:bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Ticket className="w-3.5 h-3.5 text-[#C97891]" />
            <span>{t.nav.getCoupon}</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#F0DDE3] hover:border-[#C97891] text-[#5E4F56] hover:text-[#3C3035] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.account.signOutBtn}</span>
          </button>
        </div>
      </div>

      {needsMigration && (
        <div className="bg-[#F7DDE5] border border-[#C97891]/40 rounded-2xl p-4 text-xs text-[#3C3035]">
          {lang === 'bn'
            ? 'সদস্য প্রোফাইল ও অর্ডার হিস্টোরি চালু করতে অনুগ্রহ করে Supabase SQL Editor-এ supabase/migrations/006_user_accounts_and_rewards.sql রান করুন।'
            : 'Run supabase/migrations/006_user_accounts_and_rewards.sql in your Supabase SQL Editor to enable saving profiles and linked order history.'}
        </div>
      )}

      {/* Clean Member Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-white border border-[#F0DDE3] rounded-xl gap-1">
          <button
            type="button"
            onClick={() => {
              setSection('orders');
              onNavigate('order-history');
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              section === 'orders'
                ? 'bg-[#3C3035] text-white'
                : 'text-[#5E4F56] hover:text-[#3C3035]'
            }`}
          >
            {t.account.orderHistoryTab}
          </button>
          <button
            type="button"
            onClick={() => {
              setSection('profile');
              onNavigate('account');
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              section === 'profile'
                ? 'bg-[#3C3035] text-white'
                : 'text-[#5E4F56] hover:text-[#3C3035]'
            }`}
          >
            {t.account.profileTab}
          </button>
        </div>

        {section === 'orders' && (
          <button
            type="button"
            onClick={loadMemberPortal}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E4F56] hover:text-[#C97891] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>{lang === 'bn' ? 'লাইভ স্ট্যাটাস রিফ্রেশ' : 'Refresh Live Status'}</span>
          </button>
        )}
      </div>

      {/* ORDER HISTORY + LIVE TRACKING */}
      {section === 'orders' && (
        <div className="space-y-6">
          {loadingData && orders.length === 0 ? (
            <div className="bg-white border border-[#F0DDE3] rounded-2xl p-10 text-center text-sm text-[#5E4F56]">
              {lang === 'bn' ? 'আপনার অর্ডার ইতিহাস লোড হচ্ছে...' : 'Loading your order history...'}
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-[#F0DDE3] rounded-2xl p-10 text-center space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#3C3035]">
                {t.account.noOrdersTitle}
              </h2>
              <p className="text-sm text-[#5E4F56] max-w-lg mx-auto">{t.account.noOrdersDesc}</p>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="px-6 py-2.5 rounded-full bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold cursor-pointer"
              >
                {t.cartCheckout.browseBtn}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {orders.map((order) => (
                <MemberOrderCard
                  key={order.id}
                  order={order}
                  settings={settings}
                  expanded={expandedOrderId === order.id}
                  onToggle={() =>
                    setExpandedOrderId((prev) => (prev === order.id ? '' : order.id))
                  }
                  onRefresh={loadMemberPortal}
                  lang={lang}
                  translateStatus={translateStatus}
                  t={t}
                />
              ))}
            </div>
          )}

          {/* Link an existing guest order into this account */}
          <form
            onSubmit={handleLinkOrder}
            className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-start gap-2.5">
              <Link2 className="w-4 h-4 text-[#C97891] mt-1 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-[#3C3035]">{t.account.linkOrderTitle}</h3>
                <p className="text-xs text-[#5E4F56] mt-0.5">{t.account.linkOrderDesc}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <input
                  type="text"
                  required
                  value={linkOrderCode}
                  onChange={(e) => setLinkOrderCode(e.target.value)}
                  placeholder="Order ID (e.g. BM-8K4P9X2)"
                  className="w-full px-3.5 py-2.5 text-sm font-mono uppercase bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div className="sm:col-span-4">
                <input
                  type="tel"
                  required
                  value={linkPhone}
                  onChange={(e) => setLinkPhone(e.target.value)}
                  placeholder={t.track.phonePlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={linkingOrder}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#3C3035] hover:bg-[#C97891] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {linkingOrder ? t.account.linkingOrder : t.account.linkOrderBtn}
                </button>
              </div>
            </div>
            {linkMessage && <p className="text-xs font-medium text-[#3C3035]">{linkMessage}</p>}
            {linkError && <p className="text-xs font-medium text-[#C97891]">{linkError}</p>}
          </form>
        </div>
      )}

      {/* PROFILE SETTINGS SECTION */}
      {section === 'profile' && (
        <div className="space-y-6 max-w-3xl">
          {/* Browser-Local Profile Avatar Card */}
          <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={profile.full_name || memberUser.fullName || 'Avatar'}
                    className="w-16 h-16 rounded-full object-cover border-2 border-[#E8A6B7] shrink-0"
                  />
                ) : (
                  <span className="w-16 h-16 rounded-full bg-[#3C3035] text-white font-display text-2xl font-semibold flex items-center justify-center shrink-0">
                    {memberInitial}
                  </span>
                )}
                <div className="space-y-1">
                  <h2 className="font-display text-2xl font-semibold text-[#3C3035]">
                    {lang === 'bn' ? 'প্রোফাইল ছবি ও অ্যাভাটার' : 'Profile Avatar'}
                  </h2>
                  <p className="text-xs text-[#5E4F56] leading-relaxed max-w-md">
                    {lang === 'bn'
                      ? 'নামের প্রথম অক্ষর দিয়ে স্বয়ংক্রিয় অ্যাভাটার তৈরি হয়। চাইলে প্রোফাইল ছবি আপলোড করতে পারেন, যা শুধুমাত্র আপনার এই ব্রাউজারেই সংরক্ষিত থাকবে।'
                      : "Your default avatar automatically uses your name's first letter. Any uploaded picture is saved only in this browser."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F7DDE5] hover:bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold cursor-pointer whitespace-nowrap">
                  <Camera className="w-3.5 h-3.5 text-[#C97891]" />
                  <span>
                    {avatarBusy
                      ? lang === 'bn'
                        ? 'প্রসেস হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                        ? 'ছবি আপলোড করুন'
                        : 'Upload Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarUpload}
                    disabled={avatarBusy}
                    className="hidden"
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#F0DDE3] hover:border-[#C97891] text-[#5E4F56] hover:text-[#3C3035] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'ছবি সরান' : 'Remove'}</span>
                  </button>
                )}
              </div>
            </div>

            {avatarMsg && (
              <p className="text-xs font-medium text-[#3C3035]">{avatarMsg}</p>
            )}
            {avatarErr && (
              <p className="text-xs font-medium text-[#C97891]">{avatarErr}</p>
            )}
          </div>

          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#3C3035]">
                {t.account.profileTab}
              </h2>
              <p className="text-xs text-[#5E4F56] mt-1">
                {lang === 'bn'
                  ? 'নাম, মোবাইল ও ডেলিভারি ঠিকানা সংরক্ষণ করলে চেকআউট দ্রুত হবে এবং মাসিক হেয়ারলুম পাস কুপন আনলক হবে।'
                  : 'Complete your name, mobile, and delivery address for faster checkout and to unlock the Monthly Heirloom Pass coupon.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.fullNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={profile.full_name}
                  onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.phoneLabel}
                </label>
                <input
                  type="tel"
                  required
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.altPhoneLabel}
                </label>
                <input
                  type="tel"
                  value={profile.alt_phone || ''}
                  onChange={(e) => setProfile({ ...profile, alt_phone: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.emailLabel}
                </label>
                <input
                  type="email"
                  disabled
                  value={profile.email || memberUser.email}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA]/60 border border-[#F0DDE3] rounded-xl text-[#5E4F56]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                {t.account.addressLabel}
              </label>
              <input
                type="text"
                value={profile.full_address}
                onChange={(e) => setProfile({ ...profile, full_address: e.target.value })}
                placeholder={t.cartCheckout.addressPlaceholder}
                className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.districtLabel}
                </label>
                <input
                  type="text"
                  value={profile.district}
                  onChange={(e) => setProfile({ ...profile, district: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.areaLabel}
                </label>
                <input
                  type="text"
                  value={profile.area}
                  onChange={(e) => setProfile({ ...profile, area: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.postalLabel}
                </label>
                <input
                  type="text"
                  value={profile.postal_code || ''}
                  onChange={(e) => setProfile({ ...profile, postal_code: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
            </div>

            {profileMsg && (
              <div className="p-3 rounded-xl bg-[#FFF8FA] border border-[#E8A6B7] text-xs font-medium text-[#3C3035]">
                {profileMsg}
              </div>
            )}
            {profileErr && (
              <div className="p-3 rounded-xl bg-[#F7DDE5] border border-[#C97891] text-xs text-[#3C3035]">
                {profileErr}
              </div>
            )}

            <button
              type="submit"
              disabled={profileSaving}
              className="px-6 py-3 rounded-full bg-[#3C3035] hover:bg-[#C97891] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {profileSaving ? t.account.savingProfile : t.account.saveProfileBtn}
            </button>
          </form>

          {/* Account Password Settings */}
          <form
            onSubmit={handleUpdatePassword}
            className="bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <h3 className="font-display text-2xl font-semibold text-[#3C3035]">
              {t.account.passwordSectionTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.newPasswordLabel}
                </label>
                <input
                  type="password"
                  minLength={6}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.account.confirmPasswordLabel}
                </label>
                <input
                  type="password"
                  minLength={6}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
            </div>
            {passwordMsg && (
              <div className="p-3 rounded-xl bg-[#FFF8FA] border border-[#E8A6B7] text-xs font-medium text-[#3C3035]">
                {passwordMsg}
              </div>
            )}
            {passwordErr && (
              <div className="p-3 rounded-xl bg-[#F7DDE5] border border-[#C97891] text-xs text-[#3C3035]">
                {passwordErr}
              </div>
            )}
            <button
              type="submit"
              disabled={passwordSaving}
              className="px-6 py-3 rounded-full bg-[#F7DDE5] hover:bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold transition-colors cursor-pointer"
            >
              {passwordSaving ? t.account.updatingPassword : t.account.updatePasswordBtn}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function MemberOrderCard({
  order,
  settings,
  expanded,
  onToggle,
  onRefresh,
  lang,
  translateStatus,
  t,
}: {
  order: UserOrderRecord;
  settings: SiteSettings;
  expanded: boolean;
  onToggle: () => void;
  onRefresh: () => Promise<void>;
  lang: 'en' | 'bn';
  translateStatus: (status: string) => string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any;
}) {
  const [courierCompany, setCourierCompany] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [clothesQty, setClothesQty] = useState('');
  const [courierSaving, setCourierSaving] = useState(false);
  const [courierMsg, setCourierMsg] = useState('');

  const [payMethod, setPayMethod] = useState<PaymentMethod>('bKash');
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [proofPath, setProofPath] = useState('');
  const [paySaving, setPaySaving] = useState(false);
  const [payMsg, setPayMsg] = useState('');

  const currentStepIdx = ORDER_TIMELINE_STEPS.indexOf(
    order.status as (typeof ORDER_TIMELINE_STEPS)[number]
  );

  const canSubmitCourier =
    order.status === 'Order Placed' ||
    order.status === 'Awaiting Clothes' ||
    order.status === 'Clothes Dispatched';

  const canSubmitPayment =
    order.payment_status === 'Unpaid' || order.payment_status === 'Rejected';

  const handleCourierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCourierMsg('');
    setCourierSaving(true);
    try {
      const res = await fetch('/api/orders/submit-courier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode: order.order_code,
          phone: order.customer_phone,
          courierCompany,
          trackingNumber,
          clothesQty: Number(clothesQty) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save courier tracking.');
      setCourierCompany('');
      setTrackingNumber('');
      setCourierMsg(
        lang === 'bn'
          ? 'কুরিয়ার ট্র্যাকিং সংরক্ষিত হয়েছে।'
          : 'Courier tracking saved. Live status updated.'
      );
      await onRefresh();
    } catch (err) {
      setCourierMsg((err as Error).message);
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

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayMsg('');
    setPaySaving(true);
    try {
      const res = await fetch('/api/orders/submit-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode: order.order_code,
          phone: order.customer_phone,
          paymentMethod: payMethod,
          senderNumber,
          transactionId: trxId,
          proofPath,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit payment.');
      setPayMsg(
        lang === 'bn' ? 'পেমেন্ট তথ্য জমা হয়েছে।' : 'Payment reference submitted for verification.'
      );
      await onRefresh();
    } catch (err) {
      setPayMsg((err as Error).message);
    } finally {
      setPaySaving(false);
    }
  };

  return (
    <div className="bg-white border border-[#F0DDE3] rounded-2xl overflow-hidden">
      {/* Clean Top Summary Row (Zero-pill unboxed metadata) */}
      <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E4F56]">
            <span className="font-mono font-semibold text-[#3C3035]">{order.order_code}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {new Date(order.created_at).toLocaleDateString()}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#C97891]">{translateStatus(order.status)}</span>
            <span aria-hidden="true">·</span>
            <span>
              {t.track.paymentLabel}: {translateStatus(order.payment_status)}
            </span>
          </div>
          <p className="font-display text-2xl font-semibold text-[#3C3035]">
            {order.items.map((it) => `${it.product_title} (${it.size_label} × ${it.quantity})`).join(', ') ||
              'Memory Blanket'}
          </p>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-5 shrink-0">
          <div className="text-left md:text-right">
            <p className="text-[11px] text-[#5E4F56]">{t.cartCheckout.orderTotal}</p>
            <p className="text-base font-semibold text-[#3C3035] tabular-nums">
              {formatMoney(order.total_amount, order.currency, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F7DDE5] hover:bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{expanded ? t.account.hideTrackBtn : t.account.liveTrackBtn}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expanded Live Tracking Body */}
      {expanded && (
        <div className="px-6 pb-6 pt-5 border-t border-[#F0DDE3] space-y-6 bg-[#FFF8FA]/40">
          {order.status === 'Cancelled' ? (
            <div className="p-4 rounded-xl bg-[#F7DDE5] text-sm font-medium text-[#3C3035]">
              {translateStatus('Cancelled')}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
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
                          ? 'bg-white border-[#E8A6B7] text-[#3C3035]'
                          : 'bg-white/70 border-[#F0DDE3] text-[#5E4F56]'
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

          {/* Live Payment Tracking Card */}
          <div className="bg-white border border-[#F0DDE3] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#3C3035]">{t.account.livePaymentTitle}</p>
                <p className="text-xs text-[#5E4F56] mt-0.5">
                  {t.track.currentPayStatus}{' '}
                  <strong className="text-[#C97891]">{translateStatus(order.payment_status)}</strong>
                </p>
              </div>
              <span className="text-xs font-semibold text-[#3C3035] tabular-nums">
                {t.cartCheckout.orderTotal}: {formatMoney(order.total_amount, order.currency, lang)}
              </span>
            </div>

            {(() => {
              const payStageIdx =
                order.payment_status === 'Verified' || order.payment_status === 'Refunded'
                  ? 2
                  : order.payment_status === 'Pending Verification'
                    ? 1
                    : order.payments.length > 0
                      ? 1
                      : 0;
              const stages = [
                t.account.paymentStepSubmitted,
                t.account.paymentStepReview,
                t.account.paymentStepVerified,
              ];
              return (
                <div className="grid grid-cols-3 gap-2">
                  {stages.map((label, idx) => {
                    const done =
                      order.payment_status === 'Verified' ||
                      (idx <= payStageIdx && order.payment_status !== 'Unpaid' && order.payment_status !== 'Rejected');
                    const isActive =
                      idx === payStageIdx && order.payment_status !== 'Unpaid';
                    return (
                      <div
                        key={label}
                        className={`p-2.5 rounded-lg border text-[11px] flex items-center justify-between gap-1.5 ${
                          done
                            ? 'bg-[#FFF8FA] border-[#E8A6B7] text-[#3C3035] font-semibold'
                            : isActive
                              ? 'bg-[#F7DDE5] border-[#C97891] text-[#3C3035] font-semibold'
                              : 'bg-white border-[#F0DDE3] text-[#5E4F56]'
                        }`}
                      >
                        <span className="truncate">{label}</span>
                        {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#C97891] shrink-0" />}
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            {order.payments.length > 0 ? (
              <div className="divide-y divide-[#F0DDE3] text-xs">
                {order.payments.map((pay, idx) => (
                  <div
                    key={idx}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#3C3035]">
                        {pay.payment_method} · {formatMoney(Number(pay.amount || 0), order.currency, lang)} ·{' '}
                        <span className="text-[#C97891]">{translateStatus(pay.status)}</span>
                      </p>
                      {(pay.sender_number || pay.transaction_id) && (
                        <p className="text-[#5E4F56] font-mono">
                          {pay.sender_number ? `${pay.sender_number}` : ''}
                          {pay.sender_number && pay.transaction_id ? ' · ' : ''}
                          {pay.transaction_id ? `TrxID: ${pay.transaction_id}` : ''}
                        </p>
                      )}
                      {pay.admin_notes && <p className="text-[#5E4F56]">{pay.admin_notes}</p>}
                    </div>
                    <span className="font-mono tabular-nums text-[#5E4F56] shrink-0">
                      {new Date(pay.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#5E4F56]">
                {lang === 'bn'
                  ? 'এখনো কোনো ম্যানুয়াল পেমেন্ট রেফারেন্স জমা দেওয়া হয়নি।'
                  : 'No payment transaction reference has been submitted yet.'}
              </p>
            )}
          </div>

          {/* Studio Details & Activity Timeline */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-5 space-y-3 text-xs bg-white border border-[#F0DDE3] rounded-xl p-4">
              <p className="font-semibold text-[#3C3035]">
                {lang === 'bn' ? 'ডেলিভারি ও স্টুডিও তথ্য' : 'Delivery & Studio Snapshot'}
              </p>
              <div className="space-y-1.5 text-[#5E4F56]">
                <p>
                  <strong className="text-[#3C3035]">{order.customer_name}</strong> ·{' '}
                  {order.customer_phone}
                </p>
                <p>
                  {order.full_address}, {order.area}, {order.district}
                </p>
                {order.fabric_submission && (
                  <p className="pt-1 border-t border-[#F0DDE3]">
                    {lang === 'bn' ? 'কাপড় গ্রহণ:' : 'Fabric Intake:'}{' '}
                    <strong className="text-[#3C3035]">
                      {translateStatus(order.fabric_submission.status)}
                    </strong>
                    {order.fabric_submission.tracking_number &&
                      ` · #${order.fabric_submission.tracking_number}`}
                  </p>
                )}
                {order.production && (
                  <p>
                    {lang === 'bn' ? 'তৈরির ধাপ:' : 'Production Stage:'}{' '}
                    <strong className="text-[#3C3035]">{order.production.stage}</strong>
                    {order.production.assigned_artisan
                      ? ` · ${order.production.assigned_artisan}`
                      : ''}
                  </p>
                )}
                {order.courier_records.length > 0 && (
                  <div className="pt-1 border-t border-[#F0DDE3] space-y-1">
                    {order.courier_records.map((cr, idx) => (
                      <p key={idx}>
                        {cr.direction === 'studio_to_customer'
                          ? lang === 'bn'
                            ? 'ডেলিভারি কুরিয়ার:'
                            : 'Outbound Courier:'
                          : lang === 'bn'
                            ? 'পোশাক কুরিয়ার:'
                            : 'Clothes Courier:'}{' '}
                        <strong className="text-[#3C3035]">
                          {cr.courier_company} #{cr.tracking_number}
                        </strong>{' '}
                        ({cr.delivery_status})
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-7 bg-white border border-[#F0DDE3] rounded-xl p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#3C3035]">{t.track.activityTimeline}</p>
              <div className="divide-y divide-[#F0DDE3]">
                {order.timeline.map((ev, idx) => (
                  <div
                    key={idx}
                    className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#3C3035]">
                        {translateStatus(ev.status)}
                      </span>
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

          {/* Inline Courier or Payment Actions if pending */}
          {(canSubmitCourier || canSubmitPayment) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {canSubmitCourier && (
                <form
                  onSubmit={handleCourierSubmit}
                  className="bg-white border border-[#F0DDE3] rounded-xl p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center gap-2 font-semibold text-[#3C3035]">
                    <Truck className="w-4 h-4 text-[#C97891]" />
                    <span>{t.track.submitCourierTitle}</span>
                  </div>
                  <p className="text-[#5E4F56]">
                    {settings.courier_recipient_name} · {settings.courier_address}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={courierCompany}
                      onChange={(e) => setCourierCompany(e.target.value)}
                      placeholder="Courier"
                      className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="Tracking #"
                      className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-lg font-mono"
                    />
                    <input
                      type="number"
                      min={1}
                      value={clothesQty}
                      onChange={(e) => setClothesQty(e.target.value)}
                      placeholder="Qty"
                      className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-lg"
                    />
                  </div>
                  {courierMsg && <p className="text-[#C97891] font-medium">{courierMsg}</p>}
                  <button
                    type="submit"
                    disabled={courierSaving}
                    className="px-4 py-2 rounded-full bg-[#3C3035] hover:bg-[#C97891] text-white font-semibold cursor-pointer"
                  >
                    {courierSaving ? t.track.savingCourier : t.track.saveCourierBtn}
                  </button>
                </form>
              )}

              {canSubmitPayment && (
                <form
                  onSubmit={handlePaySubmit}
                  className="bg-white border border-[#F0DDE3] rounded-xl p-4 space-y-3 text-xs"
                >
                  <p className="font-semibold text-[#3C3035]">{t.track.submitPaymentTitle}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                      className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-lg"
                    >
                      <option value="bKash">bKash</option>
                      <option value="Nagad">Nagad</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                    <input
                      type="text"
                      value={senderNumber}
                      onChange={(e) => setSenderNumber(e.target.value)}
                      placeholder={t.track.senderPlaceholder}
                      className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      placeholder="TrxID"
                      className="px-3 py-2 bg-[#FFF8FA] border border-[#F0DDE3] rounded-lg font-mono"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[#5E4F56] cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#C97891]" />
                      <span>{proofPath ? t.track.proofAttached : t.track.attachProof}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleProofUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={paySaving}
                      className="px-4 py-2 rounded-full bg-[#E8A6B7] hover:bg-[#C97891] text-[#3C3035] hover:text-white font-semibold cursor-pointer"
                    >
                      {paySaving ? t.track.savingCourier : t.track.submitVerifyBtn}
                    </button>
                  </div>
                  {payMsg && <p className="text-[#C97891] font-medium">{payMsg}</p>}
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
