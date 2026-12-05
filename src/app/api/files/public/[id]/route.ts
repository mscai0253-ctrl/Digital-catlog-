import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { readStoredFileBuffer, sanitizeDownloadFilename } from "@/lib/storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || id.length > 64) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const file = await prisma.storedFile.findUnique({
      where: { id },
      include: {
        businessLogos: { select: { id: true } },
        businessCards: { select: { id: true } },
        productImages: {
          include: {
            product: { select: { status: true } },
          },
        },
        priceLists: {
          where: { isCurrent: true },
          select: { id: true },
        },
      },
    });

    if (!file) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const isPublicLogo = file.businessLogos.length > 0;
    const isPublicBusinessCard = file.businessCards.length > 0;
    const isPublishedProductImage = file.productImages.some(
      (img) => img.product.status === "PUBLISHED"
    );
    const isCurrentPriceList = file.priceLists.length > 0;

    if (!isPublicLogo && !isPublicBusinessCard && !isPublishedProductImage && !isCurrentPriceList) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const buffer = await readStoredFileBuffer(file.storageKey);
    const ext = file.mimeType.split("/")[1] || "bin";
    const safeName = sanitizeDownloadFilename(file.originalName, ext);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `inline; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": isCurrentPriceList
          ? "no-store"
          : "public, max-age=300, stale-while-revalidate=60",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
