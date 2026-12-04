import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/session";
import { listBidsForRenter } from "@/lib/bid-store";

export async function GET() {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ bids: [] }, { status: 200 });
    }

    const bids = await listBidsForRenter(session.id);
    return NextResponse.json({ bids });
  } catch (error) {
    console.error("GET /api/bids/mine error:", error);
    return NextResponse.json({ bids: [] }, { status: 200 });
  }
}
