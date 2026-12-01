import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  hashPassword,
  setSessionCookie,
  checkRateLimit,
  getClientIp,
  generateSecureToken,
  hashToken,
} from "@/lib/auth";

const registerSchema = z.object({
  name: z.string().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().email("Please enter a valid email address").max(255),
  phone: z.string().min(10, "Phone number must be at least 10 digits").max(20),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters"),
  role: z.enum(["RENTER", "OWNER"]).default("RENTER"),
  city: z.string().max(100).optional().default("Chandigarh"),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Validation failed",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Unable to create account with this email. Please sign in or reset your password." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const rawVerificationToken = generateSecureToken(32);
    const hashedVerificationToken = hashToken(rawVerificationToken);

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: parsed.data.name.trim(),
          email,
          phone: parsed.data.phone.trim(),
          passwordHash,
          role: parsed.data.role,
          city: parsed.data.city || "Chandigarh",
          verificationStatus: "UNVERIFIED",
          emailVerified: false,
        },
      });

      await tx.profile.create({
        data: {
          userId: user.id,
          state: "Punjab / Tricity",
          preferredCities: [parsed.data.city || "Chandigarh"],
        },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          token: hashedVerificationToken,
          purpose: "EMAIL_VERIFICATION",
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Welcome to Rento 2.0",
          message: `Your ${parsed.data.role === "OWNER" ? "Owner Studio" : "Renter"} account is ready. Complete your email & KYC verification in Profile to unlock instant booking approvals.`,
          type: "SYSTEM",
          link: "/profile",
        },
      });

      return user;
    });

    await setSessionCookie({
      id: createdUser.id,
      email: createdUser.email,
      name: createdUser.name,
      role: createdUser.role,
      verificationStatus: createdUser.verificationStatus,
    });

    return NextResponse.json(
      {
        user: {
          id: createdUser.id,
          name: createdUser.name,
          email: createdUser.email,
          phone: createdUser.phone,
          role: createdUser.role,
          rating: createdUser.rating,
          totalReviews: createdUser.totalReviews,
          verificationStatus: createdUser.verificationStatus,
          emailVerified: createdUser.emailVerified,
          city: createdUser.city,
          createdAt: createdUser.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { error: "Failed to create account. Please try again." },
      { status: 500 }
    );
  }
}
