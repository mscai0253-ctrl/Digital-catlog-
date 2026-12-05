import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { ensureBusinessProfileRow } from "@/lib/catalog-data";
import { prisma } from "@/lib/prisma";
import { deleteStoredFileIfUnused, saveUploadedFile } from "@/lib/storage";
import { businessProfileSchema, parseSocialLinks } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, { checkCsrf: false });
  if ("response" in auth) return auth.response;

  const profile = await ensureBusinessProfileRow();
  return NextResponse.json({
    profile: {
      id: profile.id,
      businessName: profile.businessName,
      tagline: profile.tagline,
      description: profile.description,
      logoFileId: profile.logoFileId,
      logoUrl: profile.logoFileId ? `/api/admin/files/${profile.logoFileId}` : null,
      businessCardFileId: profile.businessCardFileId,
      businessCardUrl: profile.businessCardFileId
        ? `/api/admin/files/${profile.businessCardFileId}`
        : null,
      businessCardMimeType: profile.businessCardFile?.mimeType ?? null,
      businessCardName: profile.businessCardFile?.originalName ?? null,
      email: profile.email,
      phone: profile.phone,
      whatsapp: profile.whatsapp,
      address: profile.address,
      city: profile.city,
      state: profile.state,
      country: profile.country,
      website: profile.website,
      businessHours: profile.businessHours,
      socialLinks: parseSocialLinks(profile.socialLinksJson),
      activeCardDesign: profile.activeCardDesign,
      updatedAt: profile.updatedAt.toISOString(),
    },
  });
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = businessProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid business profile data",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  await ensureBusinessProfileRow();
  const data = parsed.data;

  const updated = await prisma.businessProfile.update({
    where: { id: "singleton" },
    data: {
      businessName: data.businessName,
      tagline: data.tagline,
      description: data.description,
      email: data.email,
      phone: data.phone,
      whatsapp: data.whatsapp,
      address: data.address,
      city: data.city,
      state: data.state,
      country: data.country,
      website: data.website,
      businessHours: data.businessHours,
      socialLinksJson: JSON.stringify(data.socialLinks ?? {}),
    },
  });

  return NextResponse.json({
    success: true,
    updatedAt: updated.updatedAt.toISOString(),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  try {
    const formData = await request.formData();
    const kind = String(formData.get("kind") || "");
    const action = String(formData.get("action") || "upload");

    if (kind !== "logo" && kind !== "businessCard") {
      return NextResponse.json({ error: "Invalid asset type" }, { status: 400 });
    }

    const current = await ensureBusinessProfileRow();

    if (action === "remove") {
      const oldFileId = kind === "logo" ? current.logoFileId : current.businessCardFileId;
      await prisma.businessProfile.update({
        where: { id: "singleton" },
        data: kind === "logo" ? { logoFileId: null } : { businessCardFileId: null },
      });
      if (oldFileId) {
        await deleteStoredFileIfUnused(oldFileId);
      }
      return NextResponse.json({ success: true });
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please select a file to upload." }, { status: 400 });
    }

    const saved = await saveUploadedFile({
      file,
      purpose: kind === "logo" ? "BUSINESS_LOGO" : "BUSINESS_CARD",
      uploadedById: auth.admin.userId,
    });

    const oldFileId = kind === "logo" ? current.logoFileId : current.businessCardFileId;

    await prisma.businessProfile.update({
      where: { id: "singleton" },
      data: kind === "logo" ? { logoFileId: saved.id } : { businessCardFileId: saved.id },
    });

    if (oldFileId) {
      await deleteStoredFileIfUnused(oldFileId);
    }

    return NextResponse.json({
      success: true,
      fileId: saved.id,
      url: `/api/admin/files/${saved.id}`,
      mimeType: saved.mimeType,
      originalName: saved.originalName,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}
