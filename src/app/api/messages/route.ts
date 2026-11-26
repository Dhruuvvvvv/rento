import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";

const sendMessageSchema = z.object({
  receiverId: z.string().min(1),
  listingId: z.string().optional(),
  bookingId: z.string().optional(),
  content: z.string().min(1, "Message cannot be empty").max(2000),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId") || session?.id || "user-3";
    const peerId = searchParams.get("peerId");

    const messages = await prisma.message.findMany({
      where: peerId
        ? {
            OR: [
              { senderId: userId, receiverId: peerId },
              { senderId: peerId, receiverId: userId },
            ],
          }
        : {
            OR: [{ senderId: userId }, { receiverId: userId }],
          },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            role: true,
            verificationStatus: true,
          },
        },
        receiver: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            role: true,
            verificationStatus: true,
          },
        },
        listing: {
          select: {
            id: true,
            title: true,
            images: true,
            pricePerDay: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      messages: messages.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/messages error:", error);
    return NextResponse.json({ messages: [] });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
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

    const senderId = session?.id || body.senderId || "user-3";
    const { receiverId, listingId, bookingId, content } = parsed.data;

    const message = await prisma.message.create({
      data: {
        senderId,
        receiverId,
        listingId: listingId || null,
        bookingId: bookingId || null,
        content: content.trim(),
      },
      include: {
        sender: {
          select: { id: true, name: true, avatarUrl: true },
        },
        receiver: {
          select: { id: true, name: true, avatarUrl: true },
        },
        listing: {
          select: { id: true, title: true, images: true },
        },
      },
    });

    await prisma.notification.create({
      data: {
        userId: receiverId,
        title: `New Message from ${message.sender.name}`,
        message: content.trim().slice(0, 120),
        type: "MESSAGE",
        link: "/messages",
      },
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
      { error: "Failed to send message" },
      { status: 500 }
    );
  }
}

