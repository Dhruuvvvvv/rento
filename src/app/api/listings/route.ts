import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  setSessionCookie,
  checkRateLimit,
  getClientIp,
} from "@/lib/auth";
import { getActiveSession } from "@/lib/session";
import { isSafeImageUrl } from "@/lib/image-validation";
import { hasDateConflict, calculateDistanceKm } from "@/lib/pricing";
import { locationHubs } from "@/lib/mock-data";

const SAFE_OWNER_PUBLIC_SELECT = {
  id: true,
  name: true,
  role: true,
  rating: true,
  totalReviews: true,
  verificationStatus: true,
  avatarUrl: true,
  bio: true,
  city: true,
  createdAt: true,
} as const;

const createListingSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters").max(160),
  category: z.string().min(1, "Category is required").max(80),
  description: z.string().min(20, "Description must be at least 20 characters").max(3000),
  condition: z.enum(["NEW", "LIKE_NEW", "GOOD", "FAIR"]).default("GOOD"),
  cancellationPolicy: z
    .enum(["FLEXIBLE", "MODERATE", "STRICT"])
    .default("FLEXIBLE"),
  pricePerDay: z.number().positive("Daily price must be greater than 0").max(500000),
  securityDeposit: z.number().min(0, "Security deposit cannot be negative").max(2000000),
  location: z.string().min(2, "Location is required").max(160),
  city: z.string().min(2, "City is required").max(80),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  images: z
    .array(
      z
        .string()
        .min(1)
        .max(1000)
        .refine(isSafeImageUrl, "Image URL must be a valid https:// or /uploads/ path")
    )
    .min(1, "At least one image is required")
    .max(12),
  rentalRules: z.array(z.string().max(300)).max(20).optional().default([]),
  includedItems: z.array(z.string().max(200)).max(30).optional().default([]),
  minRentalDays: z.number().int().min(1).max(365).optional().default(1),
  maxRentalDays: z.number().int().min(1).max(365).optional().default(30),
  allowBidding: z.boolean().optional().default(true),
  minBidDailyRate: z.number().int().positive().max(500000).nullable().optional(),
});

const CATEGORY_DISPLAY_MAP: Record<string, string> = {
  cameras: "Cameras",
  electronics: "Electronics",
  tools: "Tools",
  camping: "Camping",
  "camping-gear": "Camping",
  "event-equipment": "Event Equipment",
  gaming: "Gaming",
  "musical-instruments": "Musical Instruments",
};

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const city = searchParams.get("city")?.trim() || "";
    const condition = searchParams.get("condition")?.trim().toUpperCase() || "";
    const minPrice = Number(searchParams.get("minPrice") || 0);
    const maxPrice = Number(searchParams.get("maxPrice") || 0);
    const minRating = Number(searchParams.get("minRating") || 0);
    const maxDistance = Number(searchParams.get("maxDistance") || 0);
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";
    const ownerId = searchParams.get("ownerId") || "";
    const negotiable = searchParams.get("negotiable") === "true";
    const sortBy = searchParams.get("sortBy") || "recommended";
    const userLat = Number(searchParams.get("lat") || 30.3398);
    const userLng = Number(searchParams.get("lng") || 76.3869);
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 48)));

    let allowNonActiveOwnerView = false;
    if (ownerId) {
      const session = await getActiveSession();
      allowNonActiveOwnerView =
        Boolean(session) &&
        (session!.id === ownerId || session!.role === "ADMIN");
    }

    const where: Prisma.ListingWhereInput = {
      ...(ownerId
        ? allowNonActiveOwnerView
          ? { ownerId }
          : { ownerId, status: "ACTIVE" }
        : { status: "ACTIVE" }),
    };

    if (category) {
      const normalized = CATEGORY_DISPLAY_MAP[category.toLowerCase()] || category;
      where.category = { equals: normalized, mode: "insensitive" };
    }

    if (city && city.toLowerCase() !== "all") {
      where.OR = [
        { city: { contains: city, mode: "insensitive" } },
        { location: { contains: city, mode: "insensitive" } },
      ];
    }

    if (["NEW", "LIKE_NEW", "GOOD", "FAIR"].includes(condition)) {
      where.condition = condition as "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";
    }

    if (minPrice > 0 || maxPrice > 0) {
      where.pricePerDay = {
        ...(minPrice > 0 ? { gte: minPrice } : {}),
        ...(maxPrice > 0 ? { lte: maxPrice } : {}),
      };
    }

    if (minRating > 0) {
      where.rating = { gte: minRating };
    }

    if (negotiable) {
      where.allowBidding = true;
    }

    if (q) {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { category: { contains: q, mode: "insensitive" } },
            { location: { contains: q, mode: "insensitive" } },
            { city: { contains: q, mode: "insensitive" } },
          ],
        },
      ];
    }

    if (startDate && endDate) {
      where.isAvailable = true;
    }

    let orderBy: Prisma.ListingOrderByWithRelationInput[] = [
      { featured: "desc" },
      { rating: "desc" },
      { totalBookings: "desc" },
    ];
    if (sortBy === "price-asc") orderBy = [{ pricePerDay: "asc" }];
    else if (sortBy === "price-desc") orderBy = [{ pricePerDay: "desc" }];
    else if (sortBy === "rating") orderBy = [{ rating: "desc" }];
    else if (sortBy === "newest") orderBy = [{ createdAt: "desc" }];

    // If distance or date conflict filters are active, fetch up to 200 matching rows to filter accurately
    const needsPostFilter = maxDistance > 0 || (Boolean(startDate) && Boolean(endDate)) || sortBy === "distance";

    const [dbListings, dbTotal] = await Promise.all([
      prisma.listing.findMany({
        where,
        include: {
          owner: { select: SAFE_OWNER_PUBLIC_SELECT },
          availabilityBlocks: {
            where: { endDate: { gte: new Date() } },
          },
        },
        orderBy,
        skip: needsPostFilter ? undefined : (page - 1) * limit,
        take: needsPostFilter ? 200 : limit,
      }),
      prisma.listing.count({ where }),
    ]);

    let mapped = dbListings.map((l) => {
      const dist =
        l.latitude && l.longitude
          ? calculateDistanceKm(userLat, userLng, l.latitude, l.longitude)
          : 3.5;
      return {
        ...l,
        latitude: l.latitude ?? 30.7046,
        longitude: l.longitude ?? 76.7179,
        createdAt: l.createdAt.toISOString(),
        distance: dist,
        owner: l.owner
          ? {
              ...l.owner,
              createdAt: l.owner.createdAt.toISOString(),
            }
          : undefined,
        availabilityBlocks: l.availabilityBlocks.map((b) => ({
          ...b,
          startDate: b.startDate.toISOString(),
          endDate: b.endDate.toISOString(),
        })),
      };
    });

    if (maxDistance > 0) {
      mapped = mapped.filter((item) => (item.distance || 0) <= maxDistance);
    }

    if (startDate && endDate) {
      mapped = mapped.filter(
        (item) =>
          !item.availabilityBlocks.length ||
          !hasDateConflict(startDate, endDate, item.availabilityBlocks)
      );
    }

    if (sortBy === "distance") {
      mapped = [...mapped].sort((a, b) => (a.distance || 0) - (b.distance || 0));
    }

    const total = needsPostFilter ? mapped.length : dbTotal;
    const paginated = needsPostFilter
      ? mapped.slice((page - 1) * limit, page * limit)
      : mapped;

    return NextResponse.json(
      {
        listings: paginated,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/listings error:", error);
    return NextResponse.json(
      { error: "Failed to load listings." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`create-listing:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many listing requests. Please try again shortly." },
        { status: 429 }
      );
    }

    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to publish a new equipment listing." },
        { status: 401 }
      );
    }

    const ownerRecord = await prisma.user.findUnique({
      where: { id: session.id },
    });
    if (!ownerRecord || ownerRecord.isSuspended) {
      return NextResponse.json(
        { error: "Your session is no longer valid. Please sign in again." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const rawPrice = Number(body.pricePerDay ?? body.price ?? 0);
    const rawDeposit = Number(body.securityDeposit ?? body.deposit ?? 0);
    const normalizedCondition =
      body.condition === "EXCELLENT" ? "LIKE_NEW" : body.condition;

    const parsed = createListingSchema.safeParse({
      ...body,
      condition: normalizedCondition,
      pricePerDay: rawPrice,
      securityDeposit: rawDeposit,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid listing details",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const ownerId = ownerRecord.id;

    const hub = locationHubs.find(
      (h) => h.city.toLowerCase() === data.city.toLowerCase()
    );
    const latitude = data.latitude ?? hub?.latitude ?? 30.7046;
    const longitude = data.longitude ?? hub?.longitude ?? 76.7179;

    const categoryName =
      CATEGORY_DISPLAY_MAP[data.category.toLowerCase()] || data.category;

    const created = await prisma.$transaction(async (tx) => {
      if (ownerRecord.role === "RENTER") {
        await tx.user.update({
          where: { id: ownerId },
          data: { role: "OWNER" },
        });
      }

      const listing = await tx.listing.create({
        data: {
          ownerId,
          title: data.title.trim(),
          description: data.description.trim(),
          category: categoryName,
          condition: data.condition,
          cancellationPolicy: data.cancellationPolicy,
          pricePerDay: Math.round(data.pricePerDay),
          allowBidding: data.allowBidding ?? true,
          minBidDailyRate: data.minBidDailyRate
            ? Math.round(data.minBidDailyRate)
            : null,
          securityDeposit: Math.round(data.securityDeposit),
          location: `${data.location.trim()}, ${data.city}`,
          city: data.city,
          latitude,
          longitude,
          images: data.images,
          rentalRules:
            data.rentalRules.length > 0
              ? data.rentalRules
              : [
                  "Original government photo ID required at handover.",
                  "Return equipment clean and in identical working condition.",
                ],
          includedItems:
            data.includedItems.length > 0
              ? data.includedItems
              : [data.title.trim(), "Protective Carry Case", "Power / Charging Accessories"],
          minRentalDays: data.minRentalDays,
          maxRentalDays: Math.max(data.minRentalDays, data.maxRentalDays),
          isAvailable: true,
          status: "ACTIVE",
        },
        include: {
          owner: { select: SAFE_OWNER_PUBLIC_SELECT },
        },
      });

      for (let i = 0; i < data.images.length; i++) {
        await tx.listingImage.create({
          data: {
            listingId: listing.id,
            url: data.images[i],
            sortOrder: i,
            isPrimary: i === 0,
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: ownerId,
          title: "Listing Published Live",
          message: `"${listing.title}" is now live in ${data.city} at ₹${listing.pricePerDay}/day.`,
          type: "LISTING",
          link: `/listing/${listing.id}`,
        },
      });

      return listing;
    });

    if (ownerRecord.role === "RENTER") {
      await setSessionCookie({
        id: ownerRecord.id,
        email: ownerRecord.email,
        name: ownerRecord.name,
        role: "OWNER",
        verificationStatus: ownerRecord.verificationStatus,
      });
    }

    return NextResponse.json(
      {
        listing: {
          ...created,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/listings error:", error);
    return NextResponse.json(
      { error: "Failed to publish listing. Please verify your inputs." },
      { status: 500 }
    );
  }
}
