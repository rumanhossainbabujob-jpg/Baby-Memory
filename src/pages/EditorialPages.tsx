import { useState } from 'react';
import { Package, CheckCircle2, Mail, Phone, MapPin, MessageCircle, Facebook, Send, ChevronDown } from 'lucide-react';
import type { PageRoute, ReviewItem, SiteSettings } from '../types';
import { BRAND_IMAGES } from '../data/editorialDefaults';
import { ABOUT_STORY_BN, FAQ_ITEMS_BN, GALLERY_ITEMS_BN } from '../i18n/translations';
import { useLanguage } from '../i18n/LanguageContext';
import { SafeImage } from '../components/SafeImage';

export function HowItWorksPage({
  onNavigate,
}: {
  settings: SiteSettings;
  onNavigate: (route: PageRoute) => void;
}) {
  const { t } = useLanguage();

  return (
    <div className="max-w-6xl mx-auto px-6 sm:px-8 py-14 sm:py-18 space-y-14">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <p className="text-xs font-semibold text-[#C97891]">{t.editorial.howKicker}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
          {t.editorial.howHeading}
        </h1>
        <p className="text-sm sm:text-base text-[#8D7C83] leading-relaxed">
          {t.editorial.howSub}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {t.tenSteps.map((s) => (
          <div key={s.step} className="bg-white border border-[#F0DDE3] rounded-2xl p-6 flex gap-4">
            <span className="font-mono tabular-nums text-xs font-semibold text-[#C97891] bg-[#F7DDE5] w-9 h-9 rounded-full flex items-center justify-center shrink-0">
              {s.step}
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#3C3035] mb-1.5">{s.title}</h2>
              <p className="text-sm text-[#8D7C83] leading-relaxed">{s.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-[#F7DDE5]/60 border border-[#F0DDE3] rounded-2xl p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div>
          <h3 className="font-display text-2xl font-semibold text-[#3C3035]">{t.editorial.howBannerTitle}</h3>
          <p className="text-sm text-[#8D7C83] mt-1">{t.editorial.howBannerSub}</p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('fabric-guide')}
            className="px-5 py-3 rounded-full bg-white border border-[#F0DDE3] text-xs font-semibold text-[#3C3035] cursor-pointer"
          >
            {t.nav.fabricGuide}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('custom')}
            className="px-6 py-3 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer"
          >
            {t.home.startCustom}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FabricGuidePage({
  settings,
  onNavigate,
}: {
  settings: SiteSettings;
  onNavigate: (route: PageRoute) => void;
}) {
  const { t } = useLanguage();

  return (
    <div className="max-w-5xl mx-auto px-6 sm:px-8 py-14 sm:py-18 space-y-10">
      <div className="space-y-3">
        <p className="text-xs font-semibold text-[#C97891]">{t.editorial.fabricKicker}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
          {t.editorial.fabricHeading}
        </h1>
        <p className="text-sm sm:text-base text-[#8D7C83] max-w-2xl leading-relaxed">
          {t.editorial.fabricSub}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-7 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.editorial.whatWorksTitle}</h2>
          <ul className="space-y-2.5 text-sm text-[#8D7C83]">
            {t.editorial.whatWorksList.map((line, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#C97891] shrink-0 mt-0.5" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-7 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.editorial.packingTitle}</h2>
          <ul className="space-y-2.5 text-sm text-[#8D7C83]">
            {t.editorial.packingList.map((line, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <Package className="w-4 h-4 text-[#C97891] shrink-0 mt-0.5" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-white border border-[#F0DDE3] rounded-2xl p-7 sm:p-8 space-y-4">
        <p className="text-xs font-semibold text-[#C97891]">{t.editorial.courierDestKicker}</p>
        <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.editorial.courierDestHeading}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div className="space-y-1.5">
            <p className="font-semibold text-[#3C3035]">{settings.courier_recipient_name}</p>
            <p className="text-[#8D7C83]">{settings.courier_address}</p>
            {settings.courier_phone && <p className="font-mono text-[#3C3035]">{settings.courier_phone}</p>}
          </div>
          <p className="text-[#8D7C83] leading-relaxed">{settings.courier_instructions}</p>
        </div>
        <div className="pt-3 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('track-order')}
            className="px-5 py-2.5 rounded-full bg-[#3C3035] text-white text-xs font-semibold cursor-pointer"
          >
            {t.editorial.submitCourierLink}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="px-5 py-2.5 rounded-full bg-[#F7DDE5] text-[#3C3035] text-xs font-semibold cursor-pointer"
          >
            {t.editorial.chooseSizeLink}
          </button>
        </div>
      </div>
    </div>
  );
}

export function GalleryPage({
  settings,
  reviews,
}: {
  settings: SiteSettings;
  reviews: ReviewItem[];
}) {
  const { lang, t } = useLanguage();
  const [filter, setFilter] = useState('All');
  const items = settings.gallery_items || [];
  const categories = ['All', ...Array.from(new Set(items.map((i) => i.category)))];
  const visible = filter === 'All' ? items : items.filter((i) => i.category === filter);

  return (
    <div className="max-w-7xl mx-auto px-6 sm:px-8 py-14 sm:py-18 space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-semibold text-[#C97891] mb-2">{t.editorial.galleryKicker}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
            {t.editorial.galleryHeading}
          </h1>
          <p className="text-sm sm:text-base text-[#8D7C83] mt-2 max-w-xl">
            {t.editorial.gallerySub}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                filter === cat
                  ? 'bg-[#3C3035] text-white'
                  : 'bg-white border border-[#F0DDE3] text-[#8D7C83] hover:text-[#3C3035]'
              }`}
            >
              {cat === 'All' && lang === 'bn' ? 'সব' : cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
        {visible.map((item, idx) => {
          const bnGal = lang === 'bn' ? GALLERY_ITEMS_BN[idx] : null;
          return (
            <div key={idx} className="bg-white border border-[#F0DDE3] rounded-2xl overflow-hidden">
              <div className="grid grid-cols-2 gap-px bg-[#F0DDE3]">
                <div className="relative aspect-[4/3]">
                  <SafeImage src={item.beforeImage} alt={`${bnGal?.title || item.title} before`} className="w-full h-full object-cover" />
                  <span className="absolute bottom-2 left-2 bg-white/90 text-[#3C3035] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                    {t.editorial.outfitsTag}
                  </span>
                </div>
                <div className="relative aspect-[4/3]">
                  <SafeImage src={item.afterImage} alt={`${bnGal?.title || item.title} finished`} className="w-full h-full object-cover" />
                  <span className="absolute bottom-2 left-2 bg-[#E8A6B7] text-[#3C3035] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                    {t.editorial.blanketTag}
                  </span>
                </div>
              </div>
              <div className="p-5 space-y-1">
                <p className="text-xs text-[#C97891] font-medium">{item.category}</p>
                <h2 className="font-display text-xl font-semibold text-[#3C3035]">{bnGal?.title || item.title}</h2>
                <p className="text-xs text-[#8D7C83]">{bnGal?.garmentsUsed || item.garmentsUsed}</p>
              </div>
            </div>
          );
        })}
      </div>

      {reviews.length > 0 && (
        <div className="pt-8 border-t border-[#F0DDE3]">
          <h2 className="font-display text-3xl font-semibold text-[#3C3035] mb-6">{t.editorial.parentStories}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.map((rev) => (
              <div key={rev.id} className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-3">
                <p className="text-sm text-[#3C3035] leading-relaxed">&ldquo;{rev.quote}&rdquo;</p>
                <div className="pt-3 border-t border-[#F0DDE3] text-xs">
                  <p className="font-semibold text-[#3C3035]">{rev.customer_name}</p>
                  <p className="text-[#8D7C83]">{[rev.baby_age_label, rev.location].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AboutPage({
  settings,
  onNavigate,
}: {
  settings: SiteSettings;
  onNavigate: (route: PageRoute) => void;
}) {
  const { lang, t } = useLanguage();

  return (
    <div className="max-w-6xl mx-auto px-6 sm:px-8 py-14 sm:py-18 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-semibold text-[#C97891]">{t.editorial.aboutKicker}</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035] leading-tight">
            {t.tagline}
          </h1>
          <p className="text-sm sm:text-base text-[#8D7C83] leading-relaxed">
            {lang === 'bn' ? ABOUT_STORY_BN : settings.about_story}
          </p>
          <p className="text-sm text-[#8D7C83] leading-relaxed">
            {t.editorial.aboutExtra}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('custom')}
            className="px-6 py-3 rounded-full bg-[#E8A6B7] hover:bg-[#C97891] text-[#3C3035] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {t.editorial.aboutCta}
          </button>
        </div>

        <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[#F0DDE3] aspect-[16/10]">
          <SafeImage
            src={BRAND_IMAGES.heroArtisanStitching}
            alt="Artisan tailoring hands stitching baby clothing squares"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}

export function ContactPage({ settings }: { settings: SiteSettings }) {
  const { t } = useLanguage();
  const whatsappClean = (settings.whatsapp_number || '').replace(/[^\d+]/g, '');
  const whatsappUrl = whatsappClean ? `https://wa.me/${whatsappClean.replace('+', '')}` : 'https://wa.me/';

  return (
    <div className="max-w-5xl mx-auto px-6 sm:px-8 py-14 sm:py-18 space-y-10">
      <div className="space-y-3">
        <p className="text-xs font-semibold text-[#C97891]">{t.editorial.contactKicker}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
          {t.editorial.contactHeading}
        </h1>
        <p className="text-sm sm:text-base text-[#8D7C83] max-w-2xl">
          {t.editorial.contactSub}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-7 space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.editorial.studioDesk}</h2>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#C97891] shrink-0 mt-1" />
              <div>
                <p className="font-semibold text-[#3C3035]">{settings.courier_recipient_name}</p>
                <p className="text-[#8D7C83]">{settings.courier_address}</p>
              </div>
            </div>
            {settings.courier_phone && (
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#C97891] shrink-0" />
                <span className="font-mono text-[#3C3035]">{settings.courier_phone}</span>
              </div>
            )}
            {settings.support_email && (
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#C97891] shrink-0" />
                <a href={`mailto:${settings.support_email}`} className="text-[#3C3035] hover:text-[#C97891]">
                  {settings.support_email}
                </a>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-7 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.editorial.instantMsg}</h2>
          <p className="text-sm text-[#8D7C83]">{t.editorial.instantMsgSub}</p>
          <div className="space-y-3 pt-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-4 rounded-xl bg-[#FFF8FA] border border-[#F0DDE3] hover:border-[#C97891] transition-colors"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-[#3C3035]">
                <MessageCircle className="w-4 h-4 text-[#C97891]" />
                {t.editorial.whatsappSupport}
              </span>
              <span className="text-xs text-[#C97891]">{t.editorial.openChat}</span>
            </a>
            <a
              href={settings.messenger_url || 'https://m.me'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-4 rounded-xl bg-[#FFF8FA] border border-[#F0DDE3] hover:border-[#C97891] transition-colors"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-[#3C3035]">
                <Send className="w-4 h-4 text-[#C97891]" />
                {t.editorial.messengerSupport}
              </span>
              <span className="text-xs text-[#C97891]">{t.editorial.messageUs}</span>
            </a>
            <a
              href={settings.facebook_url || 'https://facebook.com'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-4 rounded-xl bg-[#FFF8FA] border border-[#F0DDE3] hover:border-[#C97891] transition-colors"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-[#3C3035]">
                <Facebook className="w-4 h-4 text-[#C97891]" />
                {t.editorial.fbPage}
              </span>
              <span className="text-xs text-[#C97891]">{t.editorial.visitPage}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FaqPage({ settings }: { settings: SiteSettings }) {
  const { lang, t } = useLanguage();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const items = lang === 'bn' ? FAQ_ITEMS_BN : settings.faq_items || [];

  return (
    <div className="max-w-4xl mx-auto px-6 sm:px-8 py-14 sm:py-18 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#C97891]">{t.editorial.faqKicker}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
          {t.editorial.faqHeading}
        </h1>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={idx} className="bg-white border border-[#F0DDE3] rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? null : idx)}
                className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <span className="text-base font-semibold text-[#3C3035]">{item.q}</span>
                <ChevronDown className={`w-4 h-4 text-[#C97891] transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>
              {open && <div className="px-6 pb-5 text-sm text-[#8D7C83] leading-relaxed">{item.a}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PrivacyPolicyPage({ settings }: { settings: SiteSettings }) {
  const { lang, t } = useLanguage();
  return (
    <div className="max-w-4xl mx-auto px-6 sm:px-8 py-14 sm:py-18 space-y-6">
      <h1 className="font-display text-4xl font-semibold text-[#3C3035]">{t.editorial.privacyHeading}</h1>
      <div className="bg-white border border-[#F0DDE3] rounded-2xl p-8 space-y-4 text-sm text-[#8D7C83] leading-relaxed">
        {lang === 'bn' ? (
          <>
            <p>
              <strong className="text-[#3C3035]">অ্যাকাউন্ট ছাড়া গেস্ট অর্ডার:</strong> {t.brandName}-তে কোনো গ্রাহক নিবন্ধন বা পাসওয়ার্ড প্রয়োজন হয় না। আপনার নাম, মোবাইল নম্বর ও ঠিকানা শুধুমাত্র শিশুর পোশাক ও তৈরি কম্বল কুরিয়ারে আদান-প্রদানের জন্য ব্যবহার করা হয়।
            </p>
            <p>
              <strong className="text-[#3C3035]">ব্যক্তিগত ছবির সুরক্ষা:</strong> কাস্টম অর্ডারের রেফারেন্স ছবি ও পেমেন্ট স্ক্রিনশট সুপাবেজের প্রাইভেট স্টোরেজ বাকেটে সংরক্ষিত থাকে এবং শুধুমাত্র স্টুডিও অ্যাডমিন যাচাইয়ের জন্য দেখতে পারেন।
            </p>
            <p>
              <strong className="text-[#3C3035]">অর্ডার ট্র্যাকিং গোপনীয়তা:</strong> অর্ডার ট্র্যাক করতে অর্ডার আইডি ও ম্যাচিং মোবাইল নম্বর উভয়ই প্রয়োজন হয় এবং শুধুমাত্র প্রয়োজনীয় অগ্রগতির তথ্য দেখানো হয়।
            </p>
          </>
        ) : (
          <>
            <p>
              <strong className="text-[#3C3035]">Guest Ordering Without Accounts:</strong> {settings.brand_name} does not require customer registration or passwords. Your delivery name, phone numbers, and shipping address are collected solely to coordinate courier pickup/delivery of your baby&apos;s clothes and finished blanket.
            </p>
            <p>
              <strong className="text-[#3C3035]">Private File Protection:</strong> Reference outfit photographs and manual payment proofs uploaded during customization or checkout are stored in private access-controlled storage buckets and are visible only to the studio administrator for order verification.
            </p>
            <p>
              <strong className="text-[#3C3035]">Order Tracking Privacy:</strong> Our tracking tool requires both your unique non-sequential Order ID and matching phone number, and displays only essential production and courier milestones.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export function TermsPage() {
  const { lang, t } = useLanguage();
  return (
    <div className="max-w-4xl mx-auto px-6 sm:px-8 py-14 sm:py-18 space-y-6">
      <h1 className="font-display text-4xl font-semibold text-[#3C3035]">{t.editorial.termsHeading}</h1>
      <div className="bg-white border border-[#F0DDE3] rounded-2xl p-8 space-y-4 text-sm text-[#8D7C83] leading-relaxed">
        {lang === 'bn' ? (
          <>
            <p>
              <strong className="text-[#3C3035]">১. আসল পোশাক পাঠানো বাধ্যতামূলক:</strong> প্রতিটি মেমরি কম্বল গ্রাহকের পাঠানো শিশুর আসল পোশাক থেকে তৈরি করা হয়। পোশাক না পাঠালে কম্বল তৈরি বা ডেলিভারি করা সম্ভব নয়।
            </p>
            <p>
              <strong className="text-[#3C3035]">২. কাপড় পরীক্ষা ও গ্রহণ:</strong> কুরিয়ার ট্র্যাকিং নম্বর জমা দিলে শুধু পার্সেল পাঠানো বোঝায়; স্টুডিও অ্যাডমিন পোশাক হাতে পেয়ে যাচাই করার পরই কাজ শুরু হয়।
            </p>
            <p>
              <strong className="text-[#3C3035]">৩. ম্যানুয়াল পেমেন্ট যাচাই:</strong> bKash, Nagad বা ব্যাংক ট্রান্সফার স্টুডিও অ্যাডমিন ম্যানুয়ালি যাচাই করার পরই Verified হিসেবে চিহ্নিত হয়।
            </p>
            <p>
              <strong className="text-[#3C3035]">৪. হস্তশিল্পের স্বতন্ত্রতা:</strong> প্রতিটি কম্বল আলাদা আলাদা পোশাক থেকে হাতে তৈরি হওয়ায় নকশা ও সেলাই প্রতিটি পরিবারের জন্য অনন্য।
            </p>
          </>
        ) : (
          <>
            <p>
              <strong className="text-[#3C3035]">1. Physical Garment Requirement:</strong> Every Baby Memory blanket is crafted from the customer&apos;s own baby clothes. Customers must courier the required minimum garment quantity to our studio address after ordering. No blanket can be crafted or shipped without physical clothes.
            </p>
            <p>
              <strong className="text-[#3C3035]">2. Fabric Inspection &amp; Acceptance:</strong> Submitting a courier tracking number records parcel dispatch, not studio acceptance. Production timelines begin only after our Admin inspects and confirms physical receipt of usable garments.
            </p>
            <p>
              <strong className="text-[#3C3035]">3. Manual Payment Verification:</strong> Manual transfers via bKash, Nagad, or Bank Transfer enter a &ldquo;Pending Verification&rdquo; queue and are never automatically marked verified from an uploaded screenshot.
            </p>
            <p>
              <strong className="text-[#3C3035]">4. Handmade Variation:</strong> Because every keepsake blanket is tailored from unique baby fabrics, block layout and quilting nuances are bespoke to each family&apos;s parcel.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
