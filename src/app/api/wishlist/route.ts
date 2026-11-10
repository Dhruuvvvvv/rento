import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId") || session?.id;

    if (!userId) {
      return NextResponse.json({ items: [], listingIds: [] });
    }

    const wishlists = await prisma.wishlist.findMany({
      where: { userId },
      include: {
        listing: {
          include: { owner: true },
        },
      },
      orderBy: { createdAt: "desc" },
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
    return NextResponse.json({ items: [], listingIds: [] });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    const body = await request.json();
    const userId = session?.id || body.userId;
    const listingId = body.listingId as string;

    if (!userId || !listingId) {
      return NextResponse.json(
        { error: "userId and listingId required" },
        { status: 400 }
      );
    }

    const existing = await prisma.wishlist.findUnique({
      where: {
        userId_listingId: { userId, listingId },
      },
    });

    if (existing) {
      await prisma.wishlist.delete({ where: { id: existing.id } });
      return NextResponse.json({ wishlisted: false });
    } else {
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

