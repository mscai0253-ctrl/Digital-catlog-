import { NextRequest, NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import { saveUploadedFile } from "@/lib/storage";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, { checkCsrf: false });
  if ("response" in auth) return auth.response;

  const lists = await prisma.priceList.findMany({
    orderBy: [{ isCurrent: "desc" }, { uploadedAt: "desc" }],
    take: 15,
    include: {
      file: { select: { id: true, originalName: true, sizeBytes: true } },
      uploadedBy: { select: { name: true, email: true } },
    },
  });

  const current = lists.find((l) => l.isCurrent) ?? null;

  return NextResponse.json({
    current: current
      ? {
          id: current.id,
          title: current.title,
          versionLabel: current.versionLabel,
          originalName: current.file.originalName,
          sizeBytes: current.file.sizeBytes,
          uploadedAt: current.uploadedAt.toISOString(),
          uploadedBy: current.uploadedBy?.name ?? "System",
          previewUrl: `/api/admin/files/${current.file.id}`,
          publicDownloadUrl: "/api/price-list/download",
        }
      : null,
    history: lists.map((l) => ({
      id: l.id,
      title: l.title,
      versionLabel: l.versionLabel,
      originalName: l.file.originalName,
      sizeBytes: l.file.sizeBytes,
      isCurrent: l.isCurrent,
      uploadedAt: l.uploadedAt.toISOString(),
      uploadedBy: l.uploadedBy?.name ?? "System",
    })),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const title = String(formData.get("title") || "").trim().slice(0, 140);
    const versionLabel = String(formData.get("versionLabel") || "").trim().slice(0, 60);

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please choose a PDF file." }, { status: 400 });
    }

    const saved = await saveUploadedFile({
      file,
      purpose: "PRICE_LIST_PDF",
      uploadedById: auth.admin.userId,
    });

    const created = await prisma.$transaction(async (tx) => {
      await tx.priceList.updateMany({
        where: { isCurrent: true },
        data: { isCurrent: false },
      });

      return tx.priceList.create({
        data: {
          title: title || saved.originalName.replace(/\.pdf$/i, ""),
          versionLabel,
          fileId: saved.id,
          isCurrent: true,
          uploadedById: auth.admin.userId,
        },
        include: {
          file: { select: { id: true, originalName: true, sizeBytes: true } },
        },
      });
    });

    await recordAdminAudit({
      userId: auth.admin.userId,
      actorEmail: auth.admin.email,
      action: "PRICE_LIST_UPDATED",
      detail: `Published ${created.file.originalName}`,
      ip: getClientIp(request),
    });

    return NextResponse.json(
      {
        priceList: {
          id: created.id,
          title: created.title,
          versionLabel: created.versionLabel,
          originalName: created.file.originalName,
          sizeBytes: created.file.sizeBytes,
          uploadedAt: created.uploadedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload price list PDF." },
      { status: 400 }
    );
  }
}
