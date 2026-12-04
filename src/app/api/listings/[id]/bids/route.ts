import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp, isValidOrigin } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";
import type { BidSortMode } from "@/lib/bidding";
import {
  createBidRecord,
  listBidsForListing,
  nudgeCompetingBiddersForListing,
} from "@/lib/bid-store";

const createBidSchema = z.object({
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  proposedDailyRate: z.coerce
    .number()
    .int("Bid rate must be a whole ₹ amount")
    .positive("Bid rate must be greater than ₹0"),
  renterNote: z.string().max(400).optional(),
});

const bulkNudgeSchema = z.object({
  action: z.literal("NUDGE_ALL"),
  targetRate: z.coerce.number().int().positive().optional(),
  message: z.string().max(400).optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getActiveSession();
    const { searchParams } = new URL(request.url);
    const rawSort = searchParams.get("sortBy") || "score";
    const sortBy: BidSortMode = ["score", "price", "rating", "newest"].includes(
      rawSort
    )
      ? (rawSort as BidSortMode)
      : "score";

    const data = await listBidsForListing({
      listingId: id,
      viewerId: session?.id ?? null,
      viewerRole: session?.role ?? null,
      sortBy,
    });

    if (!data) {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/listings/[id]/bids error:", error);
    return NextResponse.json(
      { error: "Failed to load bids for listing." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const ip = getClientIp(request);
    const rl = checkRateLimit(`bid-create:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many bid submissions. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to submit an offer or bid." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = createBidSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bid payload." },
        { status: 400 }
      );
    }

    const result = await createBidRecord({
      listingId: id,
      renterId: session.id,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      proposedDailyRate: parsed.data.proposedDailyRate,
      renterNote: parsed.data.renterNote,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({ bid: result.bid }, { status: 201 });
  } catch (error) {
    console.error("POST /api/listings/[id]/bids error:", error);
    return NextResponse.json(
      { error: "Failed to place bid." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const ip = getClientIp(request);
    const rl = checkRateLimit(`bid-nudge-all:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please wait before sending more nudges." },
        { status: 429 }
      );
    }

    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = bulkNudgeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bulk nudge request." },
        { status: 400 }
      );
    }

    const result = await nudgeCompetingBiddersForListing({
      listingId: id,
      ownerId: session.id,
      actorRole: session.role,
      customTargetRate: parsed.data.targetRate,
      customMessage: parsed.data.message,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      nudgedCount: result.nudgedCount,
      targetRate: result.targetRate,
    });
  } catch (error) {
    console.error("PATCH /api/listings/[id]/bids error:", error);
    return NextResponse.json(
      { error: "Failed to notify competing bidders." },
      { status: 500 }
    );
  }
}
