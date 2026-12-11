-- Baby Memory — Initial Seed Data
-- Note: Update prices in blanket_sizes and studio courier/payment details in site_settings via the Admin Panel (/admin) after signing in.

insert into public.categories (id, name, slug, description, sort_order, is_active)
values
  ('11111111-1111-4111-8111-111111111101', 'Classic Memory Quilts', 'classic-quilts', 'Timeless patchwork memory blankets stitched from everyday onesies, rompers, and sleepers.', 1, true),
  ('11111111-1111-4111-8111-111111111102', 'Embroidered Heirlooms', 'embroidered-heirlooms', 'Personalized keepsake blankets featuring baby name embroidery, birth date, and velvet borders.', 2, true),
  ('11111111-1111-4111-8111-111111111103', 'Milestone Editions', 'milestone-editions', 'Generously proportioned family throws celebrating a full first year of little outfits.', 3, true)
on conflict (slug) do nothing;

insert into public.products (id, category_id, title, slug, subtitle, description, craftsmanship_notes, care_instructions, is_customizable, is_featured, is_available, base_embroidery_fee, sort_order)
values
  (
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    'The Classic Patchwork Memory Blanket',
    'classic-patchwork-memory-blanket',
    'Hand-pieced cotton patchwork with soft quilted backing',
    'Crafted directly from the baby clothes you mail to our atelier. Each cherished romper, sleeve, and collar detail is stabilized with featherweight cotton interfacing, arranged for visual harmony, and quilted into a soft heirloom blanket.',
    'Hand-cut 6-inch blocks, double-stitched seams, breathable hypoallergenic batting, and pure cotton backing.',
    'Machine wash cold on delicate cycle inside a laundry bag. Lay flat to dry to protect delicate baby prints.',
    true, true, true, 0, 1
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    '11111111-1111-4222-8222-222222222202',
    'The Embroidered Keepsake Quilt',
    'embroidered-keepsake-quilt',
    'Custom monogram corner, rose piping, and velour backing',
    'Designed for milestone outfits, coming-home gowns, and first-year favorites. Includes a dedicated linen corner embroidered with your baby''s name and birth date alongside curated fabric patches from your parcel.',
    'Satin-stitch script embroidery, plush blush velour backing, and reinforced mitered border binding.',
    'Gentle cold wash or spot clean. Air dry flat away from direct sunlight.',
    true, true, true, 500, 2
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    '11111111-1111-4111-8111-111111111103',
    'The First Year Heirloom Throw',
    'first-year-heirloom-throw',
    'Generous family keepsake quilt from newborn to 12 months',
    'Captures an entire season of growth from hospital hat to first birthday outfit. Our tailors balance prints, knits, and solids across a generous nursery and sofa throw.',
    'Custom layout proof approval before stitching, quilted diamond grid, and weighted archival cotton batting.',
    'Wash gently in cool water with mild baby detergent. Tumble dry low or air dry flat.',
    true, true, true, 650, 3
  )
on conflict (slug) do nothing;

-- Blanket Sizes (Note: Configure exact studio prices in Admin -> Products)
insert into public.blanket_sizes (product_id, size_code, label, dimensions, min_clothes_qty, max_clothes_qty, price, production_days_min, production_days_max, is_available, sort_order)
values
  ('22222222-2222-4222-8222-222222222201', 'S', 'Small', '36 x 42 in (Crib & Stroller)', 8, 12, 3200, 14, 18, true, 1),
  ('22222222-2222-4222-8222-222222222201', 'M', 'Medium', '45 x 55 in (Toddler Bed)', 14, 18, 4500, 16, 21, true, 2),
  ('22222222-2222-4222-8222-222222222201', 'L', 'Large', '54 x 66 in (Twin Throw)', 20, 26, 6200, 20, 25, true, 3),
  ('22222222-2222-4222-8222-222222222201', 'XL', 'Extra Large', '64 x 78 in (Family Heirloom)', 28, 36, 8400, 24, 30, true, 4),

  ('22222222-2222-4222-8222-222222222202', 'S', 'Small', '36 x 42 in (Crib & Stroller)', 8, 12, 3900, 16, 20, true, 1),
  ('22222222-2222-4222-8222-222222222202', 'M', 'Medium', '45 x 55 in (Toddler Bed)', 14, 18, 5200, 18, 24, true, 2),
  ('22222222-2222-4222-8222-222222222202', 'L', 'Large', '54 x 66 in (Twin Throw)', 20, 26, 7000, 21, 28, true, 3),
  ('22222222-2222-4222-8222-222222222202', 'XL', 'Extra Large', '64 x 78 in (Family Heirloom)', 28, 36, 9200, 25, 32, true, 4),

  ('22222222-2222-4222-8222-222222222203', 'M', 'Medium', '45 x 55 in (Toddler Bed)', 15, 20, 5600, 18, 24, true, 1),
  ('22222222-2222-4222-8222-222222222203', 'L', 'Large', '54 x 66 in (Twin Throw)', 22, 28, 7400, 21, 28, true, 2),
  ('22222222-2222-4222-8222-222222222203', 'XL', 'Extra Large', '64 x 78 in (Family Heirloom)', 30, 40, 9800, 26, 34, true, 3)
on conflict (product_id, size_code) do nothing;

insert into public.homepage_slides (title, description, cta_label, cta_target, image_url, sort_order, is_active)
values
  ('Your Baby''s Clothes, Forever Memories.', 'Turn precious little outfits into a beautiful handmade memory blanket.', 'Explore Collection', 'shop', '/src/assets/images/hero_memory_blanket_1796405723790.jpg', 1, true),
  ('Every Little Outfit Has a Story.', 'Preserve the memories of your baby''s earliest days.', 'Explore Collection', 'shop', '/src/assets/images/hero_baby_outfits_1796405723366.jpg', 2, true),
  ('Handmade With Love.', 'Carefully crafted using your baby''s own clothing.', 'How It Works', 'how-it-works', '/src/assets/images/hero_artisan_stitching_1796405724182.jpg', 3, true),
  ('A Memory That Lasts Forever.', 'Transform meaningful little clothes into something special.', 'Order Now', 'shop', '/src/assets/images/hero_heirloom_nursery_1796405724101.jpg', 4, true);

insert into public.reviews (customer_name, baby_age_label, location, rating, quote, before_image_url, after_image_url, is_published)
values
  ('Nusrat Jahan', 'Mother of Arya (14 months)', 'Dhaka', 5, 'Seeing Arya''s hospital onesie and first Eid dress stitched beside each other brought tears to my eyes. Every seam feels thoughtfully protected.', '/src/assets/images/hero_baby_outfits_1796405723366.jpg', '/src/assets/images/product_classic_quilt_1796405725813.jpg', true),
  ('Farhana Rahman', 'Mother of Zayan (2 years)', 'Chattogram', 5, 'I was nervous mailing his newborn clothes, but the inspection update and fabric care gave me complete peace of mind. Now it lives on his bed every night.', '/src/assets/images/hero_artisan_stitching_1796405724182.jpg', '/src/assets/images/product_deluxe_keepsake_1796405725347.jpg', true),
  ('Tasnim Chowdhury', 'Mother of Inaya (18 months)', 'Sylhet', 5, 'The embroidery of Inaya''s name and birth date on soft blush linen made this the most treasured heirloom in our nursery.', '/src/assets/images/hero_baby_outfits_1796405723366.jpg', '/src/assets/images/hero_heirloom_nursery_1796405724101.jpg', true);

insert into public.site_settings (
  setting_key,
  brand_name,
  tagline,
  currency,
  courier_recipient_name,
  courier_phone,
  courier_address,
  courier_instructions,
  delivery_charge_inside,
  delivery_charge_outside,
  whatsapp_number,
  facebook_url,
  messenger_url,
  support_email,
  payment_instructions,
  about_story,
  faq_items,
  gallery_items
)
values (
  'default',
  'Baby Memory',
  'Every Stitch Holds a Memory.',
  'BDT',
  'Baby Memory Atelier — Receiving Desk',
  '+880 1700-000000',
  'House 24, Road 11, Banani, Dhaka 1213, Bangladesh',
  'Please freshly launder and completely dry all garments before packing. Place outfits inside a sealed waterproof pouch, write your unique Order ID clearly on the outside of the parcel, and submit your courier tracking number on the Track Order page.',
  120,
  200,
  '+8801700000000',
  'https://facebook.com/babymemoryatelier',
  'https://m.me/babymemoryatelier',
  'care@babymemory.studio',
  '{
    "bKash": "Send total amount via bKash Send Money to our Personal number with your Order ID as reference, then submit sender number, TrxID, and screenshot.",
    "bkash_number": "01700-000000",
    "Nagad": "Send total amount via Nagad Send Money to our Personal number with your Order ID as reference, then submit sender number, TrxID, and screenshot.",
    "nagad_number": "01700-000000",
    "Bank Transfer": "Transfer to Baby Memory Atelier Studio Account (configure IBAN/Branch in Admin Settings) and upload your deposit slip.",
    "Cash on Delivery": "Pay 50% advance via bKash or Nagad after submitting your order, and pay the remaining 50% upon delivery.",
    "cod_advance_percent": "50"
  }'::jsonb,
  'Baby Memory began at a sunlit cutting table with a simple wish: that the tiniest outfits of a child''s first year should never stay sealed away in storage boxes. Our tailors gently stabilize delicate cottons, muslins, and knits from the actual clothes your baby wore, transforming them into soft, heirloom blankets built to last for generations.',
  '[
    {"q": "Do I really have to send my baby''s actual clothes?", "a": "Yes. Your baby''s real clothes are the heart of every Memory Blanket. We cannot craft or ship a blanket without receiving and inspecting your garments first."},
    {"q": "How many outfits do I need to send?", "a": "Depending on your selected blanket size: Small requires 8–12 pieces, Medium requires 14–18, Large requires 20–26, and Extra Large requires 28–36 outfits."},
    {"q": "What types of fabric work best?", "a": "Cotton onesies, sleepers, rompers, knit cardigans, muslin swaddles, collars, and embroidered bibs all work wonderfully. Stretchy knits are reinforced with cotton interfacing so they never sag."},
    {"q": "What happens to leftover fabric scraps?", "a": "Any unused outfits or special keepsake trims can be returned neatly folded inside the package alongside your finished blanket upon request."}
  ]'::jsonb,
  '[
    {"title": "Classic Blush & Ivory Patchwork", "category": "Classic Quilts", "beforeImage": "/src/assets/images/hero_baby_outfits_1796405723366.jpg", "afterImage": "/src/assets/images/product_classic_quilt_1796405725813.jpg", "garmentsUsed": "16 newborn onesies & floral muslins"},
    {"title": "Rose Embroidered Keepsake", "category": "Embroidered Heirlooms", "beforeImage": "/src/assets/images/hero_artisan_stitching_1796405724182.jpg", "afterImage": "/src/assets/images/product_deluxe_keepsake_1796405725347.jpg", "garmentsUsed": "20 first-year rompers & knit cardigan"},
    {"title": "Nursery Heirloom Throw", "category": "Milestone Editions", "beforeImage": "/src/assets/images/hero_baby_outfits_1796405723366.jpg", "afterImage": "/src/assets/images/hero_heirloom_nursery_1796405724101.jpg", "garmentsUsed": "28 outfits from newborn to 12 months"}
  ]'::jsonb
)
on conflict (setting_key) do nothing;
