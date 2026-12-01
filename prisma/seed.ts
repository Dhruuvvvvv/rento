import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/db";
import {
  mockUsers,
  mockListings,
  mockBookings,
  mockReviews,
  categories,
  locationHubs,
  mockNotifications,
  mockMessages,
  mockReports,
  mockDisputes,
  mockOwnerPayouts,
  mockBids,
} from "../src/lib/mock-data";

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_PROD_SEED !== "true") {
    throw new Error(
      "Refusing to run demo seed script in production. Set ALLOW_PROD_SEED=true only if explicitly intended."
    );
  }
  console.log("Seeding Rento 2.0 PostgreSQL database...");

  const defaultPasswordHash = await bcrypt.hash("password123", 12);

  // 1. Seed Categories
  const categoryMap = new Map<string, string>();
  for (let i = 0; i < categories.length; i++) {
    const cat = categories[i];
    const created = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        icon: cat.icon,
        sortOrder: i,
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        icon: cat.icon,
        sortOrder: i,
      },
    });
    categoryMap.set(cat.name, created.id);
  }

  // 2. Seed Locations
  const locationMap = new Map<string, string>();
  for (const loc of locationHubs) {
    const created = await prisma.location.upsert({
      where: { name_city: { name: loc.name, city: loc.city } },
      update: {
        latitude: loc.latitude,
        longitude: loc.longitude,
        state: loc.state,
      },
      create: {
        name: loc.name,
        city: loc.city,
        state: loc.state,
        latitude: loc.latitude,
        longitude: loc.longitude,
      },
    });
    locationMap.set(loc.city, created.id);
  }

  // 3. Seed Users & Profiles
  for (const u of mockUsers) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {
        name: u.name,
        email: u.email,
        phone: u.phone,
        passwordHash: defaultPasswordHash,
        role: u.role,
        rating: u.rating,
        totalReviews: u.totalReviews,
        verificationStatus: u.verificationStatus,
        emailVerified: true,
        avatarUrl: u.avatarUrl,
        bio: u.bio,
        city: u.city,
      },
      create: {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        passwordHash: defaultPasswordHash,
        role: u.role,
        rating: u.rating,
        totalReviews: u.totalReviews,
        verificationStatus: u.verificationStatus,
        emailVerified: true,
        avatarUrl: u.avatarUrl,
        bio: u.bio,
        city: u.city,
        createdAt: new Date(u.createdAt),
      },
    });

    await prisma.profile.upsert({
      where: { userId: u.id },
      update: {
        govIdType: "Aadhaar KYC",
        govIdLast4: "4829",
        upiId: `${u.name.split(" ")[0].toLowerCase()}@okicici`,
        state: u.city === "Delhi" ? "Delhi NCR" : "Punjab / Tricity",
        preferredCities: [u.city || "Chandigarh", "Patiala", "Mohali"],
      },
      create: {
        userId: u.id,
        govIdType: "Aadhaar KYC",
        govIdLast4: "4829",
        upiId: `${u.name.split(" ")[0].toLowerCase()}@okicici`,
        state: u.city === "Delhi" ? "Delhi NCR" : "Punjab / Tricity",
        preferredCities: [u.city || "Chandigarh", "Patiala", "Mohali"],
      },
    });
  }

  // 4. Seed Listings & ListingImages
  for (const l of mockListings) {
    const categoryId = categoryMap.get(l.category) || null;
    const locationId = locationMap.get(l.city || "Chandigarh") || null;

    await prisma.listing.upsert({
      where: { id: l.id },
      update: {
        ownerId: l.ownerId,
        categoryId,
        locationId,
        title: l.title,
        description: l.description,
        category: l.category,
        condition: l.condition,
        status: l.status || "ACTIVE",
        cancellationPolicy: l.cancellationPolicy || "FLEXIBLE",
        pricePerDay: l.pricePerDay,
        securityDeposit: l.securityDeposit,
        latitude: l.latitude,
        longitude: l.longitude,
        location: l.location,
        city: l.city || "Chandigarh",
        images: l.images,
        rentalRules: l.rentalRules || [],
        includedItems: l.includedItems || [],
        minRentalDays: l.minRentalDays || 1,
        maxRentalDays: l.maxRentalDays || 30,
        isAvailable: l.isAvailable,
        featured: l.featured || false,
        viewsCount: l.viewsCount || 100,
        totalBookings: l.totalBookings,
        rating: l.rating,
        totalReviews: l.totalReviews,
      },
      create: {
        id: l.id,
        ownerId: l.ownerId,
        categoryId,
        locationId,
        title: l.title,
        description: l.description,
        category: l.category,
        condition: l.condition,
        status: l.status || "ACTIVE",
        cancellationPolicy: l.cancellationPolicy || "FLEXIBLE",
        pricePerDay: l.pricePerDay,
        securityDeposit: l.securityDeposit,
        latitude: l.latitude,
        longitude: l.longitude,
        location: l.location,
        city: l.city || "Chandigarh",
        images: l.images,
        rentalRules: l.rentalRules || [],
        includedItems: l.includedItems || [],
        minRentalDays: l.minRentalDays || 1,
        maxRentalDays: l.maxRentalDays || 30,
        isAvailable: l.isAvailable,
        featured: l.featured || false,
        viewsCount: l.viewsCount || 100,
        totalBookings: l.totalBookings,
        rating: l.rating,
        totalReviews: l.totalReviews,
        createdAt: new Date(l.createdAt),
      },
    });

    await prisma.listingImage.deleteMany({ where: { listingId: l.id } });
    for (let idx = 0; idx < l.images.length; idx++) {
      await prisma.listingImage.create({
        data: {
          listingId: l.id,
          url: l.images[idx],
          sortOrder: idx,
          isPrimary: idx === 0,
        },
      });
    }
  }

  // 5. Seed Bookings, BookingItems, AvailabilityBlocks & Payments
  for (const b of mockBookings) {
    const listing = mockListings.find((item) => item.id === b.listingId);
    const code = b.bookingCode || `RNT-${b.id.toUpperCase()}`;

    await prisma.booking.upsert({
      where: { id: b.id },
      update: {
        bookingCode: code,
        listingId: b.listingId,
        renterId: b.renterId,
        startDate: new Date(b.startDate),
        endDate: new Date(b.endDate),
        daysCount: b.daysCount || 1,
        rentalAmount: b.rentalAmount,
        serviceFee: b.serviceFee || 0,
        depositAmount: b.depositAmount,
        totalAmount: b.totalAmount,
        status: b.status,
        depositStatus: b.depositStatus || "HELD",
        renterNotes: b.renterNotes,
      },
      create: {
        id: b.id,
        bookingCode: code,
        listingId: b.listingId,
        renterId: b.renterId,
        startDate: new Date(b.startDate),
        endDate: new Date(b.endDate),
        daysCount: b.daysCount || 1,
        rentalAmount: b.rentalAmount,
        serviceFee: b.serviceFee || 0,
        depositAmount: b.depositAmount,
        totalAmount: b.totalAmount,
        status: b.status,
        depositStatus: b.depositStatus || "HELD",
        renterNotes: b.renterNotes,
        createdAt: new Date(b.createdAt),
      },
    });

    await prisma.bookingItem.deleteMany({ where: { bookingId: b.id } });
    if (listing) {
      await prisma.bookingItem.create({
        data: {
          bookingId: b.id,
          listingId: listing.id,
          name: listing.title,
          quantity: 1,
          pricePerDay: listing.pricePerDay,
          days: b.daysCount || 1,
          subtotal: b.rentalAmount,
        },
      });
    }

    if (["CONFIRMED", "ACTIVE", "APPROVED"].includes(b.status)) {
      await prisma.availabilityBlock.deleteMany({ where: { bookingId: b.id } });
      await prisma.availabilityBlock.create({
        data: {
          listingId: b.listingId,
          bookingId: b.id,
          startDate: new Date(b.startDate),
          endDate: new Date(b.endDate),
          reason: "BOOKED",
        },
      });
    }

    await prisma.payment.upsert({
      where: { bookingId: b.id },
      update: {
        amount: b.totalAmount,
        status: "COMPLETED",
        paymentProvider: "RAZORPAY",
        method: "UPI / Card",
        razorpayOrderId: `order_${b.id.replace("-", "_")}`,
        razorpayPaymentId: `pay_${b.id.replace("-", "_")}`,
        transactionId: `TXN-${code}`,
        capturedAt: new Date(b.createdAt),
      },
      create: {
        bookingId: b.id,
        amount: b.totalAmount,
        status: "COMPLETED",
        paymentProvider: "RAZORPAY",
        method: "UPI / Card",
        razorpayOrderId: `order_${b.id.replace("-", "_")}`,
        razorpayPaymentId: `pay_${b.id.replace("-", "_")}`,
        transactionId: `TXN-${code}`,
        capturedAt: new Date(b.createdAt),
      },
    });
  }

  // 6. Seed Reviews
  for (const r of mockReviews) {
    await prisma.review.upsert({
      where: { id: r.id },
      update: {
        rating: r.rating,
        cleanlinessRating: r.cleanlinessRating || 5,
        communicationRating: r.communicationRating || 5,
        valueRating: r.valueRating || 5,
        comment: r.comment,
        ownerReply: r.ownerReply,
      },
      create: {
        id: r.id,
        bookingId: r.bookingId,
        listingId: r.listingId,
        reviewerId: r.reviewerId,
        rating: r.rating,
        cleanlinessRating: r.cleanlinessRating || 5,
        communicationRating: r.communicationRating || 5,
        valueRating: r.valueRating || 5,
        comment: r.comment,
        ownerReply: r.ownerReply,
        createdAt: new Date(r.createdAt),
      },
    });
  }

  // 7. Seed Notifications, Messages, Reports, Disputes & Payouts
  for (const n of mockNotifications) {
    await prisma.notification.upsert({
      where: { id: n.id },
      update: { title: n.title, message: n.message, isRead: n.isRead },
      create: {
        id: n.id,
        userId: n.userId,
        title: n.title,
        message: n.message,
        type: n.type,
        link: n.link,
        isRead: n.isRead,
        createdAt: new Date(n.createdAt),
      },
    });
  }

  for (const m of mockMessages) {
    await prisma.message.upsert({
      where: { id: m.id },
      update: { content: m.content, isRead: m.isRead },
      create: {
        id: m.id,
        senderId: m.senderId,
        receiverId: m.receiverId,
        listingId: m.listingId,
        bookingId: m.bookingId,
        content: m.content,
        isRead: m.isRead,
        createdAt: new Date(m.createdAt),
      },
    });
  }

  for (const rep of mockReports) {
    await prisma.report.upsert({
      where: { id: rep.id },
      update: { status: rep.status, adminNotes: rep.adminNotes },
      create: {
        id: rep.id,
        reporterId: rep.reporterId,
        listingId: rep.listingId,
        reason: rep.reason,
        details: rep.details,
        status: rep.status,
        adminNotes: rep.adminNotes,
        resolvedAt: rep.resolvedAt ? new Date(rep.resolvedAt) : null,
        createdAt: new Date(rep.createdAt),
      },
    });
  }

  for (const disp of mockDisputes) {
    await prisma.dispute.upsert({
      where: { id: disp.id },
      update: { status: disp.status, resolutionNotes: disp.resolutionNotes },
      create: {
        id: disp.id,
        bookingId: disp.bookingId,
        initiatorId: disp.initiatorId,
        reason: disp.reason,
        description: disp.description,
        claimAmount: disp.claimAmount,
        status: disp.status,
        resolutionNotes: disp.resolutionNotes,
        resolvedAmount: disp.resolvedAmount,
        resolvedAt: disp.resolvedAt ? new Date(disp.resolvedAt) : null,
        createdAt: new Date(disp.createdAt),
      },
    });
  }

  for (const pay of mockOwnerPayouts) {
    await prisma.ownerPayout.upsert({
      where: { id: pay.id },
      update: { status: pay.status, referenceId: pay.referenceId },
      create: {
        id: pay.id,
        ownerId: pay.ownerId,
        bookingId: pay.bookingId,
        grossAmount: pay.grossAmount,
        platformFee: pay.platformFee,
        netAmount: pay.netAmount,
        status: pay.status,
        payoutMethod: pay.payoutMethod,
        referenceId: pay.referenceId,
        paidAt: pay.paidAt ? new Date(pay.paidAt) : null,
        createdAt: new Date(pay.createdAt),
      },
    });
  }

  // Seed competing marketplace bids
  for (const bid of mockBids) {
    await prisma.bid.upsert({
      where: { id: bid.id },
      update: {
        proposedDailyRate: bid.proposedDailyRate,
        ownerTargetRate: bid.ownerTargetRate ?? null,
        ownerMessage: bid.ownerMessage ?? null,
        status: bid.status,
        compositeScore: bid.compositeScore,
      },
      create: {
        id: bid.id,
        listingId: bid.listingId,
        renterId: bid.renterId,
        startDate: new Date(bid.startDate),
        endDate: new Date(bid.endDate),
        proposedDailyRate: bid.proposedDailyRate,
        eventualDailyRate: bid.eventualDailyRate ?? null,
        ownerTargetRate: bid.ownerTargetRate ?? null,
        renterNote: bid.renterNote ?? null,
        ownerMessage: bid.ownerMessage ?? null,
        status: bid.status,
        compositeScore: bid.compositeScore,
        expiresAt: bid.expiresAt ? new Date(bid.expiresAt) : null,
        createdAt: new Date(bid.createdAt),
      },
    });
  }

  console.log("✅ Rento 2.0 seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

