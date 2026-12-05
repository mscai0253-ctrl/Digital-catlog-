# Digital Product Catalog

A secure, mobile-first digital product catalog website with a public customer-facing catalog and a protected admin dashboard.

## Features

- **Public Catalog (`/`)**
  - Business branding (logo, name, tagline, description, business card preview/PDF, social links, contact info).
  - Live search and filtering by product name, SKU, category, specifications, and sort order.
  - Responsive product cards rendered in the layout selected by the admin (`CLASSIC`, `MINIMAL`, `SHOWCASE`, `COMPACT`).
  - Price-list section with direct download of the currently published PDF.
  - Product inquiry modal from any product card or general contact section.
- **Product Detail Pages (`/products/[slug]`)**
  - Interactive multi-image gallery with zoom modal.
  - Full description, SKU, category, indicative price, and custom specification attributes.
  - Embedded product inquiry form prefilled with the product.
- **Protected Admin Dashboard (`/admin`)**
  - Database-backed signed `HttpOnly` sessions, `bcryptjs` password hashing, CSRF same-origin enforcement, and login rate limiting.
  - **Business Profile (`/admin/business`)**: Manage business details, validated social links, logo, and business card upload.
  - **Product Management (`/admin/products`)**: Add, edit, duplicate, publish/unpublish, delete with confirmation, reorder images, set primary image, manage categories, and preview before publishing.
  - **Card Design (`/admin/card-design`)**: Choose and preview the active catalog card layout.
  - **Price List (`/admin/price-list`)**: Upload and replace the published price-list PDF with server-side magic-byte and size validation.
  - **Inquiry Inbox (`/admin/inquiries`)**: Filter by status (`NEW`, `IN_PROGRESS`, `RESOLVED`), product, or date; search by visitor/mobile/place/product; add private admin notes; and call visitors via safe `tel:` links.

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and set a strong random `SESSION_SECRET` (minimum 32 characters):

```bash
cp .env.example .env
```

Required variables:
- `DATABASE_URL`: SQLite connection string (e.g. `file:./dev.db`) or PostgreSQL connection string in production.
- `SESSION_SECRET`: Cryptographic secret (`>= 32` chars). Generate with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```
- `UPLOAD_STORAGE_DIR`: Directory outside `public/` for uploaded images and PDFs (defaults to `./storage`).

### 3. Initialize Database Schema

```bash
npx prisma generate
npx prisma db push
```

*(For production deployments with migration history, use `npx prisma migrate dev` / `npx prisma migrate deploy`.)*

### 4. Create the First Admin Account

Public admin registration is intentionally disabled. Create the initial admin securely via CLI:

```bash
npm run create-admin
```

You can either respond to the interactive prompts or supply `ADMIN_BOOTSTRAP_NAME`, `ADMIN_BOOTSTRAP_EMAIL`, and `ADMIN_BOOTSTRAP_PASSWORD` in your environment. Passwords must be at least 12 characters.

### 5. Optional: Seed Sample Catalog Data

To populate sample categories, products, generated PNG product images, a sample business logo, and a sample price-list PDF:

```bash
npm run seed
```

### 6. Run Development or Production Server

```bash
# Development
npm run dev

# Production build & start
npm run build
npm run start
```

## Deploying to Vercel

Vercel serverless functions run on a read-only filesystem, so local SQLite (`file:./dev.db`) cannot be used on Vercel. The app automatically configures Prisma for **PostgreSQL** and stores uploaded images/PDFs in PostgreSQL (`StoredFile.content`) when deployed to Vercel.

1. Connect a free PostgreSQL database to your Vercel project (e.g., **Neon**, **Supabase**, or **Vercel Storage -> Postgres**).
2. In **Vercel -> Project Settings -> Environment Variables**, add:
   - `DATABASE_URL` = your PostgreSQL connection string (`postgresql://...`)
   - `SESSION_SECRET` = a random 32+ character hex string
   - `ADMIN_SETUP_TOKEN` = a random 16+ character setup/recovery key for first-time admin creation at `/admin/login`
3. Redeploy on Vercel. The `vercel-build` script automatically runs `prisma generate`, `prisma db push`, and `next build`.
4. Visit `https://your-site.vercel.app/admin/login` and complete **First-Time Admin Setup** using your `ADMIN_SETUP_TOKEN`.

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Security Architecture

- **Authorization**: Protected admin pages enforce authentication in both `src/middleware.ts` and `src/app/admin/(protected)/layout.tsx`. Every `/api/admin/*` route validates the signed JWT cookie against the server-side `AdminSession` table and verifies `isActive` and admin role.
- **File Storage**: Uploaded files are stored outside `public/` in `UPLOAD_STORAGE_DIR` using UUID storage keys. Uploads are verified by magic-byte file signatures and size limits. Public file serving (`/api/files/public/[id]`) only serves business logos/cards, images of `PUBLISHED` products, and the currently active price-list PDF.
- **Anti-Spam & Rate Limiting**: Login attempts and inquiry submissions are rate-limited in SQLite (`RateLimitBucket`), with honeypot and minimum-elapsed-time bot checks on the inquiry endpoint.
