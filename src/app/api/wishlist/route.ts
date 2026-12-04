import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";

const toggleWishlistSchema = z.object({
  listingId: z.string().min(1, "listingId is required"),
});

const SAFE_OWNER_SELECT = {
  id: true,
  name: true,
  rating: true,
  totalReviews: true,
  verificationStatus: true,
  avatarUrl: true,
  city: true,
} as const;

export async function GET() {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized", listings: [], listingIds: [] },
        { status: 401 }
      );
    }

    const wishlists = await prisma.wishlist.findMany({
      where: { userId: session.id },
      include: {
        listing: {
          include: {
            owner: { select: SAFE_OWNER_SELECT },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({
      listingIds: wishlists.map((w) => w.listingId),
      listings: wishlists.map((w) => ({
        ...w.listing,
        createdAt: w.listing.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/wishlist error:", error);
    return NextResponse.json(
      { error: "Failed to load wishlist", listings: [], listingIds: [] },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`wishlist:${session.id}:${ip}`, 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many wishlist updates. Please slow down." },
        { status: 429 }
      );
    }

    const body = await request.json();
    if (body.clearAll === true) {
      await prisma.wishlist.deleteMany({ where: { userId: session.id } });
      return NextResponse.json({ cleared: true, listingIds: [] });
    }

    const parsed = toggleWishlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "listingId is required" },
        { status: 400 }
      );
    }

    const userId = session.id;
    const { listingId } = parsed.data;

    const existing = await prisma.wishlist.findUnique({
      where: {
        userId_listingId: { userId, listingId },
      },
    });

    if (existing) {
      await prisma.wishlist.delete({ where: { id: existing.id } });
      return NextResponse.json({ wishlisted: false });
    } else {
      const listingExists = await prisma.listing.findUnique({
        where: { id: listingId },
        select: { id: true },
      });
      if (!listingExists) {
        return NextResponse.json(
          { error: "Listing not found." },
          { status: 404 }
        );
      }
      await prisma.wishlist.create({
        data: { userId, listingId },
      });
      return NextResponse.json({ wishlisted: true });
    }
  } catch (error) {
    console.error("POST /api/wishlist error:", error);
    return NextResponse.json(
      { error: "Failed to toggle wishlist" },
      { status: 500 }
    );
  }
}
