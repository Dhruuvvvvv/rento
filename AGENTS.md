<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# RENTO 2.0 — AGENT ENGINEERING & DESIGN INSTRUCTIONS

## 1. Activated Skills & Disciplines
All engineering and design work in this repository strictly follows:
- **Emil Kowalski Design Engineering (`emil-design-eng` & `animation-performance`)**: Composite-only animations (`transform`, `opacity`), custom cubic-bezier curves (`cubic-bezier(0.23, 1, 0.32, 1)`), button press feedback (`scale(0.97)` on `:active`), origin-aware popovers, never animating from `scale(0)` (use `scale(0.95)` + `opacity: 0`), `@media (hover: hover) and (pointer: fine)` guards, and `@media (prefers-reduced-motion: reduce)` compliance.
- **Impeccable (`impeccable`)**: Mode-aware design (Persuade on Homepage/About; Operate on Marketplace, Booking Engine, User/Owner/Admin Dashboards; Read on Help/Legal/Policy pages). Strict craft floor: no generic SaaS card grids, no gradient text, no eyebrow kickers above every heading, themed browser surfaces (selection, scrollbars, focus rings, `tabular-nums` on all ₹ INR values and dates).
- **Taste (`design-taste-frontend`) & Frontend Design (`frontend-design`)**: Grounded in real peer-to-peer equipment rental in India (Patiala, Chandigarh, Mohali, Delhi, Amritsar, Bengaluru, Mumbai). Editorial asymmetric layouts, real high-resolution equipment photography, live interactive price & escrow calculators, and authentic fintech-grade payment/deposit ledgers.
- **Web Design Guidelines (`web-design-guidelines`)**: Semantic HTML5 landmarks, keyboard navigation, visible `:focus-visible` rings, ARIA labels on icon buttons, proper heading hierarchy, and ≥4.5:1 contrast ratios.
- **Postgres Best Practices (`supabase-postgres-best-practices`)**: Relational integrity in PostgreSQL + Prisma, composite indexes on `(listingId, startDate, endDate)` and `(category, isAvailable, status)`, serializable/transactional booking creation to prevent concurrent date overlap reservations.
- **Vercel React Best Practices (`vercel-react-best-practices`)**: Parallel data fetching (`Promise.all`), minimal client serialization, URL-driven filter state, optimistic/instant feedback with server validation.
- **Security Review (`security-review`)**: Password hashing with `bcryptjs` (cost 12), HTTP-only signed JWT session cookies (`jose`), RBAC route & API guards (`RENTER`, `OWNER`, `ADMIN`), server-side price/deposit/fee calculation (never trusting client totals), Razorpay HMAC-SHA256 signature verification, Zod input validation, and rate limiting.
- **Webapp Testing (`webapp-testing`)**: Automated unit/integration tests (`vitest`) and end-to-end browser verification (`@playwright/test`).

## 2. Next.js 16.3.4 Conventions
- **Route Params & SearchParams**: In Next.js 16, `params` and `searchParams` in pages/layouts/route handlers are `Promise<...>` and must be `await`ed.
- **Proxy (`src/proxy.ts`)**: Next.js 16 replaces `middleware.ts` with `proxy.ts` (`export async function proxy(request: NextRequest)`).
- **Build & Dev**: Use `--webpack` flag as configured in `package.json` (`next dev --webpack`, `next build --webpack`).

## 3. Design System Summary (See `DESIGN.md`)
- **Canvas & Surfaces**: Warm Mineral Stone (`#F6F5F1`), Elevated Alabaster Card (`#FFFFFF`), Secondary Stone (`#EFECE6`), Dark Spruce Ink (`#111615`).
- **Brand & Accents**: Deep Spruce Teal (`#0B4F4A`), Bright Copper/Vermilion Signal (`#D95D39`), Emerald Escrow Verified (`#0D7A5F`), Amber Caution (`#C87A19`), Crimson Danger (`#C93B2B`).
- **Typography**: `Bricolage Grotesque` (Display & Headings, `-0.03em` tracking), `Public Sans` (UI & Body, clean legibility), `JetBrains Mono` (Booking IDs, ₹ INR Ledger Breakdowns, Lat/Lng Coordinates, `tabular-nums`).

## 4. Testing & Quality Gate Requirements
- Every pricing formula, availability conflict detector, and Zod schema must pass unit tests.
- Every API route and database workflow must be verified against PostgreSQL.
- All user journeys (Customer, Owner, Admin) and responsive viewports (390px Mobile, 768px Tablet, 1440px Desktop) must be verified in a real headless Chromium browser via Playwright with zero console errors or broken links.
