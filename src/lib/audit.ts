import { prisma } from "@/lib/prisma";
import { hashIp } from "@/lib/rate-limit";

export async function recordAdminAudit(params: {
  userId?: string | null;
  actorEmail?: string;
  action: string;
  detail?: string;
  ip?: string;
}) {
  try {
    await prisma.adminAuditLog.create({
      data: {
        userId: params.userId ?? null,
        actorEmail: params.actorEmail?.slice(0, 254) ?? "",
        action: params.action.slice(0, 64),
        detail: params.detail?.slice(0, 400) ?? "",
        ipHash: params.ip ? hashIp(params.ip) : "",
      },
    });
  } catch {
    // Never break primary flow if audit logging fails
  }
}
