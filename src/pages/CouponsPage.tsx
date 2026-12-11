import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  Ticket,
  ArrowRight,
  Lock,
} from 'lucide-react';
import type {
  HealthStatus,
  PageRoute,
  RewardCadence,
  RewardTaskItem,
  SiteSettings,
  UserCouponItem,
} from '../types';
import { formatMoney } from '../data/editorialDefaults';
import { useLanguage } from '../i18n/LanguageContext';

export function CouponsPage({
  health,
  settings,
  accessToken,
  memberUser,
  exploredShop,
  viewedStudioGuide,
  hasCartItems,
  onSelectCouponForCheckout,
  onWalletUpdated,
  onNavigate,
}: {
  health: HealthStatus;
  settings: SiteSettings;
  accessToken: string;
  memberUser: { id: string; email: string; fullName?: string } | null;
  exploredShop: boolean;
  viewedStudioGuide: boolean;
  hasCartItems: boolean;
  onSelectCouponForCheckout: (code: string, goCheckout: boolean) => void;
  onWalletUpdated: (wallet: UserCouponItem[]) => void;
  onNavigate: (route: PageRoute) => void;
}) {
  const { lang, t } = useLanguage();
  const [filter, setFilter] = useState<'all' | RewardCadence>('all');
  const [tasks, setTasks] = useState<RewardTaskItem[]>([]);
  const [wallet, setWallet] = useState<UserCouponItem[]>([]);
  const [currency, setCurrency] = useState(settings.currency || 'BDT');
  const [needsMigration, setNeedsMigration] = useState(false);
  const [loading, setLoading] = useState(true);
  const [claimingKey, setClaimingKey] = useState('');
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  const loadTasksAndWallet = useCallback(async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
      const res = await fetch('/api/rewards/tasks', { headers });
      const data = await res.json();
      if (Array.isArray(data?.tasks)) setTasks(data.tasks);
      if (Array.isArray(data?.wallet)) {
        setWallet(data.wallet);
        onWalletUpdated(data.wallet);
      }
      if (data?.currency) setCurrency(data.currency);
      setNeedsMigration(Boolean(data?.needsMigration));
    } catch {
      // Non-fatal fallback
    } finally {
      setLoading(false);
    }
  }, [accessToken, onWalletUpdated]);

  useEffect(() => {
    loadTasksAndWallet();
  }, [loadTasksAndWallet]);

  const enrichedTasks = useMemo(() => {
    return tasks.map((task) => {
      let eligible = task.eligible;
      if (task.requirement === 'explore') eligible = Boolean(exploredShop);
      if (task.requirement === 'studio_guide') eligible = Boolean(viewedStudioGuide);
      return { ...task, eligible };
    });
  }, [tasks, exploredShop, viewedStudioGuide]);

  const visibleTasks = useMemo(() => {
    if (filter === 'all') return enrichedTasks;
    return enrichedTasks.filter((item) => item.cadence === filter);
  }, [enrichedTasks, filter]);

  const handleClaim = async (task: RewardTaskItem) => {
    setErrorMsg('');
    setFeedback('');
    if (!memberUser || !accessToken) {
      onNavigate('account');
      return;
    }
    setClaimingKey(task.task_key);
    try {
      const res = await fetch('/api/rewards/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          taskKey: task.task_key,
          clientProgress: { exploredShop, viewedStudioGuide },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not claim coupon.');
      setFeedback(
        lang === 'bn'
          ? `অভিনন্দন! আপনার কুপন কোড ${data.coupon?.code} ওয়ালেটে যুক্ত হয়েছে।`
          : `Unlocked! Coupon ${data.coupon?.code} has been added to your wallet.`
      );
      await loadTasksAndWallet();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setClaimingKey('');
    }
  };

  const handleCopy = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(''), 1800);
  };

  const cadenceLabel = (c: RewardCadence) => {
    if (lang === 'bn') {
      return c === 'daily' ? 'দৈনিক' : c === 'weekly' ? 'সাপ্তাহিক' : 'মাসিক';
    }
    return c === 'daily' ? 'Daily' : c === 'weekly' ? 'Weekly' : 'Monthly';
  };

  const formatRewardAmount = (type: 'percentage' | 'fixed', value: number) => {
    if (type === 'percentage') return `${value}% OFF`;
    return `${formatMoney(value, currency, lang)} OFF`;
  };

  return (
    <div className="max-w-6xl mx-auto px-6 sm:px-8 py-12 sm:py-16 space-y-12">
      {/* Header + Segmented Cadence Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold text-[#C97891]">{t.coupons.kicker}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
            {t.coupons.heading}
          </h1>
          <p className="text-sm sm:text-base text-[#5E4F56]">{t.coupons.subtitle}</p>
        </div>

        <div className="inline-flex p-1 bg-white border border-[#F0DDE3] rounded-xl gap-1 shrink-0 self-start md:self-auto">
          {(
            [
              { id: 'all', label: t.coupons.allFilter },
              { id: 'daily', label: t.coupons.dailyFilter },
              { id: 'weekly', label: t.coupons.weeklyFilter },
              { id: 'monthly', label: t.coupons.monthlyFilter },
            ] as const
          ).map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setFilter(tabItem.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === tabItem.id
                  ? 'bg-[#3C3035] text-white'
                  : 'text-[#5E4F56] hover:text-[#3C3035]'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
      </div>

      {!health.configured && (
        <div className="bg-[#F7DDE5] border border-[#C97891]/40 rounded-2xl p-5 text-xs text-[#3C3035]">
          {t.setupNotice}
        </div>
      )}

      {needsMigration && (
        <div className="bg-[#F7DDE5] border border-[#C97891]/40 rounded-2xl p-5 text-xs text-[#3C3035]">
          {lang === 'bn'
            ? 'কুপন টাস্ক সংরক্ষণ চালু করতে অনুগ্রহ করে Supabase SQL Editor-এ supabase/migrations/006_user_accounts_and_rewards.sql রান করুন।'
            : 'Run supabase/migrations/006_user_accounts_and_rewards.sql in Supabase SQL Editor to enable saving personal coupon rewards.'}
        </div>
      )}

      {!memberUser && (
        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#3C3035]">
              {lang === 'bn'
                ? 'কুপন সংগ্রহ ও ওয়ালেটে সংরক্ষণের জন্য সাইন ইন করুন'
                : 'Sign in or create a free Baby Memory account to claim & save coupons'}
            </p>
            <p className="text-xs text-[#5E4F56]">
              {lang === 'bn'
                ? 'আপনার দৈনিক, সাপ্তাহিক ও মাসিক কুপনগুলো সরাসরি প্রোফাইলে জমা থাকবে এবং চেকআউটে ১-ক্লিকে ব্যবহার করতে পারবেন।'
                : 'Your Daily, Weekly, and Monthly coupon codes are saved directly to your wallet and apply with one click at checkout.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#3C3035] hover:bg-[#C97891] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.coupons.signInToClaim}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="bg-[#FFF8FA] border border-[#C97891] rounded-2xl p-4 flex items-center gap-2.5 text-sm font-medium text-[#3C3035]">
          <CheckCircle2 className="w-4 h-4 text-[#C97891] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-[#F7DDE5] border border-[#C97891] rounded-2xl p-4 text-xs font-medium text-[#3C3035]">
          {errorMsg}
        </div>
      )}

      {/* Reward Tasks Grid */}
      {loading && visibleTasks.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-[#F0DDE3] rounded-2xl p-6 h-52 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleTasks.map((task) => {
            const title = lang === 'bn' ? task.title_bn : task.title_en;
            const desc = lang === 'bn' ? task.description_bn : task.description_en;

            return (
              <div
                key={task.task_key}
                className="bg-white border border-[#F0DDE3] rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  {/* Quiet unboxed metadata line */}
                  <div className="flex items-center justify-between text-xs text-[#5E4F56]">
                    <span className="font-semibold text-[#C97891]">
                      {cadenceLabel(task.cadence)}
                    </span>
                    <span className="tabular-nums">
                      {task.period_key} · {task.valid_days}{' '}
                      {lang === 'bn' ? 'দিন' : 'days'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-display text-3xl font-semibold text-[#3C3035] tabular-nums">
                      {formatRewardAmount(task.discount_type, task.discount_value)}
                    </p>
                    <h2 className="text-base font-semibold text-[#3C3035]">{title}</h2>
                    <p className="text-xs text-[#5E4F56] leading-relaxed">{desc}</p>
                  </div>

                  <p className="text-xs text-[#5E4F56] tabular-nums">
                    {t.coupons.minOrder}: {formatMoney(task.min_order_amount, currency, lang)}
                  </p>
                </div>

                {/* Task Action Footer */}
                <div className="pt-4 border-t border-[#F0DDE3]">
                  {task.claimed && task.claimed_code ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between bg-[#FFF8FA] border border-[#E8A6B7] rounded-xl px-3.5 py-2">
                        <span className="font-mono text-xs font-semibold text-[#3C3035]">
                          {task.claimed_code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(task.claimed_code!)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#C97891] cursor-pointer"
                        >
                          {copiedCode === task.claimed_code ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>{t.coupons.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>{t.coupons.copyCode}</span>
                            </>
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectCouponForCheckout(task.claimed_code!, hasCartItems)}
                        className="w-full py-2.5 rounded-full bg-[#F7DDE5] hover:bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold cursor-pointer"
                      >
                        {hasCartItems ? t.coupons.useAtCheckout : t.cartCheckout.browseBtn}
                      </button>
                    </div>
                  ) : !memberUser ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('account')}
                      className="w-full py-2.5 rounded-full bg-[#F7DDE5] hover:bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold cursor-pointer"
                    >
                      {t.coupons.signInToClaim}
                    </button>
                  ) : !task.eligible ? (
                    <div className="space-y-2">
                      {task.requirement === 'explore' && (
                        <button
                          type="button"
                          onClick={() => onNavigate('shop')}
                          className="w-full py-2.5 rounded-full bg-[#FFF8FA] border border-[#E8A6B7] hover:bg-[#F7DDE5] text-[#3C3035] text-xs font-semibold cursor-pointer"
                        >
                          {lang === 'bn' ? 'কালেকশন ঘুরে আনলক করুন →' : 'Visit Shop to Unlock →'}
                        </button>
                      )}
                      {task.requirement === 'studio_guide' && (
                        <button
                          type="button"
                          onClick={() => onNavigate('how-it-works')}
                          className="w-full py-2.5 rounded-full bg-[#FFF8FA] border border-[#E8A6B7] hover:bg-[#F7DDE5] text-[#3C3035] text-xs font-semibold cursor-pointer"
                        >
                          {lang === 'bn' ? 'কীভাবে কাজ করে দেখুন →' : 'Read How It Works →'}
                        </button>
                      )}
                      {task.requirement === 'profile_complete' && (
                        <button
                          type="button"
                          onClick={() => onNavigate('account')}
                          className="w-full py-2.5 rounded-full bg-[#FFF8FA] border border-[#E8A6B7] hover:bg-[#F7DDE5] text-[#3C3035] text-xs font-semibold cursor-pointer"
                        >
                          {lang === 'bn' ? 'প্রোফাইল সম্পূর্ণ করুন →' : 'Complete Profile to Unlock →'}
                        </button>
                      )}
                      {task.requirement === 'monthly_order' && (
                        <button
                          type="button"
                          onClick={() => onNavigate('shop')}
                          className="w-full py-2.5 rounded-full bg-[#FFF8FA] border border-[#E8A6B7] hover:bg-[#F7DDE5] text-[#3C3035] text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
                        >
                          <Lock className="w-3.5 h-3.5 text-[#C97891]" />
                          <span>
                            {lang === 'bn' ? 'এই মাসে ১টি অর্ডার করে আনলক করুন' : 'Place 1 Order This Month'}
                          </span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={claimingKey === task.task_key || !health.configured}
                      onClick={() => handleClaim(task)}
                      className="w-full py-2.5 rounded-full bg-[#3C3035] hover:bg-[#C97891] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {claimingKey === task.task_key ? t.coupons.claimingBtn : t.coupons.claimBtn}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Member Coupon Wallet */}
      {memberUser && (
        <section className="space-y-5 pt-4 border-t border-[#F0DDE3]">
          <div className="flex items-center gap-2.5">
            <Ticket className="w-5 h-5 text-[#C97891]" />
            <h2 className="font-display text-3xl font-semibold text-[#3C3035]">
              {t.coupons.walletHeading}
            </h2>
          </div>

          {wallet.length === 0 ? (
            <div className="bg-white border border-[#F0DDE3] rounded-2xl p-8 text-center text-sm text-[#5E4F56]">
              {t.coupons.walletEmpty}
            </div>
          ) : (
            <div className="bg-white border border-[#F0DDE3] rounded-2xl divide-y divide-[#F0DDE3]">
              {wallet.map((c) => {
                const expired = Boolean(c.expires_at && new Date(c.expires_at) < new Date());
                const used =
                  !c.is_active || (c.max_uses != null && Number(c.used_count || 0) >= Number(c.max_uses));
                const ready = !expired && !used;

                return (
                  <div
                    key={c.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E4F56]">
                        <span className="font-semibold text-[#C97891]">
                          {ready
                            ? t.coupons.activeLabel
                            : used
                              ? t.coupons.usedLabel
                              : t.coupons.expiredLabel}
                        </span>
                        {c.source_cadence && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{cadenceLabel(c.source_cadence)}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {t.coupons.minOrder}: {formatMoney(c.min_order_amount, currency, lang)}
                        </span>
                        {c.expires_at && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {t.coupons.expires}: {new Date(c.expires_at).toLocaleDateString()}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap items-baseline gap-3">
                        <span className="font-mono text-base font-semibold text-[#3C3035]">
                          {c.code}
                        </span>
                        <span className="text-sm font-semibold text-[#C97891] tabular-nums">
                          {formatRewardAmount(c.discount_type, c.discount_value)}
                        </span>
                      </div>
                      {c.description && <p className="text-xs text-[#5E4F56]">{c.description}</p>}
                    </div>

                    {ready && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopy(c.code)}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#FFF8FA] border border-[#F0DDE3] text-xs font-semibold text-[#3C3035] cursor-pointer"
                        >
                          {copiedCode === c.code ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#C97891]" />
                              <span>{t.coupons.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-[#C97891]" />
                              <span>{t.coupons.copyCode}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectCouponForCheckout(c.code, hasCartItems)}
                          className="px-4 py-2 rounded-full bg-[#3C3035] hover:bg-[#C97891] text-white text-xs font-semibold cursor-pointer"
                        >
                          {hasCartItems ? t.coupons.useAtCheckout : t.cartCheckout.browseBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
