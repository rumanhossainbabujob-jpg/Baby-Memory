import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ShoppingBag,
  Menu,
  X,
  MessageCircle,
  Facebook,
  Send,
  Check,
  Globe,
  User,
  ChevronDown,
  PackageCheck,
  Ticket,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import type { HealthStatus, PageRoute, SiteSettings } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { getNameInitial } from '../lib/localAvatar';

interface LayoutProps {
  children: ReactNode;
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  cartCount: number;
  onOpenCartDrawer: () => void;
  settings: SiteSettings;
  health: HealthStatus;
  memberUser?: { email: string; fullName?: string } | null;
  memberAvatarUrl?: string;
  isAdmin?: boolean;
  onMemberSignOut?: () => void;
}

export function Layout({
  children,
  currentRoute,
  onNavigate,
  cartCount,
  onOpenCartDrawer,
  settings,
  health,
  memberUser,
  memberAvatarUrl,
  isAdmin = false,
  onMemberSignOut,
}: LayoutProps) {
  const { lang, setLang, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [aboutMenuOpen, setAboutMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const aboutMenuRef = useRef<HTMLDivElement | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterState, setNewsletterState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [newsletterMessage, setNewsletterMessage] = useState('');

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (aboutMenuRef.current && !aboutMenuRef.current.contains(e.target as Node)) {
        setAboutMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const aboutSubRoutes: Array<{ label: string; route: PageRoute }> = [
    { label: t.nav.about, route: 'about' },
    { label: t.nav.howItWorks, route: 'how-it-works' },
    { label: t.nav.fabricGuide, route: 'fabric-guide' },
    { label: t.nav.gallery, route: 'gallery' },
    { label: t.nav.faq, route: 'faq' },
    { label: t.nav.contact, route: 'contact' },
  ];

  const isAboutGroupActive = aboutSubRoutes.some((item) => item.route === currentRoute);

  const handleNavClick = (route: PageRoute) => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    setAboutMenuOpen(false);
    onNavigate(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    if (!health.configured) {
      setNewsletterState('error');
      setNewsletterMessage(t.footer.needSetupNewsletter);
      return;
    }
    setNewsletterState('saving');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not subscribe.');
      setNewsletterState('saved');
      setNewsletterMessage(t.footer.joinedMsg);
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterState('error');
      setNewsletterMessage((err as Error).message);
    }
  };

  const whatsappClean = (settings.whatsapp_number || '').replace(/[^\d+]/g, '');
  const whatsappUrl = whatsappClean ? `https://wa.me/${whatsappClean.replace('+', '')}` : 'https://wa.me/';
  const facebookUrl = settings.facebook_url || 'https://facebook.com';
  const messengerUrl = settings.messenger_url || 'https://m.me';

  const brandDisplay = lang === 'bn' ? t.brandName : settings.brand_name || t.brandName;
  const taglineDisplay = lang === 'bn' ? t.tagline : settings.tagline || t.tagline;
  const memberFirstName = memberUser?.fullName?.trim().split(' ')[0] || memberUser?.email?.split('@')[0] || '';
  const memberInitial = getNameInitial(memberUser?.fullName, memberUser?.email);
  const isAccountRoute = currentRoute === 'account' || currentRoute === 'order-history';

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF8FA] text-[#3C3035]">
      {/* Three-Zone Top Bar */}
      <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#F0DDE3]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#3C3035] hover:text-[#C97891] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {brandDisplay}
          </button>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#5E4F56]">
            {[
              { label: t.nav.home, route: 'home' as PageRoute },
              { label: t.nav.shop, route: 'shop' as PageRoute },
            ].map((item) => {
              const active = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNavClick(item.route)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#3C3035] font-semibold' : 'hover:text-[#3C3035]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#C97891] rounded-full" />
                  )}
                </button>
              );
            })}

            <div ref={aboutMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAboutMenuOpen((prev) => !prev)}
                className={`relative py-1 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isAboutGroupActive ? 'text-[#3C3035] font-semibold' : 'hover:text-[#3C3035]'
                }`}
              >
                <span>{t.nav.about}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                {isAboutGroupActive && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#C97891] rounded-full" />
                )}
              </button>

              {aboutMenuOpen && (
                <div className="absolute left-0 mt-2 w-52 bg-white border border-[#F0DDE3] rounded-2xl shadow-xl p-2 space-y-1 z-50">
                  {aboutSubRoutes.map((sub) => (
                    <button
                      key={sub.route}
                      type="button"
                      onClick={() => handleNavClick(sub.route)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                        currentRoute === sub.route
                          ? 'bg-[#FFF8FA] text-[#C97891] font-semibold'
                          : 'text-[#3C3035] hover:bg-[#FFF8FA]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {[
              { label: t.nav.trackOrder, route: 'track-order' as PageRoute },
              { label: t.nav.getCoupon, route: 'coupons' as PageRoute },
            ].map((item) => {
              const active = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNavClick(item.route)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#3C3035] font-semibold' : 'hover:text-[#3C3035]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#C97891] rounded-full" />
                  )}
                </button>
              );
            })}

            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavClick('admin')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  currentRoute === 'admin' || currentRoute === 'admin-quick-order'
                    ? 'bg-[#3C3035] text-white'
                    : 'bg-[#F7DDE5] hover:bg-[#E8A6B7] text-[#3C3035]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#C97891]" />
                <span>{t.nav.admin}</span>
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCartDrawer}
              className="inline-flex items-center gap-2 bg-[#F7DDE5] hover:bg-[#E8A6B7] text-[#3C3035] font-medium text-sm px-3.5 sm:px-4 py-2.5 rounded-full transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-[#C97891]" />
              <span className="hidden xs:inline sm:inline">{t.nav.bag}</span>
              <span className="font-mono tabular-nums text-xs font-semibold">({cartCount})</span>
            </button>

            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-label={memberUser ? `${memberFirstName} account menu` : t.nav.signIn}
                className={`inline-flex items-center gap-1.5 text-sm font-medium rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  memberUser ? 'p-1 pr-2.5' : 'p-1 pr-2.5 sm:pr-3'
                } ${
                  isAccountRoute
                    ? 'bg-[#FFF8FA] border-[#C97891] text-[#3C3035] font-semibold'
                    : 'bg-white border-[#F0DDE3] text-[#3C3035] hover:border-[#E8A6B7]'
                }`}
              >
                {memberUser ? (
                  memberAvatarUrl ? (
                    <img
                      src={memberAvatarUrl}
                      alt={memberFirstName}
                      className="w-8 h-8 rounded-full object-cover border border-[#E8A6B7]"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-[#3C3035] text-white text-xs font-semibold flex items-center justify-center">
                      {memberInitial}
                    </span>
                  )
                ) : (
                  <span className="w-8 h-8 rounded-full bg-[#FFF8FA] border border-[#F0DDE3] text-[#C97891] flex items-center justify-center">
                    <User className="w-4 h-4" />
                  </span>
                )}
                <span className="hidden sm:inline max-w-[96px] truncate text-xs font-semibold">
                  {memberUser ? memberFirstName : t.nav.signIn}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white border border-[#F0DDE3] rounded-2xl shadow-xl p-2 space-y-1 z-50">
                  {memberUser && (
                    <div className="px-3 py-2.5 border-b border-[#F0DDE3] mb-1 flex items-center gap-2.5">
                      {memberAvatarUrl ? (
                        <img
                          src={memberAvatarUrl}
                          alt={memberFirstName}
                          className="w-9 h-9 rounded-full object-cover border border-[#E8A6B7] shrink-0"
                        />
                      ) : (
                        <span className="w-9 h-9 rounded-full bg-[#3C3035] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                          {memberInitial}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#3C3035] truncate">
                          {memberUser.fullName || memberFirstName}
                        </p>
                        <p className="text-[11px] text-[#5E4F56] truncate">{memberUser.email}</p>
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => handleNavClick('order-history')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#3C3035] hover:bg-[#FFF8FA] cursor-pointer"
                  >
                    <PackageCheck className="w-4 h-4 text-[#C97891]" />
                    <span>{t.nav.orderHistory}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('account')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#3C3035] hover:bg-[#FFF8FA] cursor-pointer"
                  >
                    <User className="w-4 h-4 text-[#C97891]" />
                    <span>{memberUser ? t.nav.profile : `${t.nav.signIn} / ${t.account.registerTab}`}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('coupons')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#3C3035] hover:bg-[#FFF8FA] cursor-pointer"
                  >
                    <Ticket className="w-4 h-4 text-[#C97891]" />
                    <span>{t.nav.getCoupon}</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleNavClick('admin')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#C97891] bg-[#FFF8FA] hover:bg-[#F7DDE5] cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#C97891]" />
                      <span>{t.nav.admin}</span>
                    </button>
                  )}
                  {memberUser && onMemberSignOut && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onMemberSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#5E4F56] hover:text-[#C97891] hover:bg-[#FFF8FA] border-t border-[#F0DDE3] mt-1 pt-2.5 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t.nav.signOut}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden w-10 h-10 rounded-full border border-[#F0DDE3] flex items-center justify-center text-[#3C3035] hover:bg-[#FFF8FA] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Clean Streamlined Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#F0DDE3] bg-white px-6 py-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F0DDE3]">
              <span className="text-xs font-semibold text-[#5E4F56] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#C97891]" />
                Language / ভাষা
              </span>
              <div className="inline-flex p-0.5 rounded-full bg-[#FFF8FA] border border-[#F0DDE3]">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    lang === 'en' ? 'bg-[#E8A6B7] text-[#3C3035]' : 'text-[#5E4F56]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    lang === 'bn' ? 'bg-[#E8A6B7] text-[#3C3035]' : 'text-[#5E4F56]'
                  }`}
                >
                  বাংলা
                </button>
              </div>
            </div>

            <div className="space-y-1">
              {[
                { label: t.nav.home, route: 'home' as PageRoute },
                { label: t.nav.shop, route: 'shop' as PageRoute },
                { label: t.nav.trackOrder, route: 'track-order' as PageRoute },
                { label: t.nav.getCoupon, route: 'coupons' as PageRoute },
                { label: t.nav.orderHistory, route: 'order-history' as PageRoute },
                {
                  label: memberUser ? `${t.nav.profile} (${memberFirstName})` : `${t.nav.signIn} / ${t.account.registerTab}`,
                  route: 'account' as PageRoute,
                },
                ...(isAdmin ? [{ label: t.nav.admin, route: 'admin' as PageRoute }] : []),
              ].map((item) => (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNavClick(item.route)}
                  className={`block w-full text-left py-2.5 px-3 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    currentRoute === item.route
                      ? 'bg-[#FFF8FA] text-[#C97891] font-semibold'
                      : 'text-[#3C3035] hover:bg-[#FFF8FA]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-[#F0DDE3] grid grid-cols-2 gap-2 text-xs text-[#5E4F56]">
              {[
                { label: t.nav.about, route: 'about' as PageRoute },
                { label: t.nav.howItWorks, route: 'how-it-works' as PageRoute },
                { label: t.nav.fabricGuide, route: 'fabric-guide' as PageRoute },
                { label: t.nav.gallery, route: 'gallery' as PageRoute },
                { label: t.nav.faq, route: 'faq' as PageRoute },
                { label: t.nav.contact, route: 'contact' as PageRoute },
              ].map((sub) => (
                <button
                  key={sub.route}
                  type="button"
                  onClick={() => handleNavClick(sub.route)}
                  className="text-left py-1.5 px-2 hover:text-[#3C3035] cursor-pointer"
                >
                  {sub.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Fixed Floating Bilingual Language Switcher (Bottom-Left) */}
      <div
        className="no-print fixed bottom-5 left-5 z-40 inline-flex items-center p-1 rounded-full bg-white/95 backdrop-blur-md border border-[#F0DDE3] shadow-md"
        role="group"
        aria-label="Language switcher"
      >
        <button
          type="button"
          onClick={() => setLang('en')}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            lang === 'en'
              ? 'bg-[#E8A6B7] text-[#3C3035]'
              : 'text-[#5E4F56] hover:text-[#3C3035]'
          }`}
        >
          EN
        </button>
        <button
          type="button"
          onClick={() => setLang('bn')}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            lang === 'bn'
              ? 'bg-[#E8A6B7] text-[#3C3035]'
              : 'text-[#5E4F56] hover:text-[#3C3035]'
          }`}
        >
          বাংলা
        </button>
      </div>

      {/* Fixed Floating Support Buttons (Bottom-Right: WhatsApp, Messenger, Facebook) */}
      <div className="no-print fixed bottom-5 right-5 z-40 flex flex-col gap-2.5">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          title="WhatsApp Support"
          className="w-11 h-11 rounded-full bg-white border border-[#F0DDE3] shadow-md hover:shadow-lg hover:bg-[#F7DDE5] text-[#3C3035] flex items-center justify-center transition-all duration-150"
        >
          <MessageCircle className="w-5 h-5 text-[#C97891]" />
        </a>
        <a
          href={messengerUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Message on Messenger"
          title="Messenger Support"
          className="w-11 h-11 rounded-full bg-white border border-[#F0DDE3] shadow-md hover:shadow-lg hover:bg-[#F7DDE5] text-[#3C3035] flex items-center justify-center transition-all duration-150"
        >
          <Send className="w-4 h-4 text-[#C97891]" />
        </a>
        <a
          href={facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit Facebook Page"
          title="Facebook Page"
          className="w-11 h-11 rounded-full bg-white border border-[#F0DDE3] shadow-md hover:shadow-lg hover:bg-[#F7DDE5] text-[#3C3035] flex items-center justify-center transition-all duration-150"
        >
          <Facebook className="w-4 h-4 text-[#C97891]" />
        </a>
      </div>

      {/* Boutique Footer */}
      <footer className="no-print bg-white border-t border-[#F0DDE3] mt-20">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <div className="font-display text-3xl font-semibold text-[#3C3035]">
              {brandDisplay}
            </div>
            <p className="text-sm text-[#5E4F56] leading-relaxed max-w-sm">
              {taglineDisplay}
            </p>
            <div className="pt-2 text-xs text-[#5E4F56] space-y-1">
              <p className="font-medium text-[#3C3035]">{t.footer.courierDesk}</p>
              <p>{settings.courier_recipient_name}</p>
              <p>{settings.courier_address}</p>
              {settings.courier_phone && <p className="font-mono">{settings.courier_phone}</p>}
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#3C3035]">{t.footer.collection}</p>
            <ul className="space-y-2 text-sm text-[#5E4F56]">
              <li>
                <button type="button" onClick={() => handleNavClick('shop')} className="hover:text-[#C97891] cursor-pointer">
                  {t.nav.shop}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavClick('gallery')} className="hover:text-[#C97891] cursor-pointer">
                  {t.nav.gallery}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavClick('cart')} className="hover:text-[#C97891] cursor-pointer">
                  {t.nav.cart}
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#3C3035]">{t.footer.customerCare}</p>
            <ul className="space-y-2 text-sm text-[#5E4F56]">
              <li>
                <button type="button" onClick={() => handleNavClick('how-it-works')} className="hover:text-[#C97891] cursor-pointer">
                  {t.nav.howItWorks}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavClick('fabric-guide')} className="hover:text-[#C97891] cursor-pointer">
                  {t.nav.fabricGuide}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavClick('track-order')} className="hover:text-[#C97891] cursor-pointer">
                  {t.nav.trackOrder}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavClick('faq')} className="hover:text-[#C97891] cursor-pointer">
                  {t.nav.faq}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavClick('about')} className="hover:text-[#C97891] cursor-pointer">
                  {t.nav.about}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNavClick('contact')} className="hover:text-[#C97891] cursor-pointer">
                  {t.nav.contact}
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#3C3035]">{t.footer.atelierNotes}</p>
            <p className="text-sm text-[#5E4F56] leading-relaxed">
              {t.footer.newsletterDesc}
            </p>
            <form onSubmit={handleNewsletter} className="flex gap-2">
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={t.footer.emailPlaceholder}
                aria-label="Email address for atelier notes"
                className="flex-1 min-w-0 px-3.5 py-2 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-full focus:outline-none focus:border-[#C97891]"
              />
              <button
                type="submit"
                disabled={newsletterState === 'saving'}
                className="px-4 py-2 rounded-full bg-[#E8A6B7] hover:bg-[#C97891] text-[#3C3035] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {newsletterState === 'saving' ? t.footer.saving : t.footer.join}
              </button>
            </form>
            {newsletterMessage && (
              <p className={`text-xs flex items-center gap-1 ${newsletterState === 'saved' ? 'text-[#3C3035]' : 'text-[#C97891]'}`}>
                {newsletterState === 'saved' && <Check className="w-3.5 h-3.5" />}
                {newsletterMessage}
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-[#F0DDE3] px-6 sm:px-8 py-5 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5E4F56]">
          <p>© {new Date().getFullYear()} {brandDisplay}. {t.footer.copyright}</p>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => handleNavClick('privacy')} className="hover:text-[#3C3035] cursor-pointer">
              {t.nav.privacy}
            </button>
            <button type="button" onClick={() => handleNavClick('terms')} className="hover:text-[#3C3035] cursor-pointer">
              {t.nav.terms}
            </button>
            <button type="button" onClick={() => handleNavClick('admin')} className="hover:text-[#C97891] font-medium cursor-pointer">
              {t.nav.admin}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
