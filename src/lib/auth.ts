import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionSecret } from "@/lib/env";

export const SESSION_COOKIE_NAME = "dc_admin_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 12; // 12 hours

export interface AuthenticatedAdmin {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  role: string;
}

export async function hashPassword(plainText: string): Promise<string> {
  return bcrypt.hash(plainText, 12);
}

export async function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function createAdminSession(params: {
  userId: string;
  email: string;
  role: string;
  ipAddress?: string;
  userAgent?: string;
}): Promise<{ cookieValue: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_SECONDS * 1000);

  const session = await prisma.adminSession.create({
    data: {
      tokenHash,
      userId: params.userId,
      expiresAt,
      ipAddress: params.ipAddress?.slice(0, 64) ?? null,
      userAgent: params.userAgent?.slice(0, 256) ?? null,
    },
  });

  const jwt = await new SignJWT({
    sid: session.id,
    tok: rawToken,
    role: params.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(params.userId)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(getSessionSecret());

  return { cookieValue: jwt, expiresAt };
}

export function setSessionCookie(response: NextResponse, cookieValue: string, expiresAt: Date) {
  response.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

async function verifyCookieToken(cookieValue: string | undefined): Promise<AuthenticatedAdmin | null> {
  if (!cookieValue) return null;

  try {
    const { payload } = await jwtVerify(cookieValue, getSessionSecret(), {
      algorithms: ["HS256"],
    });

    const sid = typeof payload.sid === "string" ? payload.sid : null;
    const rawToken = typeof payload.tok === "string" ? payload.tok : null;
    const sub = typeof payload.sub === "string" ? payload.sub : null;

    if (!sid || !rawToken || !sub) return null;

    const tokenHash = hashToken(rawToken);
    const session = await prisma.adminSession.findUnique({
      where: { id: sid },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    if (!session) return null;
    if (session.expiresAt <= new Date()) {
      await prisma.adminSession.delete({ where: { id: sid } }).catch(() => {});
      return null;
    }

    const storedBuf = Buffer.from(session.tokenHash, "hex");
    const givenBuf = Buffer.from(tokenHash, "hex");
    if (storedBuf.length !== givenBuf.length || !crypto.timingSafeEqual(storedBuf, givenBuf)) {
      return null;
    }

    if (!session.user.isActive || session.user.id !== sub) return null;
    if (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN") return null;

    return {
      sessionId: session.id,
      userId: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
    };
  } catch {
    return null;
  }
}

export async function getCurrentAdmin(): Promise<AuthenticatedAdmin | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifyCookieToken(token);
}

export async function getAdminFromRequest(request: NextRequest): Promise<AuthenticatedAdmin | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifyCookieToken(token);
}

export async function revokeSessionById(sessionId: string): Promise<void> {
  await prisma.adminSession.delete({ where: { id: sessionId } }).catch(() => {});
}

export async function revokeOtherSessions(
  userId: string,
  keepSessionId: string
): Promise<number> {
  const result = await prisma.adminSession.deleteMany({
    where: {
      userId,
      NOT: { id: keepSessionId },
    },
  });
  return result.count;
}

/**
 * Verifies same-origin for state-changing requests (defense-in-depth alongside SameSite=Lax cookies).
 */
export function verifySameOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originUrl = new URL(origin);
      return originUrl.host === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refUrl = new URL(referer);
      return refUrl.host === host;
    } catch {
      return false;
    }
  }

  return false;
}

export async function requireAdminApi(
  request: NextRequest,
  options: { checkCsrf?: boolean } = { checkCsrf: true }
): Promise<{ admin: AuthenticatedAdmin } | { response: NextResponse }> {
  if (options.checkCsrf !== false && !verifySameOrigin(request)) {
    return {
      response: NextResponse.json(
        { error: "Cross-origin request blocked" },
        { status: 403 }
      ),
    };
  }

  const admin = await getAdminFromRequest(request);
  if (!admin) {
    return {
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }

  return { admin };
}
