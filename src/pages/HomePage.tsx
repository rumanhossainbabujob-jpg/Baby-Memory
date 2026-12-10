import { useState } from 'react';
import { ArrowRight, PackageCheck, Scissors, Sparkles, ChevronDown } from 'lucide-react';
import type { HomepageSlide, PageRoute, Product, ReviewItem, SiteSettings } from '../types';
import { PRODUCT_BN_MAP, formatMoney } from '../data/editorialDefaults';
import { FAQ_ITEMS_BN, GALLERY_ITEMS_BN } from '../i18n/translations';
import { useLanguage } from '../i18n/LanguageContext';
import { HeroSlider } from '../components/HeroSlider';
import { SafeImage } from '../components/SafeImage';

interface HomePageProps {
  slides: HomepageSlide[];
  products: Product[];
  reviews: ReviewItem[];
  settings: SiteSettings;
  onNavigate: (route: PageRoute) => void;
  onSelectProduct: (product: Product) => void;
}

export function HomePage({
  slides,
  products,
  reviews,
  settings,
  onNavigate,
  onSelectProduct,
}: HomePageProps) {
  const { lang, t } = useLanguage();
  const featured = products.filter((p) => p.is_featured).slice(0, 3);
  const displayProducts = featured.length > 0 ? featured : products.slice(0, 3);

  const firstProductSizes = displayProducts[0]?.blanket_sizes || [];
  const [selectedSizeCode, setSelectedSizeCode] = useState<string>(
    firstProductSizes[1]?.size_code || firstProductSizes[0]?.size_code || 'M'
  );
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const selectedSize =
    firstProductSizes.find((s) => s.size_code === selectedSizeCode) || firstProductSizes[0];

  const faqList = lang === 'bn' ? FAQ_ITEMS_BN : settings.faq_items || [];

  return (
    <div>
      {/* 1. Full-Width 4-Slide Editorial Hero */}
      <HeroSlider slides={slides} onNavigate={onNavigate} />

      {/* 2. Featured Collection Grid */}
      <section className="max-w-7xl mx-auto px-6 sm:px-8 py-18 sm:py-22">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#C97891] mb-2">
              {t.home.signatureKicker}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#3C3035]" style={{ textWrap: 'balance' }}>
              {t.home.featuredHeading}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#C97891] hover:text-[#3C3035] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{t.home.exploreAll}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {displayProducts.map((product) => {
            const primaryImg =
              product.product_images?.find((img) => img.is_primary)?.image_url ||
              product.product_images?.[0]?.image_url;
            const prices = (product.blanket_sizes || []).map((s) => Number(s.price)).filter((p) => p > 0);
            const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
            const bnProd = lang === 'bn' ? PRODUCT_BN_MAP[product.slug] : undefined;

            return (
              <article
                key={product.id}
                onClick={() => onSelectProduct(product)}
                className="group bg-white rounded-2xl border border-[#F0DDE3] overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(201,120,145,0.12)]"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#FFF8FA]">
                  <SafeImage
                    src={primaryImg}
                    alt={bnProd?.title || product.title}
                    fallbackTitle={bnProd?.title || product.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-6 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-[#5E4F56]">
                    <span>{bnProd?.category || product.category?.name || 'Memory Quilt'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {product.blanket_sizes?.length || 0} {t.home.sizesLabel}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#3C3035] leading-snug">
                    {bnProd?.title || product.title}
                  </h3>
                  <p className="text-sm text-[#5E4F56] line-clamp-2 leading-relaxed">
                    {bnProd?.subtitle || product.subtitle || product.description}
                  </p>
                  <div className="pt-3 flex items-center justify-between border-t border-[#F0DDE3]">
                    <span className="text-sm font-semibold text-[#3C3035] tabular-nums">
                      {minPrice > 0
                        ? `${t.home.fromLabel} ${formatMoney(minPrice, settings.currency, lang)}`
                        : t.home.priceSetByStudio}
                    </span>
                    <span className="text-xs font-semibold text-[#C97891] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      {t.home.selectSize} <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Most Important Business Rule + Blanket Size Selector */}
      <section className="bg-white border-y border-[#F0DDE3] py-18 sm:py-22">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs font-semibold tracking-wide text-[#C97891]">
                {t.home.essentialKicker}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#3C3035] leading-tight" style={{ textWrap: 'balance' }}>
                {t.home.heartHeading}
              </h2>
              <p className="text-sm sm:text-base text-[#5E4F56] leading-relaxed">
                {t.home.heartBody}
              </p>

              {/* Interactive Size Selector */}
              <div className="bg-[#FFF8FA] border border-[#F0DDE3] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#3C3035]">{t.home.sizeGuideTitle}</span>
                  <span className="text-xs text-[#5E4F56]">{t.home.fixedPricingNote}</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {firstProductSizes.map((size) => {
                    const active = size.size_code === selectedSize?.size_code;
                    return (
                      <button
                        key={size.id}
                        type="button"
                        onClick={() => setSelectedSizeCode(size.size_code)}
                        className={`py-2.5 px-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#E8A6B7] border-[#C97891] text-[#3C3035]'
                            : 'bg-white border-[#F0DDE3] text-[#5E4F56] hover:text-[#3C3035]'
                        }`}
                      >
                        {size.label}
                      </button>
                    );
                  })}
                </div>
                {selectedSize && (
                  <div className="pt-2 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#5E4F56]">{t.home.dimensions}</span>
                      <span className="font-medium text-[#3C3035] tabular-nums">{selectedSize.dimensions}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5E4F56]">{t.home.requiredClothes}</span>
                      <span className="font-medium text-[#3C3035] tabular-nums">
                        {selectedSize.min_clothes_qty}–{selectedSize.max_clothes_qty || selectedSize.min_clothes_qty + 6} {t.home.outfitsUnit}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5E4F56]">{t.home.handmadeTimeline}</span>
                      <span className="font-medium text-[#3C3035] tabular-nums">
                        {selectedSize.production_days_min}–{selectedSize.production_days_max} {t.home.daysAfterReceipt}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#F0DDE3]">
                      <span className="font-semibold text-[#3C3035]">{t.home.classicPrice}</span>
                      <span className="font-semibold text-[#C97891] tabular-nums">
                        {formatMoney(selectedSize.price, settings.currency, lang)}
                      </span>
                    </div>
                  </div>
                )}
                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('custom')}
                    className="flex-1 bg-[#3C3035] hover:bg-[#C97891] text-white text-xs font-semibold py-3 px-4 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.home.startCustom}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('fabric-guide')}
                    className="border border-[#F0DDE3] hover:border-[#C97891] text-[#3C3035] text-xs font-semibold py-3 px-4 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t.home.fabricGuideBtn}
                  </button>
                </div>
              </div>

              <div className="pt-1 text-xs text-[#5E4F56] space-y-1">
                <p className="font-semibold text-[#3C3035]">{t.home.courierReceiving}</p>
                <p>{settings.courier_recipient_name} · {settings.courier_address}</p>
              </div>
            </div>

            {/* 10-Step Process Grid */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {t.tenSteps.map((item) => (
                <div
                  key={item.step}
                  className="bg-[#FFF8FA] border border-[#F0DDE3] rounded-2xl p-5 flex gap-4 items-start"
                >
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#C97891] bg-[#F7DDE5] w-8 h-8 rounded-full flex items-center justify-center shrink-0">
                    {item.step}
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-[15px] font-semibold text-[#3C3035] mb-1">{item.title}</h3>
                    <p className="text-[13px] text-[#5E4F56] leading-relaxed">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Before & After Craftsmanship + Parent Testimonials */}
      <section className="max-w-7xl mx-auto px-6 sm:px-8 py-18 sm:py-22">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center mb-14">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#C97891]">
              {t.home.beforeAfterKicker}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#3C3035]" style={{ textWrap: 'balance' }}>
              {t.home.beforeAfterHeading}
            </h2>
            <p className="text-sm sm:text-base text-[#5E4F56] leading-relaxed">
              {t.home.beforeAfterBody}
            </p>
            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[#F0DDE3]">
              <div>
                <Scissors className="w-4 h-4 text-[#C97891] mb-1.5" />
                <p className="text-xs font-semibold text-[#3C3035]">{t.home.pillar1Title}</p>
                <p className="text-xs text-[#5E4F56]">{t.home.pillar1Sub}</p>
              </div>
              <div>
                <PackageCheck className="w-4 h-4 text-[#C97891] mb-1.5" />
                <p className="text-xs font-semibold text-[#3C3035]">{t.home.pillar2Title}</p>
                <p className="text-xs text-[#5E4F56]">{t.home.pillar2Sub}</p>
              </div>
              <div>
                <Sparkles className="w-4 h-4 text-[#C97891] mb-1.5" />
                <p className="text-xs font-semibold text-[#3C3035]">{t.home.pillar3Title}</p>
                <p className="text-xs text-[#5E4F56]">{t.home.pillar3Sub}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {(settings.gallery_items || []).slice(0, 2).map((gal, idx) => {
              const bnGal = lang === 'bn' ? GALLERY_ITEMS_BN[idx] : null;
              return (
                <div
                  key={idx}
                  className="bg-white border border-[#F0DDE3] rounded-2xl overflow-hidden"
                >
                  <div className="grid grid-cols-2 gap-px bg-[#F0DDE3]">
                    <div className="relative aspect-[4/3] bg-[#FFF8FA]">
                      <SafeImage src={gal.beforeImage} alt={`${bnGal?.title || gal.title} before`} className="w-full h-full object-cover" />
                      <span className="absolute bottom-2 left-2 bg-white/90 text-[#3C3035] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                        {t.home.beforeTag}
                      </span>
                    </div>
                    <div className="relative aspect-[4/3] bg-[#FFF8FA]">
                      <SafeImage src={gal.afterImage} alt={`${bnGal?.title || gal.title} after`} className="w-full h-full object-cover" />
                      <span className="absolute bottom-2 left-2 bg-[#E8A6B7] text-[#3C3035] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                        {t.home.afterTag}
                      </span>
                    </div>
                  </div>
                  <div className="p-4">
                    <p className="text-sm font-semibold text-[#3C3035]">{bnGal?.title || gal.title}</p>
                    <p className="text-xs text-[#5E4F56] mt-0.5">{bnGal?.garmentsUsed || gal.garmentsUsed}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Testimonials */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviews.slice(0, 3).map((rev) => (
            <blockquote
              key={rev.id}
              className="bg-white border border-[#F0DDE3] rounded-2xl p-6 flex flex-col justify-between space-y-4"
            >
              <p className="text-sm text-[#3C3035] leading-relaxed">&ldquo;{rev.quote}&rdquo;</p>
              <footer className="pt-3 border-t border-[#F0DDE3] text-xs">
                <p className="font-semibold text-[#3C3035]">{rev.customer_name}</p>
                <p className="text-[#5E4F56]">
                  {[rev.baby_age_label, rev.location].filter(Boolean).join(' · ')}
                </p>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* 5. FAQ Preview */}
      <section className="max-w-4xl mx-auto px-6 sm:px-8 pb-10">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold tracking-wide text-[#C97891] mb-2">
            {t.home.faqKicker}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#3C3035]">
            {t.home.faqHeading}
          </h2>
        </div>

        <div className="space-y-3">
          {faqList.slice(0, 4).map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={idx}
                className="bg-white border border-[#F0DDE3] rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-semibold text-[#3C3035]">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#C97891] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-[#5E4F56] leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
