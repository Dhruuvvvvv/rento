# PRODUCT.md — Rento 2.0

## Product Truth
**Rento** is a peer-to-peer equipment and everyday item rental marketplace built for the Indian market. It connects local equipment owners (photographers, studios, DIY enthusiasts, gamers, event organizers, trekkers) with verified renters nearby who need high-grade gear for days or weeks without paying full retail price.

## Core Mechanism
1. **Verified Discovery**: Renters browse gear by category, city/distance (Patiala, Chandigarh, Mohali, Delhi, Amritsar, Mumbai, Bengaluru), price range, condition (`NEW`, `LIKE_NEW`, `GOOD`, `FAIR`), and live date availability.
2. **Escrow-Backed Booking Engine**: Server-side calculation of daily rental rate × duration + refundable security deposit + platform protection fee. Concurrent double-booking prevention via PostgreSQL transactions.
3. **Razorpay Payment & Deposit Lifecycle**: Renters pay via Razorpay Checkout (Test Mode supported with HMAC-SHA256 verification). Owners approve or reject requests, track active handovers, and complete rentals to release or settle security deposits.
4. **Three-Sided Ecosystem**:
   - **Renters**: Search, interactive map discovery, wishlist, booking lifecycle, messaging, reviews, dispute reporting, downloadable receipts.
   - **Owners**: Inventory management, multi-image uploads, custom availability blocking, booking approval/rejection, earnings analytics, payout ledger.
   - **Admins**: Platform-wide KPI telemetry, user verification/suspension, listing moderation, dispute resolution, review moderation, audit logs.

