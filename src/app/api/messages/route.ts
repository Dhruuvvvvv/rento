import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";

const sendMessageSchema = z.object({
  receiverId: z.string().min(1, "Recipient is required"),
  listingId: z.string().optional().nullable(),
  bookingId: z.string().optional().nullable(),
  content: z.string().min(1, "Message cannot be empty").max(2000),
});

const markReadSchema = z.object({
  peerId: z.string().min(1, "peerId is required"),
});

const USER_SELECT = {
  id: true,
  name: true,
  avatarUrl: true,
  role: true,
  verificationStatus: true,
  city: true,
};

export async function GET(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to view messages.", threads: [], messages: [] },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const peerId = searchParams.get("peerId") || "";
    const listingId = searchParams.get("listingId") || "";
    const userId = session.id;

    const allUserMessages = await prisma.message.findMany({
      where: {
        OR: [{ senderId: userId }, { receiverId: userId }],
      },
      include: {
        sender: { select: USER_SELECT },
        receiver: { select: USER_SELECT },
        listing: {
          select: {
            id: true,
            title: true,
            images: true,
            pricePerDay: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    allUserMessages.reverse();

    // Build thread list grouped by peer user
    const threadMap = new Map<
      string,
      {
        peer: {
          id: string;
          name: string;
          avatarUrl: string | null;
          role: string;
          verificationStatus: string;
          city: string | null;
        };
        lastMessage: {
          id: string;
          content: string;
          senderId: string;
          createdAt: string;
          isRead: boolean;
        } | null;
        unreadCount: number;
        listing: {
          id: string;
          title: string;
          images: string[];
          pricePerDay: number;
        } | null;
      }
    >();

    for (const m of allUserMessages) {
      const other = m.senderId === userId ? m.receiver : m.sender;
      const existing = threadMap.get(other.id);
      const isUnreadIncoming = m.receiverId === userId && !m.isRead;

      threadMap.set(other.id, {
        peer: other,
        lastMessage: {
          id: m.id,
          content: m.content,
          senderId: m.senderId,
          createdAt: m.createdAt.toISOString(),
          isRead: m.isRead,
        },
        unreadCount: (existing?.unreadCount || 0) + (isUnreadIncoming ? 1 : 0),
        listing: m.listing || existing?.listing || null,
      });
    }

    // If a specific peerId was requested for a new conversation not yet in threadMap
    if (peerId && peerId !== userId && !threadMap.has(peerId)) {
      const [peerUser, contextListing] = await Promise.all([
        prisma.user.findUnique({ where: { id: peerId }, select: USER_SELECT }),
        listingId
          ? prisma.listing.findUnique({
              where: { id: listingId },
              select: { id: true, title: true, images: true, pricePerDay: true },
            })
          : Promise.resolve(null),
      ]);

      if (peerUser) {
        threadMap.set(peerUser.id, {
          peer: peerUser,
          lastMessage: null,
          unreadCount: 0,
          listing: contextListing,
        });
      }
    }

    const threads = Array.from(threadMap.values()).sort((a, b) => {
      const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : Date.now();
      const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : Date.now();
      return timeB - timeA;
    });

    const filteredMessages = peerId
      ? allUserMessages.filter(
          (m) =>
            (m.senderId === userId && m.receiverId === peerId) ||
            (m.senderId === peerId && m.receiverId === userId)
        )
      : allUserMessages;

    return NextResponse.json({
      currentUserId: userId,
      threads,
      messages: filteredMessages.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/messages error:", error);
    return NextResponse.json(
      { error: "Failed to load messages.", threads: [], messages: [] },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to send messages." },
        { status: 401 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`message:${session.id}:${ip}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many messages sent. Please wait a moment." },
        { status: 429 }
      );
    }

    const rawBody = await request.json();
    const body = {
      ...rawBody,
      content: rawBody.content ?? rawBody.body ?? "",
    };

    const parsed = sendMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message" },
        { status: 400 }
      );
    }

    const senderId = session.id;
    const { receiverId, listingId, bookingId, content } = parsed.data;

    if (receiverId === senderId) {
      return NextResponse.json(
        { error: "You cannot send a message to yourself." },
        { status: 400 }
      );
    }

    const receiver = await prisma.user.findUnique({
      where: { id: receiverId },
      select: { id: true, name: true },
    });
    if (!receiver) {
      return NextResponse.json(
        { error: "Recipient user not found." },
        { status: 404 }
      );
    }

    // Validate optional foreign keys so invalid IDs never cause FK crashes
    let validListingId: string | null = null;
    if (listingId) {
      const exists = await prisma.listing.findUnique({
        where: { id: listingId },
        select: { id: true },
      });
      if (exists) validListingId = exists.id;
    }

    let validBookingId: string | null = null;
    if (bookingId) {
      const exists = await prisma.booking.findUnique({
        where: { id: bookingId },
        select: {
          id: true,
          renterId: true,
          listing: { select: { ownerId: true } },
        },
      });
      if (
        exists &&
        (session.role === "ADMIN" ||
          exists.renterId === senderId ||
          exists.listing.ownerId === senderId)
      ) {
        validBookingId = exists.id;
      }
    }

    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          senderId,
          receiverId,
          listingId: validListingId,
          bookingId: validBookingId,
          content: content.trim(),
        },
        include: {
          sender: { select: USER_SELECT },
          receiver: { select: USER_SELECT },
          listing: {
            select: { id: true, title: true, images: true, pricePerDay: true },
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: receiverId,
          title: `New Message from ${created.sender.name}`,
          message: content.trim().slice(0, 120),
          type: "MESSAGE",
          link: `/messages?to=${senderId}`,
        },
      });

      return created;
    });

    return NextResponse.json(
      {
        message: {
          ...message,
          createdAt: message.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/messages error:", error);
    return NextResponse.json(
      { error: "Failed to send message." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = markReadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "peerId is required" },
        { status: 400 }
      );
    }

    const result = await prisma.message.updateMany({
      where: {
        senderId: parsed.data.peerId,
        receiverId: session.id,
        isRead: false,
      },
      data: { isRead: true },
    });

    return NextResponse.json({ updated: result.count });
  } catch (error) {
    console.error("PATCH /api/messages error:", error);
    return NextResponse.json(
      { error: "Failed to update read status" },
      { status: 500 }
    );
  }
}
