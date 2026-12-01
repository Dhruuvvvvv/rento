import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { listBidsForRenter } from "@/lib/bid-store";

export async function GET() {
  try {
    const session = await getSessionFromCookies();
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
