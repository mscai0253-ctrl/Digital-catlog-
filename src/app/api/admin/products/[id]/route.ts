import { NextRequest, NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import { deleteStoredFileIfUnused } from "@/lib/storage";
import { parseSpecifications, productSchema, slugify } from "@/lib/validation";

async function ensureUniqueSlug(desired: string, excludeId: string): Promise<string> {
  const base = slugify(desired) || "product";
  let candidate = base;
  let counter = 1;

  while (true) {
    const found = await prisma.product.findFirst({
      where: {
        slug: candidate,
        NOT: { id: excludeId },
      },
      select: { id: true },
    });
    if (!found) return candidate;
    candidate = `${base}-${counter++}`;
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: false });
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({
    product: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      sku: product.sku,
      shortDescription: product.shortDescription,
      description: product.description,
      categoryId: product.categoryId,
      category: product.category,
      priceLabel: product.priceLabel,
      specifications: parseSpecifications(product.specificationsJson),
      status: product.status,
      isFeatured: product.isFeatured,
      publishedAt: product.publishedAt?.toISOString() ?? null,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
      images: product.images.map((img) => ({
        id: img.id,
        fileId: img.fileId,
        url: `/api/admin/files/${img.fileId}`,
        altText: img.altText,
        isPrimary: img.isPrimary,
        sortOrder: img.sortOrder,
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
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);

  // Quick status-only toggle support
  if (
    body &&
    typeof body === "object" &&
    Object.keys(body).length === 1 &&
    (body.status === "DRAFT" || body.status === "PUBLISHED")
  ) {
    const updated = await prisma.product.update({
      where: { id },
      data: {
        status: body.status,
        publishedAt:
          body.status === "PUBLISHED" ? existing.publishedAt ?? new Date() : null,
      },
    });
    return NextResponse.json({
      product: {
        id: updated.id,
        status: updated.status,
        publishedAt: updated.publishedAt?.toISOString() ?? null,
      },
    });
  }

  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid product update",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.categoryId) {
    const cat = await prisma.category.findUnique({
      where: { id: data.categoryId },
      select: { id: true },
    });
    if (!cat) {
      return NextResponse.json({ error: "Selected category does not exist." }, { status: 400 });
    }
  }

  const slug = await ensureUniqueSlug(data.slug || data.name, id);
  const updated = await prisma.product.update({
    where: { id },
    data: {
      name: data.name,
      slug,
      sku: data.sku,
      shortDescription: data.shortDescription,
      description: data.description,
      categoryId: data.categoryId || null,
      priceLabel: data.priceLabel,
      specificationsJson: JSON.stringify(data.specifications),
      status: data.status,
      isFeatured: data.isFeatured,
      publishedAt:
        data.status === "PUBLISHED" ? existing.publishedAt ?? new Date() : null,
    },
  });

  return NextResponse.json({
    product: {
      id: updated.id,
      slug: updated.slug,
      status: updated.status,
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { images: { select: { fileId: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const fileIds = existing.images.map((i) => i.fileId);
  await prisma.product.delete({ where: { id } });

  for (const fileId of fileIds) {
    await deleteStoredFileIfUnused(fileId);
  }

  await recordAdminAudit({
    userId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "PRODUCT_DELETED",
    detail: `Deleted product ${existing.name}`,
    ip: getClientIp(request),
  });

  return NextResponse.json({ success: true });
}
