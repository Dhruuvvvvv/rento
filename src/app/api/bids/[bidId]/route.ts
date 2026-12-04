import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp, isValidOrigin } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";
import { applyBidAction, type BidPatchAction } from "@/lib/bid-store";

const patchBidSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("INCREASE_BID"),
    proposedDailyRate: z.coerce.number().int().positive(),
    renterNote: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal("WITHDRAW"),
  }),
  z.object({
    action: z.literal("NUDGE_INCREASE"),
    ownerTargetRate: z.coerce.number().int().positive(),
    ownerMessage: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal("ACCEPT"),
    ownerMessage: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal("REJECT"),
    ownerMessage: z.string().max(400).optional(),
  }),
]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ bidId: string }> }
) {
  try {
    if (!isValidOrigin(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const ip = getClientIp(request);
    const rl = checkRateLimit(`bid-patch:${ip}`, 40, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many bid updates. Please slow down." },
        { status: 429 }
      );
    }

    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to manage bids." },
        { status: 401 }
      );
    }

    const { bidId } = await context.params;
    const body = await request.json();
    const parsed = patchBidSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bid action." },
        { status: 400 }
      );
    }

    const result = await applyBidAction({
      bidId,
      actorId: session.id,
      actorRole: session.role,
      payload: parsed.data as BidPatchAction,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      bid: result.bid,
      booking: result.booking ?? null,
      outbidCount: result.outbidCount ?? 0,
    });
  } catch (error) {
    console.error("PATCH /api/bids/[bidId] error:", error);
    return NextResponse.json(
      { error: "Failed to update bid." },
      { status: 500 }
    );
  }
}
