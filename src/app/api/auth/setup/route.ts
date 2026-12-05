import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/audit";
import {
  createAdminSession,
  hashPassword,
  setSessionCookie,
  verifySameOrigin,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, hashIp } from "@/lib/rate-limit";
import { initialAdminSetupSchema } from "@/lib/validation";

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
    const rate = await checkRateLimit(`setup:ip:${ip}`, 10, 15 * 60);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many setup attempts. Please wait and try again." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const expectedToken = process.env.ADMIN_SETUP_TOKEN?.trim() || "";
    if (!expectedToken || expectedToken.length < 16) {
      return NextResponse.json(
        {
          error:
            "Browser setup is disabled. Run `npm run create-admin` on the server to create the first admin.",
        },
        { status: 403 }
      );
    }

    const existingCount = await prisma.adminUser.count();
    if (existingCount > 0) {
      return NextResponse.json(
        { error: "Initial admin is already configured. Public registration is disabled." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = initialAdminSetupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please check your setup details." },
        { status: 400 }
      );
    }

    if (!timingSafeEqualString(parsed.data.setupToken, expectedToken)) {
      await recordAdminAudit({
        actorEmail: parsed.data.email,
        action: "SETUP_FAILED",
        detail: "Invalid initial setup key provided",
        ip,
      });
      return NextResponse.json({ error: "Invalid Setup Key." }, { status: 401 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const passkeyHash = parsed.data.passkey
      ? await hashPassword(parsed.data.passkey)
      : null;

    const createdAdmin = await prisma.$transaction(async (tx) => {
      const countInsideTx = await tx.adminUser.count();
      if (countInsideTx > 0) {
        return null;
      }
      return tx.adminUser.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email,
          passwordHash,
          passkeyHash,
          role: "SUPER_ADMIN",
          isActive: true,
          lastLoginAt: new Date(),
          lastLoginIp: hashIp(ip),
        },
      });
    });

    if (!createdAdmin) {
      return NextResponse.json(
        { error: "Initial admin already exists." },
        { status: 403 }
      );
    }

    const { cookieValue, expiresAt } = await createAdminSession({
      userId: createdAdmin.id,
      email: createdAdmin.email,
      role: createdAdmin.role,
      ipAddress: hashIp(ip),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    await recordAdminAudit({
      userId: createdAdmin.id,
      actorEmail: createdAdmin.email,
      action: "ADMIN_INITIALIZED",
      detail: createdAdmin.passkeyHash
        ? "First admin created with password + passkey"
        : "First admin created with password",
      ip,
    });

    const response = NextResponse.json(
      {
        user: {
          id: createdAdmin.id,
          email: createdAdmin.email,
          name: createdAdmin.name,
          role: createdAdmin.role,
        },
      },
      { status: 201 }
    );
    setSessionCookie(response, cookieValue, expiresAt);
    return response;
  } catch (err) {
    console.error("Admin setup error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Unable to complete initial admin setup." },
      { status: 500 }
    );
  }
}
