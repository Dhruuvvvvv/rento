import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  checkRateLimit,
  getClientIp,
  generateSecureToken,
  hashToken,
} from "@/lib/auth";

const forgotSchema = z.object({
  email: z.string().email("Please enter a valid email address").max(255),
});

const UNIFORM_MESSAGE =
  "If an account exists for that email, a password reset link has been sent to your registered inbox.";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`forgot:${ip}`, 5, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many password reset requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || user.isSuspended) {
      return NextResponse.json({ message: UNIFORM_MESSAGE });
    }

    const rawToken = generateSecureToken(32);
    const hashedToken = hashToken(rawToken);

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: hashedToken,
        purpose: "PASSWORD_RESET",
        expiresAt: new Date(Date.now() + 1000 * 60 * 30), // 30 minutes
      },
    });

    // Notify user that a reset was requested WITHOUT leaking the reset token
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Password Reset Requested",
        message:
          "A password reset was requested for your account. If this was not you, please secure your account immediately.",
        type: "SECURITY",
        link: "/profile",
      },
    });

    // TODO: Deliver rawToken via configured transactional email provider (Resend/SES/SMTP).
    // Never return the reset token or URL in the HTTP response body.
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[DEV ONLY] Password reset requested for ${email}. Token: ${rawToken}`
      );
    }

    return NextResponse.json({ message: UNIFORM_MESSAGE });
  } catch (error) {
    console.error("POST /api/auth/forgot-password error:", error);
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
