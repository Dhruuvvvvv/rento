import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { signSessionToken } from "@/lib/auth";

export async function GET() {
  const envPresent = {
    DATABASE_URL: Boolean(process.env.DATABASE_URL),
    POSTGRES_URL: Boolean(process.env.POSTGRES_URL),
    DATABASE_URL_POOLED: Boolean(process.env.DATABASE_URL_POOLED),
    PRISMA_DATABASE_URL: Boolean(process.env.PRISMA_DATABASE_URL),
    JWT_SECRET: Boolean(
      process.env.JWT_SECRET ||
        process.env.JWT_Secret ||
        process.env.NEXTAUTH_SECRET
    ),
    GOOGLE_CLIENT_ID: Boolean(process.env.GOOGLE_CLIENT_ID),
    GOOGLE_CLIENT_SECRET: Boolean(process.env.GOOGLE_CLIENT_SECRET),
    CLOUDINARY_CLOUD_NAME: Boolean(process.env.CLOUDINARY_CLOUD_NAME),
  };

  let step = "db_count";
  try {
    const [users, listings] = await Promise.all([
      prisma.user.count(),
      prisma.listing.count(),
    ]);

    step = "db_find_with_profile";
    const sampleUser = await prisma.user.findFirst({
      include: { profile: true },
    });

    step = "jwt_sign";
    const token = await signSessionToken({
      id: sampleUser?.id || "test",
      email: sampleUser?.email || "test@example.com",
      name: sampleUser?.name || "Test",
      role: (sampleUser?.role as "RENTER" | "OWNER" | "ADMIN") || "RENTER",
      verificationStatus: "VERIFIED",
    });

    return NextResponse.json({
      ok: true,
      db: "connected",
      counts: { users, listings },
      jwtOk: Boolean(token),
      envPresent,
    });
  } catch (err) {
    const e = err as { code?: string; name?: string; message?: string };
    const safeMsg = (e?.message || "Unknown error")
      .replace(/postgres(ql)?:\/\/[^\s"']+/gi, "[REDACTED_URL]")
      .slice(0, 300);
    return NextResponse.json(
      {
        ok: false,
        failedStep: step,
        errorName: e?.name || "Error",
        errorCode: e?.code || null,
        errorMessage: safeMsg,
        envPresent,
      },
      { status: 500 }
    );
  }
}
