import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteStoredFileIfUnused, saveUploadedFile } from "@/lib/storage";
import { reorderImagesSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: { images: true },
  });
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  try {
    const formData = await request.formData();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    const singleFile = formData.get("file");
    if (files.length === 0 && singleFile instanceof File) {
      files.push(singleFile);
    }

    if (files.length === 0) {
      return NextResponse.json({ error: "Please select at least one image." }, { status: 400 });
    }

    if (product.images.length + files.length > 20) {
      return NextResponse.json(
        { error: "A product can have at most 20 images." },
        { status: 400 }
      );
    }

    const altTextInput = String(formData.get("altText") || "").trim().slice(0, 160);
    let nextOrder =
      product.images.reduce((max, img) => Math.max(max, img.sortOrder), -1) + 1;
    let hasPrimary = product.images.some((img) => img.isPrimary);

    const createdImages = [];
    for (const file of files) {
      const saved = await saveUploadedFile({
        file,
        purpose: "PRODUCT_IMAGE",
        uploadedById: auth.admin.userId,
      });

      const created = await prisma.productImage.create({
        data: {
          productId: product.id,
          fileId: saved.id,
          altText: altTextInput || product.name,
          sortOrder: nextOrder++,
          isPrimary: !hasPrimary,
        },
      });
      hasPrimary = true;

      createdImages.push({
        id: created.id,
        fileId: created.fileId,
        url: `/api/admin/files/${created.fileId}`,
        altText: created.altText,
        sortOrder: created.sortOrder,
        isPrimary: created.isPrimary,
      });
    }

    return NextResponse.json({ images: createdImages }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Image upload failed" },
      { status: 400 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = reorderImagesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid image order payload" }, { status: 400 });
  }

  const existing = await prisma.productImage.findMany({
    where: { productId: id },
  });
  const existingIds = new Set(existing.map((i) => i.id));

  for (const imageId of parsed.data.imageIds) {
    if (!existingIds.has(imageId)) {
      return NextResponse.json({ error: "Image does not belong to product" }, { status: 400 });
    }
  }

  const primaryId =
    parsed.data.primaryImageId && existingIds.has(parsed.data.primaryImageId)
      ? parsed.data.primaryImageId
      : parsed.data.imageIds[0];

  await prisma.$transaction(
    parsed.data.imageIds.map((imageId, index) =>
      prisma.productImage.update({
        where: { id: imageId },
        data: {
          sortOrder: index,
          isPrimary: imageId === primaryId,
        },
      })
    )
  );

  return NextResponse.json({ success: true });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const imageId = searchParams.get("imageId");
  if (!imageId) {
    return NextResponse.json({ error: "imageId query parameter is required" }, { status: 400 });
  }

  const target = await prisma.productImage.findFirst({
    where: { id: imageId, productId: id },
  });
  if (!target) {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }

  await prisma.productImage.delete({ where: { id: target.id } });
  await deleteStoredFileIfUnused(target.fileId);

  if (target.isPrimary) {
    const nextImg = await prisma.productImage.findFirst({
      where: { productId: id },
      orderBy: { sortOrder: "asc" },
    });
    if (nextImg) {
      await prisma.productImage.update({
        where: { id: nextImg.id },
        data: { isPrimary: true },
      });
    }
  }

  return NextResponse.json({ success: true });
}
