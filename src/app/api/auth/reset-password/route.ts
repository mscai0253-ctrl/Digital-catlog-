import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/audit";
import { hashPassword, verifySameOrigin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validation";

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: NextRequest) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ error: "Cross-origin request blocked" }, { status: 403 });
    }

    const ip = getClientIp(request);
    const rate = await checkRateLimit(`reset-pw:ip:${ip}`, 6, 15 * 60);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many password reset attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const expectedToken = process.env.ADMIN_SETUP_TOKEN?.trim() || "";
    if (!expectedToken || expectedToken.length < 16) {
      return NextResponse.json(
        {
          error:
            "Browser password reset is disabled because ADMIN_SETUP_TOKEN is not configured. Use `npm run create-admin` on the server.",
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password reset details." },
        { status: 400 }
      );
    }

    if (!timingSafeEqualString(parsed.data.setupToken, expectedToken)) {
      await recordAdminAudit({
        actorEmail: parsed.data.email,
        action: "PASSWORD_RESET_FAILED",
        detail: "Invalid recovery key during password reset",
        ip,
      });
      return NextResponse.json(
        { error: "Invalid Recovery Key or Login ID." },
        { status: 401 }
      );
    }

    const user = await prisma.adminUser.findUnique({
      where: { email: parsed.data.email },
    });

    if (!user || !user.isActive) {
      await recordAdminAudit({
        actorEmail: parsed.data.email,
        action: "PASSWORD_RESET_FAILED",
        detail: "Unknown or inactive Login ID during password reset",
        ip,
      });
      return NextResponse.json(
        { error: "Invalid Recovery Key or Login ID." },
        { status: 401 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    const passkeyHash = parsed.data.newPasskey
      ? await hashPassword(parsed.data.newPasskey)
      : undefined;

    await prisma.$transaction([
      prisma.adminUser.update({
        where: { id: user.id },
        data: {
          passwordHash,
          ...(passkeyHash !== undefined ? { passkeyHash } : {}),
          failedLoginCount: 0,
          lockedUntil: null,
        },
      }),
      prisma.adminSession.deleteMany({
        where: { userId: user.id },
      }),
    ]);

    await recordAdminAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "PASSWORD_RESET",
      detail: "Password reset via recovery key; all active sessions signed out.",
      ip,
    });

    return NextResponse.json({
      success: true,
      message: "Password has been reset. You can now sign in with your new password.",
    });
  } catch (err) {
    console.error("Password reset error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Unable to reset password right now." },
      { status: 500 }
    );
  }
}
