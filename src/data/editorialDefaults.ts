import type { HomepageSlide, Product, ReviewItem, SiteSettings } from '../types';

export const BRAND_IMAGES = {
  heroMemoryBlanket: '/src/assets/images/hero_memory_blanket_1796405723790.jpg',
  heroBabyOutfits: '/src/assets/images/hero_baby_outfits_1796405723366.jpg',
  heroArtisanStitching: '/src/assets/images/hero_artisan_stitching_1796405724182.jpg',
  heroHeirloomNursery: '/src/assets/images/hero_heirloom_nursery_1796405724101.jpg',
  productClassicQuilt: '/src/assets/images/product_classic_quilt_1796405725813.jpg',
  productDeluxeKeepsake: '/src/assets/images/product_deluxe_keepsake_1796405725347.jpg',
};

export const EDITORIAL_SLIDES: HomepageSlide[] = [
  {
    id: 'slide-1',
    title: "Your Baby's Clothes, Forever Memories.",
    description: 'Turn precious little outfits into a beautiful handmade memory blanket.',
    cta_label: 'Explore Collection',
    cta_target: 'shop',
    image_url: BRAND_IMAGES.heroMemoryBlanket,
    sort_order: 1,
    is_active: true,
  },
  {
    id: 'slide-2',
    title: 'Every Little Outfit Has a Story.',
    description: "Preserve the memories of your baby's earliest days.",
    cta_label: 'Explore Collection',
    cta_target: 'shop',
    image_url: BRAND_IMAGES.heroBabyOutfits,
    sort_order: 2,
    is_active: true,
  },
  {
    id: 'slide-3',
    title: 'Handmade With Love.',
    description: "Carefully crafted using your baby's own clothing.",
    cta_label: 'How It Works',
    cta_target: 'how-it-works',
    image_url: BRAND_IMAGES.heroArtisanStitching,
    sort_order: 3,
    is_active: true,
  },
  {
    id: 'slide-4',
    title: 'A Memory That Lasts Forever.',
    description: 'Transform meaningful little clothes into something special.',
    cta_label: 'Order Now',
    cta_target: 'shop',
    image_url: BRAND_IMAGES.heroHeirloomNursery,
    sort_order: 4,
    is_active: true,
  },
];

// Showcase catalog shells used strictly for previewing structure before Supabase is connected.
// Notice prices are 0 / unset until loaded from the live Supabase `blanket_sizes` table configured by Admin.
export const SHOWCASE_PRODUCTS: Product[] = [
  {
    id: 'preview-classic',
    title: 'The Classic Patchwork Memory Blanket',
    slug: 'classic-patchwork-memory-blanket',
    subtitle: 'Hand-pieced cotton patchwork with soft quilted backing',
    description:
      'Crafted directly from the baby clothes you mail to our atelier. Each cherished romper, sleeve, and collar detail is stabilized with featherweight cotton interfacing, arranged for visual harmony, and quilted into a soft heirloom blanket.',
    craftsmanship_notes:
      'Hand-cut 6-inch blocks, double-stitched seams, breathable hypoallergenic batting, and pure cotton backing.',
    care_instructions:
      'Machine wash cold on delicate cycle inside a laundry bag. Lay flat to dry to protect delicate baby prints.',
    is_customizable: true,
    is_featured: true,
    is_available: true,
    base_embroidery_fee: 0,
    sort_order: 1,
    category: { id: 'cat-1', name: 'Classic Memory Quilts', slug: 'classic-quilts', sort_order: 1, is_active: true },
    product_images: [
      {
        id: 'img-1',
        product_id: 'preview-classic',
        image_url: BRAND_IMAGES.productClassicQuilt,
        alt_text: 'Classic Patchwork Baby Memory Quilt in pastel blush and ivory',
        is_primary: true,
        sort_order: 1,
      },
      {
        id: 'img-1b',
        product_id: 'preview-classic',
        image_url: BRAND_IMAGES.heroBabyOutfits,
        alt_text: 'Folded baby clothes prepared for patchwork quilting',
        is_primary: false,
        sort_order: 2,
      },
    ],
    blanket_sizes: [
      { id: 'sz-1', product_id: 'preview-classic', size_code: 'S', label: 'Small', dimensions: '36 x 42 in (Crib & Stroller)', min_clothes_qty: 8, max_clothes_qty: 12, price: 0, production_days_min: 14, production_days_max: 18, is_available: true, sort_order: 1 },
      { id: 'sz-2', product_id: 'preview-classic', size_code: 'M', label: 'Medium', dimensions: '45 x 55 in (Toddler Bed)', min_clothes_qty: 14, max_clothes_qty: 18, price: 0, production_days_min: 16, production_days_max: 21, is_available: true, sort_order: 2 },
      { id: 'sz-3', product_id: 'preview-classic', size_code: 'L', label: 'Large', dimensions: '54 x 66 in (Twin Throw)', min_clothes_qty: 20, max_clothes_qty: 26, price: 0, production_days_min: 20, production_days_max: 25, is_available: true, sort_order: 3 },
      { id: 'sz-4', product_id: 'preview-classic', size_code: 'XL', label: 'Extra Large', dimensions: '64 x 78 in (Family Heirloom)', min_clothes_qty: 28, max_clothes_qty: 36, price: 0, production_days_min: 24, production_days_max: 30, is_available: true, sort_order: 4 },
    ],
  },
  {
    id: 'preview-embroidered',
    title: 'The Embroidered Keepsake Quilt',
    slug: 'embroidered-keepsake-quilt',
    subtitle: 'Custom monogram corner, rose piping, and velour backing',
    description:
      'Designed for milestone outfits, coming-home gowns, and first-year favorites. Includes a dedicated linen corner embroidered with your baby’s name and birth date alongside curated fabric patches from your parcel.',
    craftsmanship_notes:
      'Satin-stitch script embroidery, plush blush velour backing, and reinforced mitered border binding.',
    care_instructions: 'Gentle cold wash or spot clean. Air dry flat away from direct sunlight.',
    is_customizable: true,
    is_featured: true,
    is_available: true,
    base_embroidery_fee: 0,
    sort_order: 2,
    category: { id: 'cat-2', name: 'Embroidered Heirlooms', slug: 'embroidered-heirlooms', sort_order: 2, is_active: true },
    product_images: [
      {
        id: 'img-2',
        product_id: 'preview-embroidered',
        image_url: BRAND_IMAGES.productDeluxeKeepsake,
        alt_text: 'Embroidered Keepsake Baby Memory Quilt with rose floral corner embroidery',
        is_primary: true,
        sort_order: 1,
      },
      {
        id: 'img-2b',
        product_id: 'preview-embroidered',
        image_url: BRAND_IMAGES.heroArtisanStitching,
        alt_text: 'Artisan hand-stitching pastel baby garment blocks',
        is_primary: false,
        sort_order: 2,
      },
    ],
    blanket_sizes: [
      { id: 'sz-5', product_id: 'preview-embroidered', size_code: 'S', label: 'Small', dimensions: '36 x 42 in (Crib & Stroller)', min_clothes_qty: 8, max_clothes_qty: 12, price: 0, production_days_min: 16, production_days_max: 20, is_available: true, sort_order: 1 },
      { id: 'sz-6', product_id: 'preview-embroidered', size_code: 'M', label: 'Medium', dimensions: '45 x 55 in (Toddler Bed)', min_clothes_qty: 14, max_clothes_qty: 18, price: 0, production_days_min: 18, production_days_max: 24, is_available: true, sort_order: 2 },
      { id: 'sz-7', product_id: 'preview-embroidered', size_code: 'L', label: 'Large', dimensions: '54 x 66 in (Twin Throw)', min_clothes_qty: 20, max_clothes_qty: 26, price: 0, production_days_min: 21, production_days_max: 28, is_available: true, sort_order: 3 },
      { id: 'sz-8', product_id: 'preview-embroidered', size_code: 'XL', label: 'Extra Large', dimensions: '64 x 78 in (Family Heirloom)', min_clothes_qty: 28, max_clothes_qty: 36, price: 0, production_days_min: 25, production_days_max: 32, is_available: true, sort_order: 4 },
    ],
  },
  {
    id: 'preview-heirloom',
    title: 'The First Year Heirloom Throw',
    slug: 'first-year-heirloom-throw',
    subtitle: 'Generous family keepsake quilt from newborn to 12 months',
    description:
      'Captures an entire season of growth from hospital hat to first birthday outfit. Our tailors balance prints, knits, and solids across a generous nursery and sofa throw.',
    craftsmanship_notes:
      'Custom layout proof approval before stitching, quilted diamond grid, and weighted archival cotton batting.',
    care_instructions: 'Wash gently in cool water with mild baby detergent. Tumble dry low or air dry flat.',
    is_customizable: true,
    is_featured: true,
    is_available: true,
    base_embroidery_fee: 0,
    sort_order: 3,
    category: { id: 'cat-3', name: 'Milestone Editions', slug: 'milestone-editions', sort_order: 3, is_active: true },
    product_images: [
      {
        id: 'img-3',
        product_id: 'preview-heirloom',
        image_url: BRAND_IMAGES.heroHeirloomNursery,
        alt_text: 'First Year Heirloom Memory Blanket draped on a sunlit oak nursery crib',
        is_primary: true,
        sort_order: 1,
      },
      {
        id: 'img-3b',
        product_id: 'preview-heirloom',
        image_url: BRAND_IMAGES.heroMemoryBlanket,
        alt_text: 'Folded patchwork baby memory blanket on linen',
        is_primary: false,
        sort_order: 2,
      },
    ],
    blanket_sizes: [
      { id: 'sz-9', product_id: 'preview-heirloom', size_code: 'M', label: 'Medium', dimensions: '45 x 55 in (Toddler Bed)', min_clothes_qty: 15, max_clothes_qty: 20, price: 0, production_days_min: 18, production_days_max: 24, is_available: true, sort_order: 1 },
      { id: 'sz-10', product_id: 'preview-heirloom', size_code: 'L', label: 'Large', dimensions: '54 x 66 in (Twin Throw)', min_clothes_qty: 22, max_clothes_qty: 28, price: 0, production_days_min: 21, production_days_max: 28, is_available: true, sort_order: 2 },
      { id: 'sz-11', product_id: 'preview-heirloom', size_code: 'XL', label: 'Extra Large', dimensions: '64 x 78 in (Family Heirloom)', min_clothes_qty: 30, max_clothes_qty: 40, price: 0, production_days_min: 26, production_days_max: 34, is_available: true, sort_order: 3 },
    ],
  },
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  setting_key: 'default',
  brand_name: 'Baby Memory',
  tagline: 'Every Stitch Holds a Memory.',
  currency: 'BDT',
  courier_recipient_name: 'Baby Memory Atelier — Receiving Desk',
  courier_phone: '+880 1700-000000',
  courier_address: 'Configure studio courier address in Admin Settings',
  courier_instructions:
    'Freshly launder and dry all baby garments before packing. Place outfits inside a sealed waterproof pouch, write your unique Order ID clearly on the outside of the parcel, and submit your courier tracking number on the Track Order page.',
  delivery_charge_inside: 0,
  delivery_charge_outside: 0,
  whatsapp_number: '+8801700000000',
  facebook_url: 'https://facebook.com',
  messenger_url: 'https://m.me',
  support_email: 'care@babymemory.studio',
  payment_instructions: {
    bKash: 'Configure your studio bKash Personal number and instructions in Admin Settings.',
    bkash_number: '',
    Nagad: 'Configure your studio Nagad Personal number and instructions in Admin Settings.',
    nagad_number: '',
    'Bank Transfer': 'Configure your studio bank account details in Admin Settings.',
    'Cash on Delivery': 'Pay 50% advance via bKash or Nagad to confirm your order and prevent parcel returns. Pay the remaining 50% upon delivery.',
    cod_advance_percent: '50',
  },
  about_story:
    "Baby Memory began at a sunlit cutting table with a simple wish: that the tiniest outfits of a child's first year should never stay sealed away in storage boxes. Our tailors gently stabilize delicate cottons, muslins, and knits from the actual clothes your baby wore, transforming them into soft, heirloom blankets built to last for generations.",
  faq_items: [
    {
      q: 'Do I really have to send my baby’s actual clothes?',
      a: 'Yes. Your baby’s real clothes are the heart of every Memory Blanket. We cannot craft or ship a blanket without receiving and inspecting your garments first.',
    },
    {
      q: 'How many outfits do I need to send?',
      a: 'Depending on your selected blanket size: Small requires 8–12 pieces, Medium requires 14–18, Large requires 20–26, and Extra Large requires 28–36 outfits.',
    },
    {
      q: 'What types of fabric work best?',
      a: 'Cotton onesies, sleepers, rompers, knit cardigans, muslin swaddles, collars, and embroidered bibs all work wonderfully. Stretchy knits are reinforced with cotton interfacing so they never sag.',
    },
    {
      q: 'What happens to leftover fabric or special trims?',
      a: 'Any unused garments or keepsake trims can be returned neatly folded inside the package alongside your finished blanket upon request.',
    },
  ],
  gallery_items: [
    {
      title: 'Classic Blush & Ivory Patchwork',
      category: 'Classic Quilts',
      beforeImage: BRAND_IMAGES.heroBabyOutfits,
      afterImage: BRAND_IMAGES.productClassicQuilt,
      garmentsUsed: '16 newborn onesies & floral muslins',
    },
    {
      title: 'Rose Embroidered Keepsake',
      category: 'Embroidered Heirlooms',
      beforeImage: BRAND_IMAGES.heroArtisanStitching,
      afterImage: BRAND_IMAGES.productDeluxeKeepsake,
      garmentsUsed: '20 first-year rompers & knit cardigan',
    },
    {
      title: 'Nursery Heirloom Throw',
      category: 'Milestone Editions',
      beforeImage: BRAND_IMAGES.heroBabyOutfits,
      afterImage: BRAND_IMAGES.heroHeirloomNursery,
      garmentsUsed: '28 outfits from newborn to 12 months',
    },
  ],
  seo_title: 'Baby Memory — Every Stitch Holds a Memory',
  seo_description: "Handmade memory blankets crafted from your baby's cherished clothes.",
};

export const DEFAULT_REVIEWS: ReviewItem[] = [
  {
    id: 'rev-1',
    customer_name: 'Nusrat Jahan',
    baby_age_label: 'Mother of Arya (14 months)',
    location: 'Dhaka',
    rating: 5,
    quote:
      "Seeing Arya's hospital onesie and first Eid dress stitched beside each other brought tears to my eyes. Every seam feels thoughtfully protected.",
    before_image_url: BRAND_IMAGES.heroBabyOutfits,
    after_image_url: BRAND_IMAGES.productClassicQuilt,
    is_published: true,
  },
  {
    id: 'rev-2',
    customer_name: 'Farhana Rahman',
    baby_age_label: 'Mother of Zayan (2 years)',
    location: 'Chattogram',
    rating: 5,
    quote:
      'I was nervous mailing his newborn clothes, but the inspection update and fabric care gave me complete peace of mind. Now it lives on his bed every night.',
    before_image_url: BRAND_IMAGES.heroArtisanStitching,
    after_image_url: BRAND_IMAGES.productDeluxeKeepsake,
    is_published: true,
  },
  {
    id: 'rev-3',
    customer_name: 'Tasnim Chowdhury',
    baby_age_label: 'Mother of Inaya (18 months)',
    location: 'Sylhet',
    rating: 5,
    quote:
      "The embroidery of Inaya's name and birth date on soft blush linen made this the most treasured heirloom in our nursery.",
    before_image_url: BRAND_IMAGES.heroBabyOutfits,
    after_image_url: BRAND_IMAGES.heroHeirloomNursery,
    is_published: true,
  },
];

export const ORDER_TIMELINE_STEPS = [
  'Order Placed',
  'Awaiting Clothes',
  'Clothes Dispatched',
  'Clothes Received',
  'Fabric Inspection',
  'Ready for Production',
  'Production',
  'Quality Check',
  'Shipped',
  'Delivered',
] as const;

export function formatMoney(amount: number, currency = 'BDT', lang: 'en' | 'bn' = 'en'): string {
  if (!amount || amount <= 0) {
    return lang === 'bn' ? 'স্টুডিও কর্তৃক নির্ধারিত' : 'Price set by studio';
  }
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${currency} ${formatted}`;
}

export function getCodAdvancePercent(settings?: Pick<SiteSettings, 'payment_instructions'> | null): number {
  const raw = settings?.payment_instructions?.cod_advance_percent;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return 50;
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) return 50;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function getPaymentPersonalNumber(
  settings: Pick<SiteSettings, 'payment_instructions'> | null | undefined,
  channel: 'bKash' | 'Nagad'
): string {
  const instr = settings?.payment_instructions;
  const direct = channel === 'bKash' ? instr?.bkash_number : instr?.nagad_number;
  if (direct && String(direct).trim()) {
    return String(direct).trim();
  }
  const text = String(instr?.[channel] || '');
  const match = text.match(/(?:\+?88)?01[3-9]\d{8}/);
  return match ? match[0] : '';
}

export const PRODUCT_BN_MAP: Record<string, { title: string; subtitle: string; description: string; category: string }> = {
  'classic-patchwork-memory-blanket': {
    title: 'ক্লাসিক প্যাচওয়ার্ক মেমরি কম্বল',
    subtitle: 'নরম কুইল্টেড ব্যাকিং সহ হাতে গাঁথা কটন প্যাচওয়ার্ক',
    description: 'আমাদের স্টুডিওতে পাঠানো আপনার শিশুর আসল পোশাক দিয়েই তৈরি। প্রতিটি প্রিয় রোমপার, হাতা ও কলারের অংশ কটন ইন্টারফেসিং দিয়ে সুরক্ষিত করে পরম যত্নে সেলাই করা হয়।',
    category: 'ক্লাসিক মেমরি কুইল্ট',
  },
  'embroidered-keepsake-quilt': {
    title: 'এমব্রয়ডারি করা কিপসেক কুইল্ট',
    subtitle: 'কাস্টম মনোগ্রাম কোণা, রোজ পাইপিং ও ভেলোর ব্যাকিং',
    description: 'বিশেষ দিনের পোশাক ও প্রথম বছরের প্রিয় জামাগুলোর জন্য ডিজাইন করা। কোণায় আপনার শিশুর নাম ও জন্মতারিখের নিখুঁত এমব্রয়ডারি যুক্ত থাকে।',
    category: 'এমব্রয়ডারি হিয়ারলুম',
  },
  'first-year-heirloom-throw': {
    title: 'প্রথম বছরের হিয়ারলুম থ্রো',
    subtitle: 'নবজাতক থেকে ১২ মাস পর্যন্ত বড় পারিবারিক মেমরি কম্বল',
    description: 'হাসপাতালের প্রথম টুপি থেকে প্রথম জন্মদিনের পোশাক পর্যন্ত পুরো বছরের স্মৃতি একসাথে ধরে রাখার জন্য তৈরি প্রশস্ত পারিবারিক কম্বল।',
    category: 'মাইলস্টোন এডিশন',
  },
};

