import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";
import {
  getFallbackNotifications,
  markFallbackNotificationRead,
} from "@/lib/bid-store";

export async function GET() {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized", notifications: [], unreadCount: 0 },
        { status: 401 }
      );
    }

    const fallbackList = getFallbackNotifications(session.id);
    let dbNotifications: Array<{
      id: string;
      userId: string;
      title: string;
      message: string;
      body: string;
      type: string;
      link: string | null;
      listingId?: string | null;
      bidId?: string | null;
      targetRate?: number | null;
      isRead: boolean;
      read: boolean;
      createdAt: string;
    }> = [];

    try {
      const notifications = await prisma.notification.findMany({
        where: { userId: session.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      });
      dbNotifications = notifications.map((n) => ({
        ...n,
        body: n.message,
        read: n.isRead,
        createdAt: n.createdAt.toISOString(),
      }));
    } catch {
      // Fallback notifications still served
    }

    const mergedMap = new Map<string, (typeof dbNotifications)[number]>();
    for (const n of fallbackList) {
      mergedMap.set(n.id, {
        ...n,
        body: n.body || n.message,
        link: n.link ?? null,
        read: n.isRead,
      });
    }
    for (const n of dbNotifications) {
      mergedMap.set(n.id, n);
    }

    const merged = Array.from(mergedMap.values())
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 30);

    return NextResponse.json({
      notifications: merged,
      unreadCount: merged.filter((n) => !n.isRead).length,
    });
  } catch (error) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json(
      { error: "Failed to load notifications", notifications: [], unreadCount: 0 },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    if (body.markAllRead || body.markAll) {
      markFallbackNotificationRead(session.id);
      try {
        await prisma.notification.updateMany({
          where: { userId: session.id, isRead: false },
          data: { isRead: true },
        });
      } catch {
        // Fallback already updated
      }
      return NextResponse.json({ success: true });
    }

    if (typeof body.notificationId === "string" && body.notificationId) {
      markFallbackNotificationRead(session.id, body.notificationId);
      try {
        await prisma.notification.updateMany({
          where: { id: body.notificationId, userId: session.id },
          data: { isRead: true },
        });
      } catch {
        // Fallback already updated
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/notifications error:", error);
    return NextResponse.json(
      { error: "Failed to update notifications" },
      { status: 500 }
    );
  }
}
