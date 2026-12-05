import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAdminAudit } from "@/lib/audit";
import {
  createAdminSession,
  setSessionCookie,
  verifyPassword,
  verifySameOrigin,
} from "@/lib/auth";
import { checkRateLimit, getClientIp, hashIp } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export async function POST(request: NextRequest) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ error: "Cross-origin request blocked" }, { status: 403 });
    }

    const ip = getClientIp(request);
    const ipRate = await checkRateLimit(`login:ip:${ip}`, 10, 15 * 60);
    if (!ipRate.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(ipRate.retryAfterSeconds) },
        }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid Login ID and password." },
        { status: 400 }
      );
    }

    const { email, password, passkey } = parsed.data;
    const accountRate = await checkRateLimit(`login:email:${email}`, 10, 15 * 60);
    if (!accountRate.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts for this account. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(accountRate.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.adminUser.findUnique({
      where: { email },
    });

    if (user && user.lockedUntil && user.lockedUntil > new Date()) {
      const retrySeconds = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000)
      );
      await recordAdminAudit({
        userId: user.id,
        actorEmail: user.email,
        action: "LOGIN_LOCKED",
        detail: "Attempted sign-in while account temporarily locked.",
        ip,
      });
      return NextResponse.json(
        { error: "Account temporarily locked due to repeated failed attempts. Try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(retrySeconds) },
        }
      );
    }

    // Constant-time-like dummy hash comparison when user doesn't exist
    const dummyHash = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO7e9J8u5xQxT7X8yP3S1dB5bL4h2zK2u";
    const passwordValid = user
      ? await verifyPassword(password, user.passwordHash)
      : await verifyPassword(password, dummyHash).then(() => false);

    let passkeyValid = true;
    if (user?.passkeyHash) {
      passkeyValid = passkey ? await verifyPassword(passkey, user.passkeyHash) : false;
    }

    if (
      !user ||
      !user.isActive ||
      !passwordValid ||
      !passkeyValid ||
      (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")
    ) {
      if (user) {
        const nextFailed = user.failedLoginCount + 1;
        const shouldLock = nextFailed >= MAX_FAILED_ATTEMPTS;
        await prisma.adminUser.update({
          where: { id: user.id },
          data: {
            failedLoginCount: shouldLock ? 0 : nextFailed,
            lockedUntil: shouldLock
              ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
              : null,
          },
        });
        await recordAdminAudit({
          userId: user.id,
          actorEmail: user.email,
          action: shouldLock ? "LOGIN_LOCKED" : "LOGIN_FAILED",
          detail: shouldLock
            ? `Locked for ${LOCKOUT_MINUTES}m after ${MAX_FAILED_ATTEMPTS} failed attempts`
            : !passwordValid
              ? "Invalid password"
              : "Invalid or missing admin passkey",
          ip,
        });
      } else {
        await recordAdminAudit({
          actorEmail: email,
          action: "LOGIN_FAILED",
          detail: "Unknown Login ID",
          ip,
        });
      }

      return NextResponse.json(
        { error: "Invalid Login ID, password, or passkey." },
        { status: 401 }
      );
    }

    const { cookieValue, expiresAt } = await createAdminSession({
      userId: user.id,
      email: user.email,
      role: user.role,
      ipAddress: hashIp(ip),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    await prisma.adminUser.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastLoginIp: hashIp(ip),
      },
    });

    await recordAdminAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "LOGIN_SUCCESS",
      detail: user.passkeyHash ? "Authenticated with password + passkey" : "Authenticated with password",
      ip,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
    setSessionCookie(response, cookieValue, expiresAt);
    return response;
  } catch (err) {
    console.error("Login error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Unable to process sign-in right now." },
      { status: 500 }
    );
  }
}
