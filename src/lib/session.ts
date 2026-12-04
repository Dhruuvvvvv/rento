import { prisma } from "@/lib/db";
import {
  clearSessionCookie,
  getSessionFromCookies,
  type SessionPayload,
} from "@/lib/auth";
import type { UserRole, VerificationStatus } from "@/lib/types";

/**
 * Verifies the signed session cookie AND validates against the live database
 * that the user still exists, is not suspended, and reflects their current role
 * and verification status. Prevents stale-JWT privilege escalation and
 * post-suspension API access.
 */
export async function getActiveSession(): Promise<SessionPayload | null> {
  const session = await getSessionFromCookies();
  if (!session) return null;

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        verificationStatus: true,
        isSuspended: true,
      },
    });

    if (!user || user.isSuspended) {
      if (user?.isSuspended) {
        await clearSessionCookie().catch(() => {});
      }
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
      verificationStatus: user.verificationStatus as VerificationStatus,
    };
  } catch (error) {
    console.error("getActiveSession DB verification failed:", error);
    return null;
  }
}
