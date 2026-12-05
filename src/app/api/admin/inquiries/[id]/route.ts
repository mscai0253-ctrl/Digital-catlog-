import { NextRequest, NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import { inquiryUpdateSchema } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: false });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const item = await prisma.inquiry.findUnique({
    where: { id },
    include: {
      product: { select: { id: true, name: true, slug: true } },
      notes: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { name: true } } },
      },
    },
  });

  if (!item) {
    return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
  }

  return NextResponse.json({
    inquiry: {
      id: item.id,
      productId: item.productId,
      productSlug: item.product?.slug ?? null,
      productName: item.product?.name ?? item.productNameSnapshot,
      visitorName: item.visitorName,
      mobileNumber: item.mobileNumber,
      place: item.place,
      message: item.message,
      status: item.status,
      source: item.source,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
      notes: item.notes.map((n) => ({
        id: n.id,
        note: n.note,
        authorName: n.author?.name ?? "Admin",
        createdAt: n.createdAt.toISOString(),
      })),
    },
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = inquiryUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid inquiry status" }, { status: 400 });
  }

  const existing = await prisma.inquiry.findUnique({
    where: { id },
    select: { id: true, productNameSnapshot: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
  }

  if (parsed.data.status === "SOLVED" || parsed.data.status === "RESOLVED") {
    await prisma.inquiry.delete({ where: { id } });
    await recordAdminAudit({
      userId: auth.admin.userId,
      actorEmail: auth.admin.email,
      action: "INQUIRY_SOLVED_DELETED",
      detail: `Solved and deleted inquiry for ${existing.productNameSnapshot}`,
      ip: getClientIp(request),
    });

    return NextResponse.json({
      id,
      status: "SOLVED",
      deleted: true,
    });
  }

  const dbStatus = parsed.data.status === "PENDING" ? "IN_PROGRESS" : parsed.data.status;

  const updated = await prisma.inquiry.update({
    where: { id },
    data: { status: dbStatus },
  });

  return NextResponse.json({
    id: updated.id,
    status: updated.status,
    deleted: false,
    updatedAt: updated.updatedAt.toISOString(),
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.inquiry.findUnique({
    where: { id },
    select: { id: true, productNameSnapshot: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
  }

  await prisma.inquiry.delete({ where: { id } });
  await recordAdminAudit({
    userId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "INQUIRY_SOLVED_DELETED",
    detail: `Deleted inquiry for ${existing.productNameSnapshot}`,
    ip: getClientIp(request),
  });

  return NextResponse.json({ id, deleted: true });
}
