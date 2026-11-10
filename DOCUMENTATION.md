# Rento — Comprehensive System & Architectural Documentation

**Project Name**: Rento (Peer-to-Peer Local Rental & Equipment Marketplace)  
**Milestone**: Version 1.0 — Mid-Semester College Evaluation Build  
**Academic Context**: Software Engineering Project  
**Repository Location**: `C:\Users\Dhruv\.gemini\antigravity\scratch\rento`  

---

## 1. Executive Summary & Product Concept

### The Problem
Everyday consumers, students, and professionals frequently require specialized equipment for short durations (e.g., DSLRs for events, projectors for presentations, camping gear for weekend trips, power tools for home repair). Buying these items outright is expensive, and they end up sitting idle 90% of the time.

### The Solution
**Rento** is a peer-to-peer equipment and everyday item rental marketplace connecting local owners with nearby renters.
- **Renters** discover items near them, review specifications and ratings, select rental dates, and request/book items at a fraction of the retail cost.
- **Owners** monetize idle gear with security deposit protection, custom daily rates, and booking oversight.

### Evaluation Objective (Mid-Semester)
The goal of this mid-sem release is **not** to deploy a production backend with third-party payment rails or KYC APIs, but to provide a **fully functional, visually authentic MVP prototype** that:
1. Runs locally without configuration headaches or external database dependencies (`npm run dev` out of the box).
2. Follows a real modern marketplace aesthetic (inspired by Airbnb and Facebook Marketplace).
3. Executes complete, end-to-end user journeys (Discovery → Date Selection → Dynamic Price Calculation → Demo Payment → Booking Confirmation → My Rentals).
4. Houses a production-grade database schema (`schema.prisma`) ready for Phase 2 database deployment.

---

## 2. Technology Stack & Tooling

| Layer | Technology | Version | Purpose & Rationale |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js (App Router) | `16.3.4` | Modern React framework with file-system routing, Server Components, and optimized layout streaming. |
| **UI Library** | React | `19.2.8` | Component-driven declarative UI. |
| **Language** | TypeScript | `^5.0` | Strict static typing throughout components, data models, and utility handlers (zero `any` types). |
| **Styling** | Tailwind CSS (v4 compatible) | `^4.0` | Utility-first styling with custom teal design tokens and CSS variables. |
| **Component Primitives** | Radix UI | Latest | Headless, accessible primitives (`Slot`, `Dialog`, `Select`, `Label`, `Separator`, etc.). |
| **Iconography** | Lucide React | `^1.44` | Clean, modern iconography matching the minimal marketplace visual identity. |
| **Schema & Validation** | Zod | `^4.6` | Runtime form validation on user registration, listing creation, and type parsing. |
| **Date Manipulation** | date-fns | `^4.4` | Formatting and day calculation for rental reservations. |
| **ORM / Data Layer** | Prisma | `^7.10` | Database schema definition, relational mapping, and future PostgreSQL integration. |
| **State & Persistence** | React Context + Web Storage | Native | Client-side reactive stores (`AuthContext`, `BookingContext`) with `localStorage` persistence for wishlist and bookings. |

---

## 3. Architecture & Directory Breakdown

```
rento/
├── .env.example                # Template for database, auth, payments, map, and storage secrets
├── next.config.ts              # Remote pattern allowlists for Unsplash & DiceBear images
├── package.json                # Project dependencies, build scripts (configured with --webpack)
├── postcss.config.mjs          # PostCSS configuration
├── tsconfig.json               # Path aliases (@/* -> ./src/*)
├── prisma/
│   └── schema.prisma           # Full production-ready PostgreSQL relational data model
└── src/
    ├── app/                    # Next.js App Router (12 unique routes)
    │   ├── layout.tsx          # Root layout: Inter font, Auth & Booking providers, Navbar, Footer
    │   ├── globals.css         # Custom color variables, scrollbar styles, Tailwind themes
    │   ├── page.tsx            # (1) Home Page
    │   ├── browse/
    │   │   └── page.tsx        # (2) Browse & Search Catalog (with Suspense boundary)
    │   ├── listing/
    │   │   └── [id]/
    │   │       └── page.tsx    # (3) Listing Details with gallery, calendar, price calculator
    │   ├── booking/
    │   │   └── [id]/
    │   │       └── page.tsx    # (4) 3-Step Interactive Booking & Demo Payment
    │   ├── rentals/
    │   │   └── page.tsx        # (5) My Rentals (Upcoming & Past Rentals management)
    │   ├── wishlist/
    │   │   └── page.tsx        # (6) Saved Items (localStorage backed)
    │   ├── owner/
    │   │   ├── page.tsx        # (7) Owner Dashboard (analytics & listing inventory)
    │   │   └── listings/
    │   │       └── new/
    │   │           └── page.tsx# (8) Create Listing Form (multi-section with Zod)
    │   ├── login/
    │   │   └── page.tsx        # (9) Login Screen
    │   ├── register/
    │   │   └── page.tsx        # (10) Register Screen with Role Selection
    │   ├── profile/
    │   │   └── page.tsx        # (11) User Profile & Rental History
    │   └── admin/
    │       └── page.tsx        # (12) Admin Dashboard Prototype
    ├── components/             # Reusable Marketplace Components
    │   ├── navbar.tsx          # Sticky responsive header with navigation & auth state
    │   ├── footer.tsx          # Responsive footer with marketplace categories & legal links
    │   ├── listing-card.tsx    # Marketplace card with image, price/day, location, rating & wishlist toggle
    │   ├── wishlist-button.tsx # Heart toggle syncing with localStorage & firing custom DOM events
    │   ├── owner-card.tsx      # Owner verification card with avatar & score
    │   ├── rating.tsx          # Star rating display with count formatting
    │   ├── status-badge.tsx    # Color-coded badge for booking statuses
    │   └── ui/                 # Headless shadcn/ui-styled components
    │       ├── badge.tsx
    │       ├── button.tsx
    │       ├── card.tsx
    │       ├── input.tsx
    │       ├── label.tsx
    │       ├── separator.tsx
    │       └── textarea.tsx
    ├── contexts/               # Client-side Global State
    │   ├── auth-context.tsx    # Session state, demo login, registration & localStorage sync
    │   └── booking-context.tsx # Interactive rental booking store (add, cancel, query)
    └── lib/                    # Data Helpers & Types
        ├── types.ts            # TypeScript interfaces aligned with Prisma models
        ├── mock-data.ts        # 15 realistic Indian listings, 6 users, reviews, categories
        ├── utils.ts            # Currency (₹), date formatters, days calculations, cn()
        └── wishlist.ts         # LocalStorage read/write abstraction for wishlist
```

---

## 4. Visual Identity & Design System

The visual style reflects an approachable yet high-end digital marketplace:
- **Primary Brand Color**: Deep Teal (`#0d6e6e` / `hsl(180, 50%, 25%)`)
- **Secondary Accent**: Bright Teal (`#14919b`)
- **Background**: Soft off-white (`#f8f9fa`)
- **Text / Foreground**: Charcoal slate (`#1a1a2e`)
- **Card Aesthetics**: Crisp border dividers (`#e2e8f0`), rounded corners (`12px` to `16px`), elevation on hover, and ample whitespace.
- **Images**: High-resolution photography from Unsplash covering Cameras, Drones, Consoles, Projectors, Instruments, Camping Gear, and Power Tools.

---

## 5. Page-by-Page Specifications & Features

### 1. Home Page (`/`)
- **Hero Section**: Value proposition ("Rent what you need. Share what you own.") accompanied by an interactive 4-field search widget (Keyword, Location, Start date, End date).
- **Popular Categories**: 6 curated category cards (Cameras, Electronics, Tools, Camping, Event Equipment, Gaming) with Lucide icons that deep-link to filtered catalog views.
- **Popular Near You**: Dynamic grid showcasing 6 top-rated items with pricing, distances, and wishlist buttons.
- **How Rento Works**: 3-step educational walkthrough (Discover $\rightarrow$ Book $\rightarrow$ Rent).
- **Owner Call-to-Action**: Direct conversion banner routing equipment owners to `/owner/listings/new`.

### 2. Browse & Search Page (`/browse`)
- **Filtering Engine**: Real-time category selector, location dropdown, and instant client-side keyword search matching both item titles and descriptions.
- **Sorting Mechanisms**: Sort by Recommended, Price: Low to High, Price: High to Low, Rating, and Distance.
- **Catalog Grid**: Responsive CSS grid displaying all 15 mock listings.
- **Empty State**: Friendly zero-results illustration with a one-click "Clear all filters" button.
- **Suspense Boundary**: Wrapped in `<Suspense>` to prevent SSR hydration bailout on `useSearchParams()`.

### 3. Listing Details Page (`/listing/[id]`)
- **Interactive Image Gallery**: Main featured hero image with thumbnail navigation allowing instant photo switching.
- **Core Specs**: Listing condition badge (e.g., *NEW*, *LIKE NEW*, *GOOD*), exact distance, and item description.
- **Owner Verification Card**: Owner avatar, verification shield, star rating, and total reviews.
- **Interactive Price Calculator**:
  - Start Date and End Date HTML5 pickers (with minimum selectable date logic).
  - Formula: $\text{Rental Amount} = \text{Selected Days} \times \text{Price Per Day}$.
  - Live itemized breakdown: Rental fee + Refundable security deposit = Total due.
- **User Reviews**: Verified renter reviews with 5-star rating breakdowns and timestamps.

### 4. Booking Flow & Demo Payment (`/booking/[id]`)
- **Step 1 — Review**: Booking details overview, item preview, reservation dates, and final financial breakdown.
- **Step 2 — Demo Payment**: Simulated credit card payment form with visual card styling and an explicit "Demo Mode" security indicator.
- **Step 3 — Confirmation**: Instant success state displaying a unique generated booking ID (`RNT-XXXXXX`), confirmed status pill, booking summary, and direct link to My Rentals.

### 5. My Rentals Page (`/rentals`)
- **Dual Tab Views**:
  - *Upcoming Rentals*: Shows confirmed/active bookings with a functional "Cancel Booking" trigger.
  - *Past Rentals*: Displays completed and canceled rental history.
- **Synchronized State**: Any item reserved through `/booking/[id]` is immediately visible in this dashboard.

### 6. Owner Dashboard (`/owner`)
- **Metric Cards**:
  - Active Listings (12)
  - Total Rentals (45)
  - Total Earnings (₹24,800)
  - Average Rating (4.7 ★)
- **Inventory Management**: Listing table showing item images, pricing, availability badges, booking volume, and action triggers (View, Edit, Delete).
- **Listing Shortcut**: Prominent "+ List New Item" CTA.

### 7. Create Listing Page (`/owner/listings/new`)
- **Multi-Section Form**:
  - *Item Details*: Title, category selection, condition, and detailed description.
  - *Pricing*: Daily rental fee (₹) and required security deposit (₹).
  - *Location*: Local address input and city selection (Patiala, Chandigarh, Mohali, Delhi, Amritsar).
  - *Image Management*: Direct image URL addition with removable preview tags.
- **Validation**: Strict **Zod** schema validation enforcing minimum text lengths, positive numbers, and mandatory images.
- **Success State**: In-app confirmation banner linking directly to the Owner Dashboard.

### 8. Wishlist Page (`/wishlist`)
- **Persistence**: Read/write integration with browser `localStorage`.
- **Global Heart Toggle**: Clicking any heart icon on any card immediately updates storage and triggers a custom DOM event (`wishlist-change`) to keep components in sync.
- **Empty State**: Encouraging empty state with a direct button to Browse.

### 9. Login Page (`/login`)
- **Credentials Form**: Email and password fields with demo account prefill capabilities.
- **Social Login**: Styled "Continue with Google" button.
- **Context Linkage**: Connects to `AuthContext` and routes authenticated users into the marketplace.

### 10. Register Page (`/register`)
- **Account Creation**: Full name, email, phone number, and password fields validated via Zod.
- **Role Selection Cards**: Dual visual selector allowing users to register primarily as a *Renter* or as an *Owner*.

### 11. Profile Page (`/profile`)
- **User Dossier**: Profile picture placeholder, user badges, contact info, and member tenure.
- **Activity Sections**: Tabbed view of rental history and written peer reviews.
- **Settings Placeholders**: Future settings toggles labeled with "Coming Soon".

### 12. Admin Dashboard Prototype (`/admin`)
- **Platform Analytics**: Metric cards for Total Users, Active Listings, Rentals in Progress, and Pending Reports.
- **Audit Tables**: Structured tables for Users, Listings, and Bookings.
- **Action Triggers**: "Approve", "Suspend", and "Inspect" buttons with informational feedback banners highlighting planned Phase 2 administrative moderation.

---

## 6. Data Model & Prisma Schema

Located at `prisma/schema.prisma`, the schema represents the intended database design for full production:

```mermaid
erDiagram
    USER ||--o{ LISTING : "owns"
    USER ||--o{ BOOKING : "rents"
    USER ||--o{ REVIEW : "writes"
    USER ||--o{ WISHLIST : "saves"
    USER ||--o{ ITEM_REQUEST : "submits"
    LISTING ||--o{ BOOKING : "booked in"
    LISTING ||--o{ REVIEW : "receives"
    LISTING ||--o{ WISHLIST : "contained in"
    BOOKING ||--o| PAYMENT : "settled via"
    BOOKING ||--o| REVIEW : "reviewed in"

    USER {
        string id PK
        string name
        string email
        string phone
        enum role
        float rating
        enum verificationStatus
        datetime createdAt
    }

    LISTING {
        string id PK
        string ownerId FK
        string title
        string description
        string category
        enum condition
        float pricePerDay
        float securityDeposit
        string location
        string[] images
        boolean isAvailable
        datetime createdAt
    }

    BOOKING {
        string id PK
        string listingId FK
        string renterId FK
        datetime startDate
        datetime endDate
        float rentalAmount
        float depositAmount
        float totalAmount
        enum status
        datetime createdAt
    }

    PAYMENT {
        string id PK
        string bookingId FK
        float amount
        enum status
        string transactionId
        datetime createdAt
    }

    REVIEW {
        string id PK
        string bookingId FK
        string listingId FK
        string reviewerId FK
        float rating
        string comment
        datetime createdAt
    }
```

---

## 7. State Management & Mock-First Architecture

To ensure the mid-semester evaluation runs reliably without configuring PostgreSQL, Redis, or API keys:
1. **In-Memory Seed Data (`src/lib/mock-data.ts`)**:
   - 15 realistic items with real Indian prices (₹300 to ₹2,000/day) and northern Indian locations (Patiala, Chandigarh, Mohali, Delhi, Amritsar).
   - 6 user accounts across `RENTER`, `OWNER`, and `ADMIN` roles.
   - Initial bookings and authentic user feedback reviews.
2. **Interactive `BookingContext` (`src/contexts/booking-context.tsx`)**:
   - Manages active booking state in React memory so new reservations created in `/booking/[id]` immediately appear in `/rentals`.
3. **Interactive `AuthContext` (`src/contexts/auth-context.tsx`)**:
   - Provides user state, login/register mutations, and maintains credentials in `localStorage`.
4. **Persistent Wishlist (`src/lib/wishlist.ts`)**:
   - Persists favorited listing IDs in `localStorage`. Cross-tab and in-page updates broadcast via standard browser DOM events.

---

## 8. Verification & Test Report

- **Type Check & Compilation**:
  - `npm run build` executed and passed with code `0`.
  - Zero TypeScript errors across all 28 project files.
  - Static HTML generation completed for all 12 routes.
- **Route Health Status** (Verified on local server at `http://localhost:3000`):
  - `GET /` $\rightarrow$ **200 OK**
  - `GET /browse` $\rightarrow$ **200 OK**
  - `GET /listing/listing-1` $\rightarrow$ **200 OK**
  - `GET /login` $\rightarrow$ **200 OK**
  - `GET /register` $\rightarrow$ **200 OK**
  - `GET /owner` $\rightarrow$ **200 OK**
  - `GET /owner/listings/new` $\rightarrow$ **200 OK**
  - `GET /rentals` $\rightarrow$ **200 OK**
  - `GET /wishlist` $\rightarrow$ **200 OK**
  - `GET /profile` $\rightarrow$ **200 OK**
  - `GET /booking/listing-1?start=2024-09-12&end=2024-09-14` $\rightarrow$ **200 OK**
  - `GET /admin` $\rightarrow$ **200 OK**

---

## 9. Phase 2 Roadmap (Post Mid-Sem Development)

The codebase is structured to transition cleanly to production:
1. **Database Migration**:
   - Point `DATABASE_URL` in `.env` to a live PostgreSQL instance.
   - Run `npx prisma db push` to generate database tables directly from `prisma/schema.prisma`.
   - Swap mock helper functions with Prisma Client queries (`prisma.listing.findMany()`).
2. **Production Authentication**:
   - Implement NextAuth.js (Auth.js) session tokens, email/password bcrypt hashing, and Google OAuth.
3. **Payment Processing**:
   - Integrate Razorpay Standard Checkout SDK.
   - Set up API routes (`/api/payments/order` and `/api/payments/verify`) with webhook HMAC-SHA256 signature verification.
4. **Media Storage**:
   - Connect Cloudinary or AWS S3 upload widgets in `CreateListing` to replace raw image URL inputs with direct file uploads.
5. **Geolocation & Mapping**:
   - Integrate Mapbox GL JS to display nearby listings on an interactive visual map with radius sliders.
6. **Real-Time Features**:
   - In-app messaging via WebSockets/Pusher for renter-owner coordination.

---

## 10. How to Run Locally

```bash
# 1. Navigate to the project directory
cd C:\Users\Dhruv\.gemini\antigravity\scratch\rento

# 2. Install dependencies (if not already installed)
npm install

# 3. Launch the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your web browser.
