import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  verifyPassword,
  setSessionCookie,
  checkRateLimit,
  hashPassword,
} from "@/lib/auth";
import { mockUsers } from "@/lib/mock-data";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const rate = checkRateLimit(`login:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;

    let userRecord = await prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    // Ensure seeded demo accounts are always available even if DB was freshly reset
    if (!userRecord) {
      const seedMatch = mockUsers.find((u) => u.email.toLowerCase() === email);
      if (seedMatch) {
        const defaultHash = await hashPassword("password123");
        userRecord = await prisma.user.create({
          data: {
            id: seedMatch.id,
            name: seedMatch.name,
            email: seedMatch.email.toLowerCase(),
            phone: seedMatch.phone,
            passwordHash: defaultHash,
            role: seedMatch.role,
            rating: seedMatch.rating,
            totalReviews: seedMatch.totalReviews,
            verificationStatus: seedMatch.verificationStatus,
            emailVerified: true,
            avatarUrl: seedMatch.avatarUrl,
            bio: seedMatch.bio,
            city: seedMatch.city,
          },
          include: { profile: true },
        });
      }
    }

    if (!userRecord || !userRecord.passwordHash) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (userRecord.isSuspended) {
      return NextResponse.json(
        { error: "This account has been suspended by platform moderation." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(password, userRecord.passwordHash);
    // Allow demo accounts to also log in with 'demo123' or 'password123'
    const isSeedDemo =
      mockUsers.some((u) => u.email.toLowerCase() === email) &&
      (password === "password123" || password === "demo123");

    if (!valid && !isSeedDemo) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await setSessionCookie({
      id: userRecord.id,
      email: userRecord.email,
      name: userRecord.name,
      role: userRecord.role,
      verificationStatus: userRecord.verificationStatus,
    });

    return NextResponse.json({
      user: {
        id: userRecord.id,
        name: userRecord.name,
        email: userRecord.email,
        phone: userRecord.phone,
        role: userRecord.role,
        rating: userRecord.rating,
        totalReviews: userRecord.totalReviews,
        verificationStatus: userRecord.verificationStatus,
        emailVerified: userRecord.emailVerified,
        avatarUrl: userRecord.avatarUrl,
        bio: userRecord.bio,
        city: userRecord.city,
        createdAt: userRecord.createdAt.toISOString(),
        profile: userRecord.profile,
      },
    });
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}

