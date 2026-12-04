import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  getSessionFromCookies,
  setSessionCookie,
  hashToken,
  checkRateLimit,
  getClientIp,
} from "@/lib/auth";

const verifySchema = z.object({
  token: z.string().min(16, "Verification token is required").max(256),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`verify-email:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "A valid email verification token is required." },
        { status: 400 }
      );
    }

    const session = await getSessionFromCookies();
    const hashedInput = hashToken(parsed.data.token.trim());

    const record = await prisma.passwordResetToken.findUnique({
      where: { token: hashedInput },
      include: { user: true },
    });

    if (
      !record ||
      record.purpose !== "EMAIL_VERIFICATION" ||
      record.usedAt ||
      record.expiresAt < new Date()
    ) {
      return NextResponse.json(
        { error: "Invalid or expired verification token." },
        { status: 400 }
      );
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      const tokenUpdate = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (tokenUpdate.count !== 1) {
        return null;
      }

      const user = await tx.user.update({
        where: { id: record.userId },
        data: {
          emailVerified: true,
        },
      });

      return user;
    });

    if (!updatedUser) {
      return NextResponse.json(
        { error: "This verification token has already been used." },
        { status: 400 }
      );
    }

    if (session && session.id === updatedUser.id) {
      await setSessionCookie({
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role,
        verificationStatus: updatedUser.verificationStatus,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Email address verified successfully.",
    });
  } catch (error) {
    console.error("POST /api/auth/verify-email error:", error);
    return NextResponse.json(
      { error: "Verification failed." },
      { status: 500 }
    );
  }
}
