<div align="center">

# Baby Memory

**Every Stitch Holds a Memory.**

Bespoke handmade baby memory blankets & heirloom quilts crafted directly from your baby's cherished real outfits — complete with bilingual storefront (`EN` / `বাংলা`), live order & payment tracking, daily/weekly/monthly coupon rewards, automated confirmation emails, and a full Studio Admin console.

![Baby Memory Handmade Keepsake Blanket](./src/assets/images/hero_memory_blanket_1796405723790.jpg)

</div>

---

## Visual Atelier Showcase

Every blanket is stitched exclusively from the baby clothes parents send to our receiving desk—never generic off-the-shelf patchwork fabric.

| Keepsake Collection & Craft | Heirloom Details & Nursery Finish |
| :---: | :---: |
| ![Classic Patchwork Memory Blanket](./src/assets/images/product_classic_quilt_1796405725813.jpg) | ![Deluxe Embroidered Keepsake Quilt](./src/assets/images/product_deluxe_keepsake_1796405725347.jpg) |
| **Classic Patchwork Quilt** · Custom layout stitched from baby rompers & cotton onesies | **Embroidered Keepsake Quilt** · Personalized baby name, birth date & hand-stitched trim |
| ![Baby Outfits Ready for Quilting](./src/assets/images/hero_baby_outfits_1796405723366.jpg) | ![Artisan Quilting Craftsmanship](./src/assets/images/hero_artisan_stitching_1796405724182.jpg) |
| **Real Baby Outfits** · Stabilized, color-balanced & carefully cut to preserve prints | **Artisan Stitching** · 10-stage studio workflow from parcel inspection to quality check |

![Baby Memory Nursery Heirloom](./src/assets/images/hero_heirloom_nursery_1796405724101.jpg)

---

## Key Features

### Customer Storefront (`React 19 + Tailwind CSS v4`)
- **Bilingual Experience (`EN` / `বাংলা`)**: Instant language toggle across catalog, customizer, checkout, member portal, order timeline, and footer.
- **Custom Blanket Designer (`/custom-blanket`)**: Parents customize size, color palette, patchwork layout, embroidery name/date, baby clothes count, and upload a reference photo.
- **Account Registration, Login & Profile Settings (`/account`)**:
  - Automatic first-letter circular avatar next to the shopping bag, with optional browser-only photo upload (`localStorage`, never uploaded to server).
  - Saved delivery profile auto-fills checkout fields; supports password updates directly in Profile Settings.
- **Order History with Live Order & Payment Tracking (`/order-history`)**:
  - 10-step live studio timeline (`Order Placed` → `Awaiting Clothes` → `Clothes Dispatched` → `Clothes Received` → `Fabric Inspection` → `Ready for Production` → `Production` → `Quality Check` → `Shipped` → `Delivered`).
  - Dedicated **Live Payment Tracking** (`Submitted` → `Studio Review` → `Verified / Paid`) displaying transaction ID, sender account, COD advance breakdown, and inline payment/courier submission.
  - Guest order lookup (`/track-order`) and secure linking of past guest orders via Order ID + phone.
- **Daily, Weekly & Monthly Coupon Tasks (`/coupons`)**: Personal reward wallet unlocking single-use discount codes applicable in 1 click at checkout.
- **Authenticated Checkout & COD Partial Advance**: Requires member login/registration, supports bKash, Nagad, Bank Transfer, and Cash on Delivery (configurable advance percentage to prevent parcel returns), plus automated HTML confirmation emails.

### Studio Admin Console (`/admin` & `/admin/quick-order`)
- **Admin Dashboard & Order Management**: Inspect incoming orders, verify manual payments & screenshots, log fabric intake & inspection notes, track outbound courier dispatch, and update artisan production stages.
- **Admin Quick Order (`/admin/quick-order`)**: Fast manual order intake form for phone/WhatsApp/Messenger orders with full customer, sizing, pricing, and payment entry.
- **Dynamic Catalog & Content Editor**: Add/edit blanket products (including ImgBB URLs), per-size pricing (`Small`, `Medium`, `Large`, `Extra Large`), embroidery fees, homepage slides, published reviews, COD advance %, and courier instructions.
- **SMTP Email Configuration**: Configure Gmail/SMTP credentials directly inside Admin Settings and send test order confirmation emails.

### Search Engine Optimization (SEO)
- Complete OpenGraph, Twitter/X social cards, `robots` meta tags, dynamic per-route canonical links (`noindex` automatically applied to private/checkout/admin pages), and Schema.org JSON-LD (`OnlineStore` + `FAQPage`).
- Dynamic `/robots.txt` and `/sitemap.xml` endpoints served by Express, plus optional Google Search Console verification tag injection via `GOOGLE_SITE_VERIFICATION`.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Motion |
| **Backend** | Node.js, Express (`server.ts`), Vite 8 middleware/build, Multer, Nodemailer |
| **Database & Auth** | Supabase PostgreSQL, Supabase Auth (JWT), Supabase Storage, Row-Level Security (RLS) |
| **Hosting** | Render Web Service (`render.yaml`) |

---

## Project Structure

```text
Baby-Memory/
├── index.html                  # HTML entry with OpenGraph, Twitter Card & Schema.org JSON-LD
├── server.ts                   # Express API, SEO routes (/robots.txt, /sitemap.xml), SMTP & Vite SPA host
├── render.yaml                 # Render deployment blueprint
├── package.json                # Dependencies and build/start scripts
├── server/
│   └── emailService.ts         # Order confirmation HTML email builder & Nodemailer transport
├── src/
│   ├── App.tsx                 # Client router, member session sync, dynamic per-route SEO meta tags
│   ├── types.ts                # Shared TypeScript interfaces
│   ├── components/             # Layout navbar/footer, SafeImage, common UI modules
│   ├── data/                   # Default studio copy, image constants & currency helpers
│   ├── i18n/                   # Complete English & Bengali translation dictionaries
│   ├── lib/                    # Browser Supabase client & browser-local avatar utility
│   ├── pages/                  # Home, Shop, Customizer, Checkout, Account, Coupons, Track, Admin
│   └── assets/images/          # Brand & product showcase photography
└── supabase/
    ├── migrations/             # Ordered PostgreSQL schema, RLS, storage, RPC, email & rewards SQL
    └── seed.sql                # Initial categories, products, sizes & site settings
```

---

## Local Setup & Database Configuration

### 1. Install Dependencies

```bash
npm install --legacy-peer-deps
```

### 2. Configure Environment Variables

Create a `.env` file in the project root (see `.env.example`):

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Client & Server | Your Supabase Project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Client & Server | Your Supabase public `anon` / publishable key |
| `SUPABASE_URL` | Server | Same Supabase Project URL |
| `SUPABASE_ANON_KEY` | Server | Same Supabase `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Only | Supabase `service_role` secret key (never expose to client) |
| `APP_URL` | Server | Public production URL (used for emails, canonical links, `sitemap.xml`) |
| `GOOGLE_SITE_VERIFICATION` | Server | Optional Google Search Console verification token |

### 3. Run Supabase SQL Migrations

Open your **Supabase Dashboard → SQL Editor** and execute the files in strict numerical order:

1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`
3. `supabase/migrations/003_storage.sql`
4. `supabase/migrations/004_functions.sql`
5. `supabase/migrations/005_email_settings.sql`
6. `supabase/migrations/006_user_accounts_and_rewards.sql`
7. `supabase/seed.sql`

To grant Admin access, create a user in **Supabase Auth → Users**, then insert their `id` (`auth_user_id`), `email`, and `full_name` into the `public.admins` table.

### 4. Start Development Server

```bash
npm run dev
```

The app runs on `http://localhost:3000`.

### 5. Type Check & Production Build

```bash
npm run lint
npm run build
npm start
```

---

## Deploying to Render

This repository includes a ready-to-use `render.yaml` configuration:

1. Push the repository to GitHub.
2. In **Render Dashboard**, create a new **Web Service** (or **Blueprint**) connected to your repo.
3. Verify the commands:
   - **Build Command**: `npm install --include=dev --legacy-peer-deps && npm run build`
   - **Start Command**: `npm start`
4. Add your environment variables (`NODE_ENV=production`, Supabase keys, `APP_URL`, and optional `GOOGLE_SITE_VERIFICATION`).
5. Once live, verify `/robots.txt` and `/sitemap.xml` are reachable and submit `sitemap.xml` in **Google Search Console**.
