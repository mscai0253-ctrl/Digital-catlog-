import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseSpecifications, productSchema, slugify } from "@/lib/validation";

async function ensureUniqueSlug(desired: string, excludeId?: string): Promise<string> {
  const base = slugify(desired) || "product";
  let candidate = base;
  let counter = 1;

  while (true) {
    const found = await prisma.product.findFirst({
      where: {
        slug: candidate,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (!found) return candidate;
    candidate = `${base}-${counter++}`;
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, { checkCsrf: false });
  if ("response" in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const status = searchParams.get("status")?.trim() ?? "";
  const categoryId = searchParams.get("categoryId")?.trim() ?? "";

  const products = await prisma.product.findMany({
    where: {
      ...(status === "DRAFT" || status === "PUBLISHED" ? { status } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { sku: { contains: q } },
              { shortDescription: { contains: q } },
              { category: { name: { contains: q } } },
            ],
          }
        : {}),
    },
    orderBy: [{ updatedAt: "desc" }],
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
        select: {
          id: true,
          fileId: true,
          altText: true,
          isPrimary: true,
          sortOrder: true,
        },
      },
      _count: { select: { inquiries: true } },
    },
  });

  return NextResponse.json({
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      shortDescription: p.shortDescription,
      description: p.description,
      categoryId: p.categoryId,
      category: p.category,
      priceLabel: p.priceLabel,
      specifications: parseSpecifications(p.specificationsJson),
      status: p.status,
      isFeatured: p.isFeatured,
      publishedAt: p.publishedAt?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      inquiryCount: p._count.inquiries,
      images: p.images.map((img) => ({
        id: img.id,
        fileId: img.fileId,
        url: `/api/admin/files/${img.fileId}`,
        altText: img.altText,
        isPrimary: img.isPrimary,
        sortOrder: img.sortOrder,
      })),
    })),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid product data",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.categoryId) {
    const catExists = await prisma.category.findUnique({
      where: { id: data.categoryId },
      select: { id: true },
    });
    if (!catExists) {
      return NextResponse.json({ error: "Selected category does not exist." }, { status: 400 });
    }
  }

  const slug = await ensureUniqueSlug(data.slug || data.name);
  const created = await prisma.product.create({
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
      publishedAt: data.status === "PUBLISHED" ? new Date() : null,
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
  });

  return NextResponse.json(
    {
      product: {
        ...created,
        specifications: parseSpecifications(created.specificationsJson),
        images: [],
      },
    },
    { status: 201 }
  );
}
