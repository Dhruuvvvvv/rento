import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const envPresent = {
    DATABASE_URL: Boolean(process.env.DATABASE_URL),
    POSTGRES_URL: Boolean(process.env.POSTGRES_URL),
    DATABASE_URL_POOLED: Boolean(process.env.DATABASE_URL_POOLED),
    PRISMA_DATABASE_URL: Boolean(process.env.PRISMA_DATABASE_URL),
    JWT_SECRET: Boolean(process.env.JWT_SECRET),
    GOOGLE_CLIENT_ID: Boolean(process.env.GOOGLE_CLIENT_ID),
    GOOGLE_CLIENT_SECRET: Boolean(process.env.GOOGLE_CLIENT_SECRET),
    CLOUDINARY_CLOUD_NAME: Boolean(process.env.CLOUDINARY_CLOUD_NAME),
  };

  try {
    const [users, listings] = await Promise.all([
      prisma.user.count(),
      prisma.listing.count(),
    ]);
    return NextResponse.json({
      ok: true,
      db: "connected",
      counts: { users, listings },
      envPresent,
    });
  } catch (err) {
    const e = err as { code?: string; name?: string; message?: string };
    // Strip any credentials/URLs from error message
    const safeMsg = (e?.message || "Unknown DB error")
      .replace(/postgres(ql)?:\/\/[^\s"']+/gi, "[REDACTED_URL]")
      .slice(0, 200);
    return NextResponse.json(
      {
        ok: false,
        db: "error",
        errorName: e?.name || "Error",
        errorCode: e?.code || null,
        errorMessage: safeMsg,
        envPresent,
      },
      { status: 500 }
    );
  }
}
