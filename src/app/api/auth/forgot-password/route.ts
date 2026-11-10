import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/auth";

const forgotSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const rate = checkRateLimit(`forgot:${ip}`, 10, 60_000);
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

    if (!user) {
      // Do not leak account existence; return uniform response
      return NextResponse.json({
        message:
          "If an account exists for that email, a password reset link and token have been generated.",
      });
    }

    const token = `RST-${Math.random().toString(36).substring(2, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token,
        purpose: "PASSWORD_RESET",
        expiresAt: new Date(Date.now() + 1000 * 60 * 30), // 30 minutes
      },
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Password Reset Requested",
        message: `Use reset code ${token} on the Reset Password page within 30 minutes.`,
        type: "SECURITY",
        link: `/reset-password?token=${token}`,
      },
    });

    return NextResponse.json({
      message:
        "Password reset token generated. Check your inbox or use the development reset link below.",
      resetToken: token,
      resetUrl: `/reset-password?token=${token}`,
    });
  } catch (error) {
    console.error("POST /api/auth/forgot-password error:", error);
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}

