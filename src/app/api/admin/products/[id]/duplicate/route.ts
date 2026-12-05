import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const source = await prisma.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!source) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const copyName = `${source.name} (Copy)`.slice(0, 160);
  const baseSlug = slugify(`${source.slug}-copy`) || "product-copy";
  let slug = baseSlug;
  let counter = 1;
  while (await prisma.product.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${counter++}`;
  }

  const created = await prisma.product.create({
    data: {
      name: copyName,
      slug,
      sku: source.sku ? `${source.sku}-COPY`.slice(0, 80) : "",
      shortDescription: source.shortDescription,
      description: source.description,
      categoryId: source.categoryId,
      priceLabel: source.priceLabel,
      specificationsJson: source.specificationsJson,
      status: "DRAFT",
      isFeatured: false,
      publishedAt: null,
      images: {
        create: source.images.map((img) => ({
          fileId: img.fileId,
          altText: img.altText,
          sortOrder: img.sortOrder,
          isPrimary: img.isPrimary,
        })),
      },
    },
  });

  return NextResponse.json({ id: created.id, slug: created.slug }, { status: 201 });
}
