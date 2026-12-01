import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionFromCookies, setSessionCookie } from "@/lib/auth";
import { hasDateConflict, calculateDistanceKm } from "@/lib/pricing";
import { mockListings, mockUsers, locationHubs } from "@/lib/mock-data";

const createListingSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  category: z.string().min(1, "Category is required"),
  description: z.string().min(20, "Description must be at least 20 characters"),
  condition: z.enum(["NEW", "LIKE_NEW", "GOOD", "FAIR"]).default("GOOD"),
  cancellationPolicy: z
    .enum(["FLEXIBLE", "MODERATE", "STRICT"])
    .default("FLEXIBLE"),
  pricePerDay: z.number().positive("Daily price must be greater than 0"),
  securityDeposit: z.number().min(0, "Security deposit cannot be negative"),
  location: z.string().min(2, "Location is required"),
  city: z.string().min(2, "City is required"),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  images: z.array(z.string().min(1)).min(1, "At least one image is required"),
  rentalRules: z.array(z.string()).optional().default([]),
  includedItems: z.array(z.string()).optional().default([]),
  minRentalDays: z.number().int().min(1).optional().default(1),
  maxRentalDays: z.number().int().min(1).optional().default(30),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim().toLowerCase() || "";
    const category = searchParams.get("category")?.trim().toLowerCase() || "";
    const city = searchParams.get("city")?.trim().toLowerCase() || "";
    const condition = searchParams.get("condition")?.trim().toUpperCase() || "";
    const minPrice = Number(searchParams.get("minPrice") || 0);
    const maxPrice = Number(searchParams.get("maxPrice") || 0);
    const minRating = Number(searchParams.get("minRating") || 0);
    const maxDistance = Number(searchParams.get("maxDistance") || 0);
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";
    const ownerId = searchParams.get("ownerId") || "";
    const sortBy = searchParams.get("sortBy") || "recommended";
    const userLat = Number(searchParams.get("lat") || 30.3398); // Default Patiala/Tricity ref
    const userLng = Number(searchParams.get("lng") || 76.3869);

    const dbListings = await prisma.listing.findMany({
      where: {
        ...(ownerId ? { ownerId } : { status: "ACTIVE" }),
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            rating: true,
            totalReviews: true,
            verificationStatus: true,
            avatarUrl: true,
            bio: true,
            city: true,
            createdAt: true,
          },
        },
        availabilityBlocks: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const sourceListings =
      dbListings.length > 0
        ? dbListings.map((l) => {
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
          })
        : mockListings.map((l) => ({
            ...l,
            owner: mockUsers.find((u) => u.id === l.ownerId),
            availabilityBlocks: [],
          }));

    let filtered = sourceListings.filter((item) => {
      if (category) {
        const itemCatSlug = item.category.toLowerCase().replace(/\s+/g, "-");
        if (
          item.category.toLowerCase() !== category &&
          itemCatSlug !== category
        ) {
          return false;
        }
      }

      if (city && city !== "all") {
        const itemCity = (item.city || item.location).toLowerCase();
        if (!itemCity.includes(city)) return false;
      }

      if (condition && item.condition !== condition) {
        return false;
      }

      if (minPrice > 0 && item.pricePerDay < minPrice) {
        return false;
      }

      if (maxPrice > 0 && item.pricePerDay > maxPrice) {
        return false;
      }

      if (minRating > 0 && item.rating < minRating) {
        return false;
      }

      if (maxDistance > 0 && (item.distance || 0) > maxDistance) {
        return false;
      }

      if (q) {
        const matches =
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          (item.city && item.city.toLowerCase().includes(q));
        if (!matches) return false;
      }

      if (startDate && endDate) {
        if (!item.isAvailable) return false;
        if (
          item.availabilityBlocks &&
          item.availabilityBlocks.length > 0 &&
          hasDateConflict(startDate, endDate, item.availabilityBlocks)
        ) {
          return false;
        }
      }

      return true;
    });

    switch (sortBy) {
      case "price-asc":
        filtered = [...filtered].sort((a, b) => a.pricePerDay - b.pricePerDay);
        break;
      case "price-desc":
        filtered = [...filtered].sort((a, b) => b.pricePerDay - a.pricePerDay);
        break;
      case "rating":
        filtered = [...filtered].sort((a, b) => b.rating - a.rating);
        break;
      case "distance":
        filtered = [...filtered].sort(
          (a, b) => (a.distance || 0) - (b.distance || 0)
        );
        break;
      case "newest":
        filtered = [...filtered].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        break;
      default:
        // Recommended: featured first, then rating * bookings
        filtered = [...filtered].sort((a, b) => {
          const scoreA =
            (a.featured ? 20 : 0) + a.rating * 4 + a.totalBookings * 0.5;
          const scoreB =
            (b.featured ? 20 : 0) + b.rating * 4 + b.totalBookings * 0.5;
          return scoreB - scoreA;
        });
        break;
    }

    return NextResponse.json({
      listings: filtered,
      total: filtered.length,
    });
  } catch (error) {
    console.error("GET /api/listings error:", error);
    return NextResponse.json(
      { listings: mockListings, total: mockListings.length },
      { status: 200 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to publish a new equipment listing." },
        { status: 401 }
      );
    }

    const ownerRecord = await prisma.user.findUnique({
      where: { id: session.id },
    });
    if (!ownerRecord) {
      return NextResponse.json(
        { error: "Your session is no longer valid. Please sign in again." },
        { status: 401 }
      );
    }

    const body = await request.json();

    // Normalize category slug/name & condition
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

    // Resolve city coordinates from hub if not explicitly supplied
    const hub = locationHubs.find(
      (h) => h.city.toLowerCase() === data.city.toLowerCase()
    );
    const latitude = data.latitude ?? hub?.latitude ?? 30.7046;
    const longitude = data.longitude ?? hub?.longitude ?? 76.7179;

    // Normalize category display name
    const categoryDisplayMap: Record<string, string> = {
      cameras: "Cameras",
      electronics: "Electronics",
      tools: "Tools",
      camping: "Camping",
      "event-equipment": "Event Equipment",
      gaming: "Gaming",
      "musical-instruments": "Musical Instruments",
    };
    const categoryName =
      categoryDisplayMap[data.category.toLowerCase()] || data.category;

    const created = await prisma.$transaction(async (tx) => {
      // Ensure user has OWNER role if they were a RENTER creating their first listing
      if (session && session.role === "RENTER") {
        await tx.user.update({
          where: { id: session.id },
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
          pricePerDay: data.pricePerDay,
          securityDeposit: data.securityDeposit,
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
          maxRentalDays: data.maxRentalDays,
          isAvailable: true,
          status: "ACTIVE",
        },
        include: {
          owner: true,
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

    // If user was upgraded from RENTER to OWNER, refresh their session cookie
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

