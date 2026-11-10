# Rento — Peer-to-Peer Local Rental & Equipment Marketplace

> **Version 1.0 (Mid-Semester Evaluation Build)**  
> Software Engineering Project — Modern, responsive MVP prototype for local peer-to-peer equipment and everyday item rentals.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Run the development server
npm run dev

# 3. Build for production (optional check)
npm run build
```

Open [http://localhost:3000](http://localhost:3000) to explore Rento.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19
- **Language**: TypeScript (strict mode, zero `any`)
- **Styling**: Tailwind CSS + Custom Design Tokens (Deep Teal Brand Palette)
- **UI Primitives**: Radix UI + Lucide React Icons
- **Data Validation**: Zod
- **Database / Schema**: Prisma ORM (with PostgreSQL-ready `schema.prisma`)
- **State Management**: React Context (`AuthContext`, `BookingContext`) with `localStorage` persistence

---

## Implemented Pages & Routes

| Route | Page | Description |
| :--- | :--- | :--- |
| `/` | **Home Page** | Hero search bar, Popular Categories, Featured Listings, How It Works, Owner CTA |
| `/browse` | **Browse Catalog** | Search bar, Category filters, Sorting (Price, Rating, Distance), Responsive Grid |
| `/listing/[id]` | **Listing Details** | Photo gallery, Owner info, Condition, Interactive Date & Price Calculator, Reviews |
| `/booking/[id]` | **Booking Flow** | 3-Step Flow: Review $\rightarrow$ Demo Card Payment $\rightarrow$ Confirmation State |
| `/rentals` | **My Rentals** | Upcoming and Past rentals with dynamic booking synchronization & cancellation |
| `/wishlist` | **Wishlist** | Favorited items saved across reloads via `localStorage` |
| `/owner` | **Owner Dashboard** | 4 Metric Cards (Earnings, Rentals, Rating), Listing table, Management actions |
| `/owner/listings/new` | **Create Listing** | Multi-section form with Zod schema validation & success screen |
| `/login` | **Login** | Demo authentication form + Google sign-in button |
| `/register` | **Register** | Account creation with dual role selection (*Renter* vs *Owner*) |
| `/profile` | **Profile** | User details, verification badges, rental history, settings placeholders |
| `/admin` | **Admin Dashboard** | Platform statistics and Users/Listings/Bookings tables with demo actions |

---

## Key Features That Work End-to-End

1. **Discovery & Search**: Browse 15 realistic items across 7 categories with real-time text and category filtering.
2. **Dynamic Price Calculator**: Select any start and end date on any listing to see immediate day calculation, daily rate multiplication, and security deposit addition.
3. **Complete Booking Lifecycle**: Request to book $\rightarrow$ review cost breakdown $\rightarrow$ submit demo payment $\rightarrow$ receive unique `RNT-XXXXXX` reference $\rightarrow$ view booking inside **My Rentals**.
4. **Wishlist State**: Toggle hearts on cards anywhere in the app to save/remove items instantly with persistent storage.
5. **Listing Creation**: Input item title, pricing, deposits, and image URLs with strict input validation.

---

## Detailed Documentation

For full architectural details, data flow diagrams, Prisma models, and the Phase 2 implementation roadmap, see:
- [**DOCUMENTATION.md**](./DOCUMENTATION.md)
