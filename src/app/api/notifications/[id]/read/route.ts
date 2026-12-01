import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";
import { markFallbackNotificationRead } from "@/lib/bid-store";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Mark in fallback store as well so offline/hybrid state stays consistent
    markFallbackNotificationRead(session.id, id);

    try {
      await prisma.notification.updateMany({
        where: { id, userId: session.id },
        data: { isRead: true },
      });
    } catch {
      // Fallback already marked read
    }

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("PATCH /api/notifications/[id]/read error:", error);
    return NextResponse.json(
      { error: "Failed to mark notification as read." },
      { status: 500 }
    );
  }
}
