import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, { checkCsrf: false });
  if ("response" in auth) return auth.response;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const status = searchParams.get("status")?.trim() ?? "";
  const productId = searchParams.get("productId")?.trim() ?? "";
  const dateRange = searchParams.get("dateRange")?.trim() ?? "all";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const pageSize = Math.min(50, Math.max(5, Number.parseInt(searchParams.get("pageSize") || "15", 10) || 15));

  let createdAfter: Date | undefined;
  const now = new Date();
  if (dateRange === "today") {
    createdAfter = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (dateRange === "7d") {
    createdAfter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else if (dateRange === "30d") {
    createdAfter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  const normalizedStatusFilter =
    status === "PENDING" ? "IN_PROGRESS" : status;

  const where = {
    ...(normalizedStatusFilter === "NEW" ||
    normalizedStatusFilter === "IN_PROGRESS" ||
    normalizedStatusFilter === "RESOLVED"
      ? { status: normalizedStatusFilter }
      : {}),
    ...(productId ? { productId } : {}),
    ...(createdAfter ? { createdAt: { gte: createdAfter } } : {}),
    ...(q
      ? {
          OR: [
            { visitorName: { contains: q } },
            { mobileNumber: { contains: q } },
            { place: { contains: q } },
            { productNameSnapshot: { contains: q } },
            { message: { contains: q } },
          ],
        }
      : {}),
  };

  const [total, items, statusCounts, products] = await Promise.all([
    prisma.inquiry.count({ where }),
    prisma.inquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        product: { select: { id: true, name: true, slug: true } },
        notes: {
          orderBy: { createdAt: "desc" },
          include: {
            author: { select: { name: true } },
          },
        },
      },
    }),
    prisma.inquiry.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.product.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const counts = {
    ALL: 0,
    NEW: 0,
    PENDING: 0,
    IN_PROGRESS: 0,
    RESOLVED: 0,
  };
  for (const row of statusCounts) {
    counts.ALL += row._count._all;
    if (row.status === "NEW") counts.NEW = row._count._all;
    if (row.status === "IN_PROGRESS") {
      counts.IN_PROGRESS = row._count._all;
      counts.PENDING = row._count._all;
    }
    if (row.status === "RESOLVED") counts.RESOLVED = row._count._all;
  }

  return NextResponse.json({
    items: items.map((item) => ({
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
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
    counts,
    products,
  });
}
