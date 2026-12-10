# Baby Memory — Supabase Setup, Admin Provisioning & Vercel Deployment Guide

## 1. Architecture Note (Google AI Studio + Supabase Compatibility)
Inside Google AI Studio, the interactive preview runs a **React + TypeScript + Tailwind CSS v4 + Express (`server.ts`)** application, paired cleanly with your requested **Supabase PostgreSQL, Supabase Auth, Supabase Storage, and Supabase Edge Functions** backend. All sensitive operations (guest order creation, non-sequential Order ID generation, order tracking verification, private file uploads, and admin management) stay server-side and never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.

## 2. Database & Storage Provisioning (Supabase Dashboard)
1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the migration files in exact order:
   - `supabase/migrations/001_schema.sql` (19 normalized tables + indexes + triggers)
   - `supabase/migrations/002_rls_policies.sql` (Strict Row Level Security)
   - `supabase/migrations/003_storage.sql` (5 storage buckets + bucket policies)
   - `supabase/migrations/004_functions.sql` (Transactional `create_guest_order_atomic` RPC)
   - `supabase/seed.sql` (Initial catalog, sizes, slides, reviews, and settings)

## 3. Creating the Single Admin Account
Public registration is disabled. Provision your single administrator as follows:
1. In **Supabase Dashboard → Authentication → Users**, click **Add User** and create your admin email + strong password (check *Auto Confirm User*).
2. Copy the created user's **UUID** (`auth.users.id`).
3. Run this SQL in the Supabase SQL Editor:
   ```sql
   insert into public.admins (auth_user_id, email, full_name, role, is_active)
   values ('YOUR-AUTH-USER-UUID', 'admin@babymemory.studio', 'Studio Administrator', 'admin', true);
   ```
4. Sign in at `/admin` using that email and password.

## 4. Environment Variables
Set these variables in **AI Studio Secrets** (or `.env` locally / Vercel Project Settings):
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your_public_anon_key
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=your_public_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_private_service_role_key
```
**Security Rule:** Never prefix `SUPABASE_SERVICE_ROLE_KEY` with `VITE_`.

## 5. Deploying Edge Functions (Optional Direct Invocation)
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy create-order
supabase functions deploy track-order
supabase functions deploy submit-courier
supabase functions deploy submit-payment
```

## 6. Deploying to Render
1. Push your repository to GitHub (includes `render.yaml` and `.npmrc`).
2. Create a **New → Web Service** (or **Blueprint**) in **Render** and connect your GitHub repository.
   - **Build Command:** `npm install --include=dev --legacy-peer-deps && npm run build`
   - **Start Command:** `npm start`
3. Add `NODE_ENV=production` and the 5 Supabase environment variables above in Render **Environment**.
4. Deploy. Render serves both the React storefront and Express `/api/*` backend via `server.ts`.
