import { useMemo, useState } from 'react';
import { Search, ArrowLeft, Check, Package, ShieldCheck, Sparkles } from 'lucide-react';
import type { BlanketSize, Category, PageRoute, Product, SiteSettings } from '../types';
import { PRODUCT_BN_MAP, formatMoney } from '../data/editorialDefaults';
import { useLanguage } from '../i18n/LanguageContext';
import { SafeImage } from '../components/SafeImage';

interface ShopPageProps {
  products: Product[];
  categories: Category[];
  settings: SiteSettings;
  onSelectProduct: (product: Product) => void;
  onNavigate: (route: PageRoute) => void;
}

export function ShopPage({
  products,
  categories,
  settings,
  onSelectProduct,
  onNavigate,
}: ShopPageProps) {
  const { lang, t } = useLanguage();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSizeFilter, setSelectedSizeFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (!p.is_available) return false;
      const bnProd = PRODUCT_BN_MAP[p.slug];
      const matchesCat =
        selectedCategory === 'all' ||
        p.category?.slug === selectedCategory ||
        p.category_id === selectedCategory;
      const q = search.toLowerCase();
      const matchesSearch =
        !search.trim() ||
        p.title.toLowerCase().includes(q) ||
        (bnProd?.title || '').toLowerCase().includes(q) ||
        (p.subtitle || '').toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      const matchesSize =
        selectedSizeFilter === 'all' ||
        (p.blanket_sizes || []).some((s) => s.label.toLowerCase() === selectedSizeFilter.toLowerCase());
      return matchesCat && matchesSearch && matchesSize;
    });
  }, [products, search, selectedCategory, selectedSizeFilter]);

  return (
    <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#C97891] mb-2">
            {t.shop.kicker}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
            {t.shop.heading}
          </h1>
          <p className="text-sm sm:text-base text-[#5E4F56] mt-2 max-w-2xl">
            {t.shop.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('custom')}
          className="inline-flex items-center gap-2 bg-[#E8A6B7] hover:bg-[#C97891] text-[#3C3035] hover:text-white text-sm font-semibold px-6 py-3 rounded-full transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t.shop.designCustom}</span>
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white border border-[#F0DDE3] rounded-2xl p-4 sm:p-5 mb-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5E4F56] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.shop.searchPlaceholder}
            aria-label={t.shop.searchPlaceholder}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-full focus:outline-none focus:border-[#C97891]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-[#3C3035] text-white'
                : 'bg-[#FFF8FA] text-[#5E4F56] hover:text-[#3C3035] border border-[#F0DDE3]'
            }`}
          >
            {t.shop.allStyles}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === cat.slug
                  ? 'bg-[#3C3035] text-white'
                  : 'bg-[#FFF8FA] text-[#5E4F56] hover:text-[#3C3035] border border-[#F0DDE3]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {['all', 'Small', 'Medium', 'Large', 'Extra Large'].map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setSelectedSizeFilter(sz)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedSizeFilter === sz
                  ? 'bg-[#F7DDE5] text-[#3C3035] font-semibold'
                  : 'text-[#5E4F56] hover:bg-[#FFF8FA]'
              }`}
            >
              {sz === 'all' ? t.shop.anySize : sz}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-12 text-center space-y-3">
          <p className="font-display text-2xl text-[#3C3035]">{t.shop.emptyHeading}</p>
          <p className="text-sm text-[#5E4F56]">{t.shop.emptySub}</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedCategory('all');
              setSelectedSizeFilter('all');
            }}
            className="mt-2 px-5 py-2.5 rounded-full bg-[#E8A6B7] text-[#3C3035] text-xs font-semibold cursor-pointer"
          >
            {t.shop.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((product) => {
            const primaryImg =
              product.product_images?.find((i) => i.is_primary)?.image_url ||
              product.product_images?.[0]?.image_url;
            const prices = (product.blanket_sizes || []).map((s) => Number(s.price)).filter((p) => p > 0);
            const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
            const bnProd = lang === 'bn' ? PRODUCT_BN_MAP[product.slug] : undefined;

            return (
              <article
                key={product.id}
                onClick={() => onSelectProduct(product)}
                className="group bg-white border border-[#F0DDE3] rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(201,120,145,0.12)] flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#FFF8FA] overflow-hidden">
                  <SafeImage
                    src={primaryImg}
                    alt={bnProd?.title || product.title}
                    fallbackTitle={bnProd?.title || product.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#5E4F56]">
                      <span>{bnProd?.category || product.category?.name || 'Memory Blanket'}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {(product.blanket_sizes || []).filter((s) => s.is_available).length} {t.shop.sizesAvailable}
                      </span>
                    </div>
                    <h2 className="font-display text-2xl font-semibold text-[#3C3035]">
                      {bnProd?.title || product.title}
                    </h2>
                    <p className="text-sm text-[#5E4F56] line-clamp-2 leading-relaxed">
                      {bnProd?.subtitle || product.subtitle || product.description}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#F0DDE3] flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#3C3035] tabular-nums">
                      {minPrice > 0
                        ? `${t.home.fromLabel} ${formatMoney(minPrice, settings.currency, lang)}`
                        : t.home.priceSetByStudio}
                    </span>
                    <span className="text-xs font-semibold text-[#C97891]">{t.shop.viewDetails}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface ProductDetailsPageProps {
  product: Product | null;
  settings: SiteSettings;
  onBack: () => void;
  onAddToCart: (product: Product, size: BlanketSize, includeEmbroidery: boolean, quantity: number) => void;
  onCustomizeProduct: (product: Product, size: BlanketSize) => void;
}

export function ProductDetailsPage({
  product,
  settings,
  onBack,
  onAddToCart,
  onCustomizeProduct,
}: ProductDetailsPageProps) {
  const { lang, t } = useLanguage();
  const images = product?.product_images || [];
  const sizes = (product?.blanket_sizes || []).filter((s) => s.is_available);
  const [activeImage, setActiveImage] = useState<string>(
    images.find((i) => i.is_primary)?.image_url || images[0]?.image_url || ''
  );
  const [selectedSizeId, setSelectedSizeId] = useState<string>(sizes[0]?.id || '');
  const [includeEmbroidery, setIncludeEmbroidery] = useState<boolean>(false);
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#3C3035]">{t.shop.emptyHeading}</h1>
        <button
          type="button"
          onClick={onBack}
          className="px-6 py-3 rounded-full bg-[#E8A6B7] text-[#3C3035] text-sm font-semibold cursor-pointer"
        >
          {t.shop.backToCollection}
        </button>
      </div>
    );
  }

  const bnProd = lang === 'bn' ? PRODUCT_BN_MAP[product.slug] : undefined;
  const activeSize = sizes.find((s) => s.id === selectedSizeId) || sizes[0];
  const embroideryFee = includeEmbroidery ? Number(product.base_embroidery_fee || 0) : 0;
  const unitTotal = activeSize ? Number(activeSize.price) + embroideryFee : 0;

  return (
    <div className="max-w-7xl mx-auto px-6 sm:px-8 py-10 sm:py-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#5E4F56] hover:text-[#3C3035] mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t.shop.backToCollection}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-white border border-[#F0DDE3]">
            <SafeImage
              src={activeImage || images[0]?.image_url}
              alt={bnProd?.title || product.title}
              fallbackTitle={bnProd?.title || product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.image_url)}
                  className={`aspect-[4/3] rounded-xl overflow-hidden border transition-all cursor-pointer ${
                    (activeImage || images[0]?.image_url) === img.image_url
                      ? 'border-[#C97891] ring-2 ring-[#F7DDE5]'
                      : 'border-[#F0DDE3] opacity-80 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img.image_url} alt={img.alt_text || product.title} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-[#F0DDE3] rounded-2xl p-7 sm:p-9 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#C97891] mb-2">
              {bnProd?.category || product.category?.name || 'Bespoke Memory Quilt'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#3C3035] leading-tight">
              {bnProd?.title || product.title}
            </h1>
            <p className="text-sm text-[#5E4F56] mt-3 leading-relaxed">
              {bnProd?.description || product.description}
            </p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#F0DDE3]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#3C3035]">{t.shop.selectBlanketSize}</span>
              {activeSize && (
                <span className="text-xs text-[#5E4F56] tabular-nums">{activeSize.dimensions}</span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              {sizes.map((size) => {
                const selected = size.id === activeSize?.id;
                return (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => setSelectedSizeId(size.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#FFF8FA] border-[#C97891] ring-1 ring-[#C97891]'
                        : 'bg-white border-[#F0DDE3] hover:border-[#E8A6B7]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#3C3035]">{size.label}</span>
                      <span className="text-xs font-semibold text-[#C97891] tabular-nums">
                        {formatMoney(size.price, settings.currency, lang)}
                      </span>
                    </div>
                    <p className="text-xs text-[#5E4F56] mt-1 tabular-nums">
                      {t.shop.requiresOutfits} {size.min_clothes_qty}–{size.max_clothes_qty || size.min_clothes_qty + 6} {t.home.outfitsUnit}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {Number(product.base_embroidery_fee) > 0 && (
            <label className="flex items-start gap-3 p-4 rounded-xl bg-[#FFF8FA] border border-[#F0DDE3] cursor-pointer">
              <input
                type="checkbox"
                checked={includeEmbroidery}
                onChange={(e) => setIncludeEmbroidery(e.target.checked)}
                className="mt-1 accent-[#C97891]"
              />
              <div className="flex-1 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#3C3035]">{t.shop.embroideryTitle}</span>
                  <span className="font-semibold text-[#C97891] tabular-nums">
                    + {formatMoney(product.base_embroidery_fee, settings.currency, lang)}
                  </span>
                </div>
                <p className="text-xs text-[#5E4F56] mt-1">{t.shop.embroideryDesc}</p>
              </div>
            </label>
          )}

          {activeSize && (
            <div className="bg-[#FFF8FA] rounded-xl p-4 space-y-2 text-sm border border-[#F0DDE3]">
              <div className="flex justify-between">
                <span className="text-[#5E4F56]">
                  {t.shop.fixedSizePrice} ({activeSize.label})
                </span>
                <span className="font-semibold text-[#3C3035] tabular-nums">
                  {formatMoney(activeSize.price, settings.currency, lang)}
                </span>
              </div>
              {includeEmbroidery && (
                <div className="flex justify-between">
                  <span className="text-[#5E4F56]">{t.shop.embroideryFee}</span>
                  <span className="font-semibold text-[#3C3035] tabular-nums">
                    {formatMoney(embroideryFee, settings.currency, lang)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#F0DDE3]">
                <span className="font-semibold text-[#3C3035]">{t.shop.unitTotal}</span>
                <span className="font-semibold text-base text-[#C97891] tabular-nums">
                  {activeSize.price > 0
                    ? formatMoney(unitTotal * quantity, settings.currency, lang)
                    : t.home.priceSetByStudio}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-[#F0DDE3] rounded-full px-3 py-2 gap-4 bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="text-sm font-semibold text-[#3C3035] w-6 h-6 cursor-pointer"
                >
                  −
                </button>
                <span className="font-mono tabular-nums text-sm font-semibold w-5 text-center">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  className="text-sm font-semibold text-[#3C3035] w-6 h-6 cursor-pointer"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={!activeSize}
                onClick={() => {
                  if (!activeSize) return;
                  onAddToCart(product, activeSize, includeEmbroidery, quantity);
                  setAddedFeedback(true);
                  window.setTimeout(() => setAddedFeedback(false), 1800);
                }}
                className="flex-1 bg-[#3C3035] hover:bg-[#C97891] text-white font-semibold text-sm py-3.5 px-6 rounded-full transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{t.shop.addedToBag}</span>
                  </>
                ) : (
                  <span>{t.shop.addToBag}</span>
                )}
              </button>
            </div>

            {activeSize && (
              <button
                type="button"
                onClick={() => onCustomizeProduct(product, activeSize)}
                className="w-full border border-[#C97891] bg-[#FFF8FA] hover:bg-[#F7DDE5] text-[#3C3035] font-semibold text-sm py-3.5 px-6 rounded-full transition-colors cursor-pointer"
              >
                {t.shop.customizeCta}
              </button>
            )}
          </div>

          <div className="rounded-xl bg-[#F7DDE5]/55 border border-[#F0DDE3] p-4 flex items-start gap-3">
            <Package className="w-5 h-5 text-[#C97891] shrink-0 mt-0.5" />
            <div className="text-xs text-[#3C3035] leading-relaxed">
              <span className="font-semibold">{t.shop.physicalNoticeTitle}</span> {t.shop.physicalNoticeBody}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#F0DDE3] text-xs text-[#5E4F56]">
            {activeSize && (
              <div className="flex items-center gap-2 text-[#3C3035]">
                <ShieldCheck className="w-4 h-4 text-[#C97891]" />
                <span>
                  {t.shop.craftingTime} {activeSize.production_days_min}–{activeSize.production_days_max} {t.home.daysAfterReceipt}
                </span>
              </div>
            )}
            {product.craftsmanship_notes && (
              <p><strong className="text-[#3C3035]">{t.shop.craftsmanship}</strong> {product.craftsmanship_notes}</p>
            )}
            {product.care_instructions && (
              <p><strong className="text-[#3C3035]">{t.shop.heirloomCare}</strong> {product.care_instructions}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
