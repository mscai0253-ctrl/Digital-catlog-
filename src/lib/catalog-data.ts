import { prisma } from "@/lib/prisma";
import {
  CARD_DESIGNS,
  type CardDesign,
  type ProductSpecification,
  type SocialLinks,
  parseSocialLinks,
  parseSpecifications,
} from "@/lib/validation";

export interface PublicBusinessProfile {
  businessName: string;
  tagline: string;
  description: string;
  logoUrl: string | null;
  businessCardUrl: string | null;
  businessCardMimeType: string | null;
  businessCardName: string | null;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  state: string;
  country: string;
  website: string;
  businessHours: string;
  socialLinks: SocialLinks;
  activeCardDesign: CardDesign;
}

export interface PublicProductImage {
  id: string;
  url: string;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface PublicProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
  shortDescription: string;
  description: string;
  priceLabel: string;
  isFeatured: boolean;
  publishedAt: string | null;
  category: {
    id: string;
    name: string;
    slug: string;
  } | null;
  specifications: ProductSpecification[];
  images: PublicProductImage[];
}

export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  productCount: number;
}

export interface PublicPriceList {
  id: string;
  title: string;
  versionLabel: string;
  originalName: string;
  sizeBytes: number;
  uploadedAt: string;
  downloadUrl: string;
}

function normalizeCardDesign(value: string): CardDesign {
  return (CARD_DESIGNS as readonly string[]).includes(value)
    ? (value as CardDesign)
    : "CLASSIC";
}

export async function ensureBusinessProfileRow() {
  const existing = await prisma.businessProfile.findUnique({
    where: { id: "singleton" },
    include: {
      logoFile: { select: { id: true } },
      businessCardFile: { select: { id: true, mimeType: true, originalName: true } },
    },
  });
  if (existing) return existing;

  return prisma.businessProfile.create({
    data: { id: "singleton" },
    include: {
      logoFile: { select: { id: true } },
      businessCardFile: { select: { id: true, mimeType: true, originalName: true } },
    },
  });
}

export async function getPublicBusinessProfile(): Promise<PublicBusinessProfile> {
  const row = await ensureBusinessProfileRow();
  return {
    businessName: row.businessName,
    tagline: row.tagline,
    description: row.description,
    logoUrl: row.logoFile ? `/api/files/public/${row.logoFile.id}` : null,
    businessCardUrl: row.businessCardFile
      ? `/api/files/public/${row.businessCardFile.id}`
      : null,
    businessCardMimeType: row.businessCardFile?.mimeType ?? null,
    businessCardName: row.businessCardFile?.originalName ?? null,
    email: row.email,
    phone: row.phone,
    whatsapp: row.whatsapp,
    address: row.address,
    city: row.city,
    state: row.state,
    country: row.country,
    website: row.website,
    businessHours: row.businessHours,
    socialLinks: parseSocialLinks(row.socialLinksJson),
    activeCardDesign: normalizeCardDesign(row.activeCardDesign),
  };
}

export async function getPublicCategories(): Promise<PublicCategory[]> {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: {
          products: {
            where: { status: "PUBLISHED" },
          },
        },
      },
    },
  });

  return categories
    .filter((c) => c._count.products > 0)
    .map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      productCount: c._count.products,
    }));
}

export async function getPublicProducts(params?: {
  q?: string;
  categorySlug?: string;
  sort?: string;
}): Promise<PublicProduct[]> {
  const query = params?.q?.trim() ?? "";
  const categorySlug = params?.categorySlug?.trim() ?? "";
  const sort = params?.sort ?? "featured";

  const orderBy =
    sort === "name_asc"
      ? [{ name: "asc" as const }]
      : sort === "newest"
        ? [{ publishedAt: "desc" as const }, { createdAt: "desc" as const }]
        : [{ isFeatured: "desc" as const }, { publishedAt: "desc" as const }, { name: "asc" as const }];

  const rows = await prisma.product.findMany({
    where: {
      status: "PUBLISHED",
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      ...(query
        ? {
            OR: [
              { name: { contains: query } },
              { sku: { contains: query } },
              { shortDescription: { contains: query } },
              { description: { contains: query } },
              { specificationsJson: { contains: query } },
              { category: { name: { contains: query } } },
            ],
          }
        : {}),
    },
    orderBy,
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          fileId: true,
          altText: true,
          isPrimary: true,
          sortOrder: true,
        },
      },
    },
  });

  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    shortDescription: p.shortDescription,
    description: p.description,
    priceLabel: p.priceLabel,
    isFeatured: p.isFeatured,
    publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
    category: p.category,
    specifications: parseSpecifications(p.specificationsJson),
    images: p.images.map((img) => ({
      id: img.id,
      url: `/api/files/public/${img.fileId}`,
      altText: img.altText || p.name,
      isPrimary: img.isPrimary,
      sortOrder: img.sortOrder,
    })),
  }));
}

export async function getPublicProductBySlug(slug: string): Promise<PublicProduct | null> {
  const row = await prisma.product.findFirst({
    where: {
      slug,
      status: "PUBLISHED",
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: {
        orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          fileId: true,
          altText: true,
          isPrimary: true,
          sortOrder: true,
        },
      },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    shortDescription: row.shortDescription,
    description: row.description,
    priceLabel: row.priceLabel,
    isFeatured: row.isFeatured,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    category: row.category,
    specifications: parseSpecifications(row.specificationsJson),
    images: row.images.map((img) => ({
      id: img.id,
      url: `/api/files/public/${img.fileId}`,
      altText: img.altText || row.name,
      isPrimary: img.isPrimary,
      sortOrder: img.sortOrder,
    })),
  };
}

export async function getPublicCurrentPriceList(): Promise<PublicPriceList | null> {
  const row = await prisma.priceList.findFirst({
    where: { isCurrent: true },
    orderBy: { uploadedAt: "desc" },
    include: {
      file: {
        select: {
          id: true,
          originalName: true,
          sizeBytes: true,
        },
      },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    title: row.title,
    versionLabel: row.versionLabel,
    originalName: row.file.originalName,
    sizeBytes: row.file.sizeBytes,
    uploadedAt: row.uploadedAt.toISOString(),
    downloadUrl: "/api/price-list/download",
  };
}
