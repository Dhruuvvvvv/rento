# Rento 2.0 — Verified Peer-to-Peer Equipment & Gear Rental Marketplace

Rento 2.0 is a full-stack, production-ready peer-to-peer equipment rental marketplace engineered for the Indian market (Patiala, Chandigarh, Mohali, Delhi NCR, Amritsar). It connects KYC-verified equipment owners with creators, engineers, and students through a server-validated booking engine and Razorpay escrow deposit ledger.

---

## 1. Architecture & Technology Stack

- **Framework**: Next.js 16.3.4 (App Router, Webpack build pipeline, Next.js 16 `src/proxy.ts` security & RBAC layer)
- **Frontend**: React 19.2.8, TypeScript, Tailwind CSS 4, Radix UI, Lucide React
- **3D & Motion Engine**: Three.js (`0.187`), React Three Fiber (`@react-three/fiber` v9), Drei (`@react-three/drei` v10), GSAP + `ScrollTrigger` (`@gsap/react`), Framer Motion, and indexed glTF 2.0 `.glb` studio models (`public/models/` + `scripts/generate-glb-assets.ts`)
- **Typography & Design System ("Tactile Field & Studio Ledger")**:
  - Display: `Bricolage Grotesque`
  - UI & Body: `Public Sans`
  - Financial & Coordinate Ledger: `JetBrains Mono` (`tabular-nums`)
  - Palette: Warm Mineral Stone (`#F6F5F1`), Elevated Alabaster (`#FFFFFF`), Obsidian Ink (`#111615`), Deep Spruce Teal (`#0B4F4A`), Vermilion Copper (`#D95D39`)
- **Database & ORM**: PostgreSQL (Neon Serverless Postgres 18) + Prisma 7.10.0 (`@prisma/adapter-pg` + `pg.Pool`)
- **Authentication & Security**: `bcryptjs` (cost factor 12) password hashing, HTTP-only HS256 JWT session cookies (`jose`), RBAC guards (`RENTER`, `OWNER`, `ADMIN`), Zod input validation, and IP rate limiting
- **Payments & Escrow**: Razorpay Order API, Checkout integration, HMAC-SHA256 signature verification, Webhook handler (`/api/payments/razorpay/webhook`), and automated refund calculations
- **Testing**: Vitest 5 (Unit & Security tests) + Playwright (End-to-End Chromium tests across Desktop, Tablet, and Mobile viewports)

---

## 2. Environment Variables (`.env`)

Copy `.env.example` to `.env` and configure the following variables:

```env
# PostgreSQL Connection (Neon / Supabase / Local Postgres)
DATABASE_URL="postgresql://user:password@host:5432/rento?sslmode=require"

# JWT Session Secret (minimum 32 characters)
JWT_SECRET="rento-production-jwt-secret-key-2026"

# Razorpay Credentials (Test or Live Mode)
RAZORPAY_KEY_ID="rzp_test_your_key_id"
RAZORPAY_KEY_SECRET="your_key_secret"
RAZORPAY_WEBHOOK_SECRET="your_webhook_secret"
NEXT_PUBLIC_RAZORPAY_KEY_ID="rzp_test_your_key_id"
```

> **Note on Razorpay Credentials**: When `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are provided, `/api/payments/razorpay/order` creates live/test orders directly against `https://api.razorpay.com/v1/orders`. When running locally without live credentials, Rento operates in deterministic Razorpay Test Simulation Mode with real HMAC-SHA256 signature verification so the entire booking, failure recovery, and escrow receipt lifecycle can be tested end-to-end.

---

## 3. Local Setup & Database Initialization

```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma 7 Client & push relational schema to PostgreSQL
npx prisma generate
npx prisma db push

# 3. Seed database with verified users, categories, locations, listings, bookings & reviews
npx tsx prisma/seed.ts

# 4. Start development server
npm run dev
```

### Seeded Demo Accounts (Password for all: `password123`)
| Role | Email | Name | City |
| :--- | :--- | :--- | :--- |
| **Renter** | `sneha@example.com` | Sneha Gupta | Patiala |
| **Owner** | `arjun@example.com` | Arjun Sharma | Patiala |
| **Owner** | `priya@example.com` | Priya Kaur | Chandigarh |
| **Admin** | `admin@rento.com` | Rento Trust & Admin | Chandigarh |

---

## 4. Testing & Quality Verification

```bash
# Run Unit & Security Tests (Pricing, Discounts, Date Conflicts, Refunds, Auth, HMAC)
npx vitest run

# Run Production Build
npm run build

# Run End-to-End Playwright Browser Tests
npx playwright test
```

---

## 5. Production Deployment Checklist (Vercel / Railway / Docker)

1. Provision a PostgreSQL 16+ database (e.g., Neon or Supabase) and set `DATABASE_URL`.
2. Set `JWT_SECRET` to a cryptographically random 64-character hex string.
3. Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`, and point your Razorpay Dashboard Webhook URL to `https://<your-domain>/api/payments/razorpay/webhook`.
4. Run `npx prisma db push` during your CI/CD release phase before `npm run build`.
