import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";

const itemRequestSchema = z.object({
  title: z.string().min(3, "Item title is required").max(160),
  category: z.string().min(1, "Category is required").max(80),
  location: z.string().min(2, "Location is required").max(120),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to request unlisted gear." },
        { status: 401 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`item-req:${session.id}:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = itemRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid item request" },
        { status: 400 }
      );
    }

    const startDate = parsed.data.startDate ? new Date(parsed.data.startDate) : null;
    const endDate = parsed.data.endDate ? new Date(parsed.data.endDate) : null;
    if (
      (startDate && isNaN(startDate.getTime())) ||
      (endDate && isNaN(endDate.getTime())) ||
      (startDate && endDate && endDate < startDate)
    ) {
      return NextResponse.json(
        { error: "Please provide valid rental dates." },
        { status: 400 }
      );
    }

    const created = await prisma.itemRequest.create({
      data: {
        userId: session.id,
        title: parsed.data.title.trim(),
        category: parsed.data.category.trim(),
        location: parsed.data.location.trim(),
        startDate,
        endDate,
      },
    });

    return NextResponse.json(
      {
        itemRequest: {
          ...created,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/item-requests error:", error);
    return NextResponse.json(
      { error: "Failed to submit item request." },
      { status: 500 }
    );
  }
}
