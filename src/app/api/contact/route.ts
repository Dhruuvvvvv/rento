import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(100),
  email: z.string().trim().email("Please enter a valid email address").max(255),
  bookingRef: z.string().trim().max(40).optional().default(""),
  message: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters so we can assist you")
    .max(2000),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`contact:${ip}`, 5, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many support requests. Please wait a minute before trying again." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid support request" },
        { status: 400 }
      );
    }

    const ticketId = `SUP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const session = await getActiveSession();

    if (session) {
      await prisma.report
        .create({
          data: {
            reporterId: session.id,
            reason: `SUPPORT_TICKET:${ticketId}${
              parsed.data.bookingRef ? ` (${parsed.data.bookingRef})` : ""
            }`,
            details: `${parsed.data.name} <${parsed.data.email}>\n\n${parsed.data.message}`,
          },
        })
        .catch(() => {});
    }

    return NextResponse.json(
      {
        ticketId,
        message: "Support request logged successfully.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/contact error:", error);
    return NextResponse.json(
      { error: "Unable to submit support request right now. Please try again." },
      { status: 500 }
    );
  }
}
