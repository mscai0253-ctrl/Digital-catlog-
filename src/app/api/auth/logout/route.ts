import { NextRequest, NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/audit";
import {
  clearSessionCookie,
  getAdminFromRequest,
  revokeSessionById,
  verifySameOrigin,
} from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked" }, { status: 403 });
  }

  const admin = await getAdminFromRequest(request);
  if (admin) {
    await revokeSessionById(admin.sessionId);
    await recordAdminAudit({
      userId: admin.userId,
      actorEmail: admin.email,
      action: "LOGOUT",
      detail: "Signed out cleanly",
      ip: getClientIp(request),
    });
  }

  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  return response;
}
