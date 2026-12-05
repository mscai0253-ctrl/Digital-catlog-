import { NextRequest, NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/audit";
import {
  clearSessionCookie,
  hashPassword,
  requireAdminApi,
  revokeOtherSessions,
  revokeSessionById,
  verifyPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import {
  changePasswordSchema,
  deleteAccountSchema,
  removePasskeySchema,
  setPasskeySchema,
} from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, { checkCsrf: false });
  if ("response" in auth) return auth.response;

  const [user, sessions, auditLogs] = await Promise.all([
    prisma.adminUser.findUnique({
      where: { id: auth.admin.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        passkeyHash: true,
        lastLoginAt: true,
        createdAt: true,
      },
    }),
    prisma.adminSession.findMany({
      where: {
        userId: auth.admin.userId,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userAgent: true,
        createdAt: true,
        expiresAt: true,
      },
    }),
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        actorEmail: true,
        action: true,
        detail: true,
        createdAt: true,
      },
    }),
  ]);

  if (!user) {
    return NextResponse.json({ error: "Admin account not found" }, { status: 404 });
  }

  return NextResponse.json({
    account: {
      loginId: user.email,
      name: user.name,
      role: user.role,
      hasPasskey: Boolean(user.passkeyHash),
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
    },
    sessions: sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent || "Unknown browser",
      createdAt: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      isCurrent: s.id === auth.admin.sessionId,
    })),
    auditLogs: auditLogs.map((log) => ({
      id: log.id,
      actorEmail: log.actorEmail,
      action: log.action,
      detail: log.detail,
      createdAt: log.createdAt.toISOString(),
    })),
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const ip = getClientIp(request);
  const body = await request.json().catch(() => null);
  const action = typeof body?.action === "string" ? body.action : "";

  const user = await prisma.adminUser.findUnique({
    where: { id: auth.admin.userId },
  });
  if (!user) {
    return NextResponse.json({ error: "Admin account not found" }, { status: 404 });
  }

  if (action === "change_password") {
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password input" },
        { status: 400 }
      );
    }

    const ok = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 403 });
    }

    const nextHash = await hashPassword(parsed.data.newPassword);
    await prisma.adminUser.update({
      where: { id: user.id },
      data: { passwordHash: nextHash },
    });

    const revoked = await revokeOtherSessions(user.id, auth.admin.sessionId);
    await recordAdminAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "PASSWORD_CHANGED",
      detail: `Password updated; ${revoked} other session(s) signed out.`,
      ip,
    });

    return NextResponse.json({ success: true, message: "Password updated successfully." });
  }

  if (action === "set_passkey") {
    const parsed = setPasskeySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid passkey input" },
        { status: 400 }
      );
    }

    const ok = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 403 });
    }

    const passkeyHash = await hashPassword(parsed.data.passkey);
    await prisma.adminUser.update({
      where: { id: user.id },
      data: { passkeyHash },
    });

    await recordAdminAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "PASSKEY_UPDATED",
      detail: user.passkeyHash ? "Admin security passkey changed" : "Admin security passkey enabled",
      ip,
    });

    return NextResponse.json({
      success: true,
      hasPasskey: true,
      message: "Admin passkey saved. Only authenticated admins can change it here.",
    });
  }

  if (action === "remove_passkey") {
    const parsed = removePasskeySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Current password is required" },
        { status: 400 }
      );
    }

    const ok = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 403 });
    }

    await prisma.adminUser.update({
      where: { id: user.id },
      data: { passkeyHash: null },
    });

    await recordAdminAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "PASSKEY_REMOVED",
      detail: "Admin security passkey disabled",
      ip,
    });

    return NextResponse.json({
      success: true,
      hasPasskey: false,
      message: "Admin passkey removed.",
    });
  }

  if (action === "revoke_other_sessions") {
    const count = await revokeOtherSessions(user.id, auth.admin.sessionId);
    await recordAdminAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "SESSION_REVOKED",
      detail: `Signed out ${count} other session(s)`,
      ip,
    });
    return NextResponse.json({ success: true, message: `Signed out ${count} other session(s).` });
  }

  if (action === "revoke_session" && typeof body?.sessionId === "string") {
    if (body.sessionId === auth.admin.sessionId) {
      return NextResponse.json({ error: "Use Sign Out to end your current session." }, { status: 400 });
    }
    const target = await prisma.adminSession.findFirst({
      where: { id: body.sessionId, userId: user.id },
    });
    if (!target) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    await revokeSessionById(target.id);
    await recordAdminAudit({
      userId: user.id,
      actorEmail: user.email,
      action: "SESSION_REVOKED",
      detail: "Revoked an active admin session",
      ip,
    });
    return NextResponse.json({ success: true, message: "Session revoked." });
  }

  if (action === "delete_account") {
    const parsed = deleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid account deletion request." },
        { status: 400 }
      );
    }

    if (parsed.data.confirmText !== "DELETE") {
      return NextResponse.json(
        { error: 'Please type "DELETE" to confirm removing this admin account.' },
        { status: 400 }
      );
    }

    const pwOk = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!pwOk) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 403 });
    }

    if (user.passkeyHash) {
      const pkOk = parsed.data.currentPasskey
        ? await verifyPassword(parsed.data.currentPasskey, user.passkeyHash)
        : false;
      if (!pkOk) {
        return NextResponse.json({ error: "Current admin passkey is incorrect." }, { status: 403 });
      }
    }

    await prisma.adminUser.delete({ where: { id: user.id } });
    await recordAdminAudit({
      actorEmail: user.email,
      action: "ACCOUNT_DELETED",
      detail: "Admin deleted account to re-initialize a new login.",
      ip,
    });

    const response = NextResponse.json({
      success: true,
      redirectTo: "/admin/login",
      message: "Admin account deleted. You can now create a new admin login.",
    });
    clearSessionCookie(response);
    return response;
  }

  return NextResponse.json({ error: "Unsupported security action." }, { status: 400 });
}
