import { useState } from 'react';
import { Upload, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { BlanketSize, CustomDesignInput, HealthStatus, PageRoute, Product, SiteSettings } from '../types';
import { PRODUCT_BN_MAP, formatMoney } from '../data/editorialDefaults';
import { useLanguage } from '../i18n/LanguageContext';
import { SafeImage } from '../components/SafeImage';

interface CustomBlanketPageProps {
  products: Product[];
  settings: SiteSettings;
  health: HealthStatus;
  initialProduct?: Product | null;
  initialSize?: BlanketSize | null;
  onAddCustomToCart: (
    product: Product,
    size: BlanketSize,
    includeEmbroidery: boolean,
    customDesign: CustomDesignInput
  ) => void;
  onNavigate: (route: PageRoute) => void;
}

const COLOR_PALETTES = [
  'Soft Blush & Ivory (Signature)',
  'Dusty Rose & Oat',
  'Pastel Meadow & Cream',
  'Natural Linen & Warm White',
  'Match My Baby Clothes Naturally',
];

const DESIGN_STYLES = [
  'Classic Balanced Grid',
  'Framed Centerpiece Keepsake',
  'Diamond Quilted Heirloom',
  'Milestone Story Blocks',
];

export function CustomBlanketPage({
  products,
  settings,
  health,
  initialProduct,
  initialSize,
  onAddCustomToCart,
  onNavigate,
}: CustomBlanketPageProps) {
  const { lang, t } = useLanguage();
  const customizableProducts = products.filter((p) => p.is_available && p.is_customizable);
  const defaultProd = initialProduct || customizableProducts[0] || products[0];
  const [productId, setProductId] = useState<string>(defaultProd?.id || '');

  const activeProduct =
    customizableProducts.find((p) => p.id === productId) || defaultProd;
  const availableSizes = (activeProduct?.blanket_sizes || []).filter((s) => s.is_available);

  const [sizeId, setSizeId] = useState<string>(
    initialSize?.id || availableSizes[1]?.id || availableSizes[0]?.id || ''
  );
  const activeSize =
    availableSizes.find((s) => s.id === sizeId) || availableSizes[0];

  const [babyName, setBabyName] = useState('');
  const [babyDob, setBabyDob] = useState('');
  const [preferredColor, setPreferredColor] = useState(COLOR_PALETTES[0]);
  const [designPreference, setDesignPreference] = useState(DESIGN_STYLES[0]);
  const [specialMessage, setSpecialMessage] = useState('');
  const [clothesCount, setClothesCount] = useState<number>(activeSize?.min_clothes_qty || 14);
  const [clothesTypes, setClothesTypes] = useState('');
  const [additionalInstructions, setAdditionalInstructions] = useState('');

  const [referencePhotoPath, setReferencePhotoPath] = useState('');
  const [referencePreviewUrl, setReferencePreviewUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const includeEmbroidery = Boolean(babyName.trim() || babyDob || specialMessage.trim());
  const embroideryFee = includeEmbroidery ? Number(activeProduct?.base_embroidery_fee || 0) : 0;
  const totalUnitPrice = activeSize ? Number(activeSize.price) + embroideryFee : 0;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    if (!health.configured) {
      setUploadError(
        lang === 'bn'
          ? 'ছবি আপলোড সেবাটি সাময়িকভাবে বন্ধ আছে। আপনি চাইলে হোয়াটসঅ্যাপে ছবি পাঠাতে পারেন।'
          : 'Reference photo uploads are temporarily unavailable. You may share photos with our studio on WhatsApp after ordering.'
      );
      return;
    }

    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/uploads/customer-reference', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setReferencePhotoPath(data.path);
      setReferencePreviewUrl(URL.createObjectURL(file));
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct || !activeSize) return;
    onAddCustomToCart(activeProduct, activeSize, includeEmbroidery, {
      blanketSizeLabel: activeSize.label,
      babyName: babyName.trim(),
      babyDob,
      preferredColor,
      designPreference,
      specialMessage: specialMessage.trim(),
      clothesCount: Number(clothesCount) || activeSize.min_clothes_qty,
      clothesTypes: clothesTypes.trim(),
      referencePhotoPath,
      referencePhotoPreview: referencePreviewUrl,
      additionalInstructions: additionalInstructions.trim(),
    });
  };

  const primaryImg =
    activeProduct?.product_images?.find((i) => i.is_primary)?.image_url ||
    activeProduct?.product_images?.[0]?.image_url;
  const bnActiveProd = activeProduct && lang === 'bn' ? PRODUCT_BN_MAP[activeProduct.slug] : undefined;

  return (
    <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16">
      <div className="max-w-2xl mb-10">
        <p className="text-xs font-semibold text-[#C97891] mb-2">{t.custom.kicker}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
          {t.custom.heading}
        </h1>
        <p className="text-sm sm:text-base text-[#8D7C83] mt-2 leading-relaxed">
          {t.custom.subtitle}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-8">
          {/* 1. Silhouette & Size */}
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.custom.step1}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.custom.collectionLabel}</label>
                <select
                  value={activeProduct?.id || ''}
                  onChange={(e) => {
                    const nextProd = customizableProducts.find((p) => p.id === e.target.value);
                    setProductId(e.target.value);
                    if (nextProd?.blanket_sizes?.[0]) {
                      setSizeId(nextProd.blanket_sizes[0].id);
                      setClothesCount(nextProd.blanket_sizes[0].min_clothes_qty);
                    }
                  }}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                >
                  {customizableProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {(lang === 'bn' && PRODUCT_BN_MAP[p.slug]?.title) || p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.custom.sizeLabel}</label>
                <select
                  value={activeSize?.id || ''}
                  onChange={(e) => {
                    const nextSize = availableSizes.find((s) => s.id === e.target.value);
                    setSizeId(e.target.value);
                    if (nextSize) setClothesCount(nextSize.min_clothes_qty);
                  }}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                >
                  {availableSizes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} — {s.dimensions} ({formatMoney(s.price, settings.currency, lang)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 2. Personalization */}
          <div className="space-y-4 pt-6 border-t border-[#F0DDE3]">
            <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.custom.step2}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.custom.babyName}</label>
                <input
                  type="text"
                  value={babyName}
                  onChange={(e) => setBabyName(e.target.value)}
                  placeholder={t.custom.babyNamePlaceholder}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.custom.dob}</label>
                <input
                  type="date"
                  value={babyDob}
                  onChange={(e) => setBabyDob(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.custom.preferredTone}</label>
                <select
                  value={preferredColor}
                  onChange={(e) => setPreferredColor(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                >
                  {COLOR_PALETTES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">{t.custom.layoutStyle}</label>
                <select
                  value={designPreference}
                  onChange={(e) => setDesignPreference(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                >
                  {DESIGN_STYLES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                {t.custom.specialMessage}
              </label>
              <input
                type="text"
                maxLength={120}
                value={specialMessage}
                onChange={(e) => setSpecialMessage(e.target.value)}
                placeholder={t.custom.specialMessagePlaceholder}
                className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
              />
            </div>
          </div>

          {/* 3. Baby Clothes Details & Reference Upload */}
          <div className="space-y-4 pt-6 border-t border-[#F0DDE3]">
            <h2 className="font-display text-2xl font-semibold text-[#3C3035]">{t.custom.step3}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.custom.clothesCount}
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={clothesCount}
                  onChange={(e) => setClothesCount(Number(e.target.value))}
                  className="w-full px-4 py-2.5 text-sm font-mono tabular-nums bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
                {activeSize && (
                  <p className="text-[11px] text-[#8D7C83] mt-1">
                    {t.custom.recommended} {activeSize.min_clothes_qty}+ {t.custom.pieces}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                  {t.custom.clothesTypes}
                </label>
                <input
                  type="text"
                  required
                  value={clothesTypes}
                  onChange={(e) => setClothesTypes(e.target.value)}
                  placeholder={t.custom.clothesTypesPlaceholder}
                  className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                {t.custom.refUploadLabel}
              </label>
              <div className="border border-dashed border-[#E8A6B7] bg-[#FFF8FA] rounded-xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#8D7C83]">
                    <p className="font-semibold text-[#3C3035]">{t.custom.refUploadSub}</p>
                    <p className="mt-0.5">{t.custom.refUploadImportant}</p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-[#F0DDE3] hover:border-[#C97891] text-xs font-semibold text-[#3C3035] cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#C97891]" />
                    <span>{uploadingPhoto ? t.custom.uploading : t.custom.choosePhoto}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      disabled={uploadingPhoto}
                      className="hidden"
                    />
                  </label>
                </div>

                {uploadError && (
                  <div className="text-xs text-[#C97891] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{uploadError}</span>
                    {!health.configured && (
                      <button
                        type="button"
                        onClick={() => onNavigate('setup')}
                        className="underline font-semibold cursor-pointer"
                      >
                        {t.setupGuideBtn}
                      </button>
                    )}
                  </div>
                )}

                {referencePhotoPath && (
                  <div className="flex items-center gap-3 pt-2 border-t border-[#F0DDE3]">
                    {referencePreviewUrl && (
                      <img
                        src={referencePreviewUrl}
                        alt="Uploaded baby clothes reference"
                        className="w-14 h-14 object-cover rounded-lg border border-[#F0DDE3]"
                      />
                    )}
                    <div className="text-xs">
                      <p className="font-semibold text-[#3C3035] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#C97891]" />
                        {t.custom.uploadedOk}
                      </p>
                      <p className="text-[#8D7C83] font-mono text-[11px] truncate max-w-xs">
                        {referencePhotoPath}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C3035] mb-1.5">
                {t.custom.notesLabel}
              </label>
              <textarea
                rows={3}
                value={additionalInstructions}
                onChange={(e) => setAdditionalInstructions(e.target.value)}
                placeholder={t.custom.notesPlaceholder}
                className="w-full px-4 py-2.5 text-sm bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl focus:outline-none focus:border-[#C97891]"
              />
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#F0DDE3] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#FFF8FA] border border-[#F0DDE3] shrink-0">
              <SafeImage src={primaryImg} alt={bnActiveProd?.title || activeProduct?.title || 'Memory Blanket'} className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#C97891]">{t.custom.liveSummary}</p>
              <h2 className="font-display text-2xl font-semibold text-[#3C3035]">
                {bnActiveProd?.title || activeProduct?.title}
              </h2>
            </div>
          </div>

          <div className="space-y-2.5 text-sm border-t border-[#F0DDE3] pt-4">
            <div className="flex justify-between">
              <span className="text-[#8D7C83]">{t.custom.sizeLabel}</span>
              <span className="font-semibold text-[#3C3035]">
                {activeSize?.label} ({activeSize?.dimensions})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8D7C83]">{t.custom.backingTrim}</span>
              <span className="font-medium text-[#3C3035]">{preferredColor}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8D7C83]">{t.custom.patchworkStyle}</span>
              <span className="font-medium text-[#3C3035]">{designPreference}</span>
            </div>
            {babyName && (
              <div className="flex justify-between">
                <span className="text-[#8D7C83]">{t.custom.babyName}</span>
                <span className="font-medium text-[#3C3035]">{babyName}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#8D7C83]">{t.custom.declaredClothes}</span>
              <span className="font-medium text-[#3C3035] tabular-nums">{clothesCount} {t.custom.pieces}</span>
            </div>
          </div>

          <div className="bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#8D7C83]">{t.shop.fixedSizePrice}</span>
              <span className="font-semibold text-[#3C3035] tabular-nums">
                {activeSize ? formatMoney(activeSize.price, settings.currency, lang) : t.home.priceSetByStudio}
              </span>
            </div>
            {embroideryFee > 0 && (
              <div className="flex justify-between">
                <span className="text-[#8D7C83]">{t.shop.embroideryFee}</span>
                <span className="font-semibold text-[#3C3035] tabular-nums">
                  + {formatMoney(embroideryFee, settings.currency, lang)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-[#F0DDE3]">
              <span className="font-semibold text-[#3C3035]">{t.custom.estimatedTotal}</span>
              <span className="font-semibold text-base text-[#C97891] tabular-nums">
                {activeSize && activeSize.price > 0
                  ? formatMoney(totalUnitPrice, settings.currency, lang)
                  : t.home.priceSetByStudio}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#F7DDE5]/55 border border-[#F0DDE3] p-4 flex items-start gap-2.5 text-xs text-[#3C3035] leading-relaxed">
            <Info className="w-4 h-4 text-[#C97891] shrink-0 mt-0.5" />
            <span>{t.custom.summaryNotice}</span>
          </div>

          <button
            type="submit"
            disabled={!activeProduct || !activeSize}
            className="w-full bg-[#3C3035] hover:bg-[#C97891] text-white font-semibold text-sm py-3.5 px-6 rounded-full transition-colors cursor-pointer"
          >
            {t.custom.submitCta}
          </button>
        </aside>
      </form>
    </div>
  );
}
