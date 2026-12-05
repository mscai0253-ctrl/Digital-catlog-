import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { readStoredFileBuffer, sanitizeDownloadFilename } from "@/lib/storage";

export async function GET() {
  try {
    const current = await prisma.priceList.findFirst({
      where: { isCurrent: true },
      orderBy: { uploadedAt: "desc" },
      include: {
        file: true,
      },
    });

    if (!current || current.file.mimeType !== "application/pdf") {
      return NextResponse.json(
        { error: "No price list PDF is currently published." },
        { status: 404 }
      );
    }

    const buffer = await readStoredFileBuffer(current.file.storageKey);
    const filename = sanitizeDownloadFilename(current.file.originalName, "pdf");

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(buffer.length),
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    console.error("Price list download error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Unable to download price list." },
      { status: 500 }
    );
  }
}
