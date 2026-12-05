import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getUploadStorageDir } from "@/lib/env";
import { prisma } from "@/lib/prisma";

export type FilePurpose =
  | "PRODUCT_IMAGE"
  | "BUSINESS_LOGO"
  | "BUSINESS_CARD"
  | "PRICE_LIST_PDF";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_BUSINESS_CARD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB

interface DetectedFile {
  mimeType: string;
  extension: string;
}

/**
 * Inspects file magic bytes instead of trusting client filename extensions or Content-Type headers.
 */
export function detectFileSignature(buffer: Buffer): DetectedFile | null {
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: "image/png", extension: "png" };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }

  // GIF: GIF87a or GIF89a
  const gifHeader = buffer.subarray(0, 6).toString("ascii");
  if (gifHeader === "GIF87a" || gifHeader === "GIF89a") {
    return { mimeType: "image/gif", extension: "gif" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", extension: "webp" };
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { mimeType: "application/pdf", extension: "pdf" };
  }

  return null;
}

export function sanitizeDownloadFilename(name: string, fallbackExt: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._ -]/g, "_").trim();
  if (!base) return `file.${fallbackExt}`;
  return base.slice(0, 120);
}

function getPurposeFolder(purpose: FilePurpose): string {
  switch (purpose) {
    case "PRODUCT_IMAGE":
      return "products";
    case "BUSINESS_LOGO":
    case "BUSINESS_CARD":
      return "business";
    case "PRICE_LIST_PDF":
      return "price-lists";
  }
}

export async function saveUploadedFile(params: {
  file: File;
  purpose: FilePurpose;
  uploadedById: string;
}): Promise<{
  id: string;
  mimeType: string;
  sizeBytes: number;
  originalName: string;
}> {
  const { file, purpose, uploadedById } = params;
  const maxBytes =
    purpose === "PRICE_LIST_PDF"
      ? MAX_PDF_BYTES
      : purpose === "BUSINESS_CARD"
        ? MAX_BUSINESS_CARD_BYTES
        : MAX_IMAGE_BYTES;

  if (file.size <= 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`File exceeds maximum allowed size of ${mb} MB.`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const detected = detectFileSignature(buffer);

  if (!detected) {
    throw new Error("Unsupported or unrecognized file format.");
  }

  const allowedMimes =
    purpose === "PRICE_LIST_PDF"
      ? ["application/pdf"]
      : purpose === "BUSINESS_CARD"
        ? ["image/png", "image/jpeg", "image/webp", "application/pdf"]
        : ["image/png", "image/jpeg", "image/webp", "image/gif"];

  if (!allowedMimes.includes(detected.mimeType)) {
    throw new Error(
      purpose === "PRICE_LIST_PDF"
        ? "Only valid PDF files are allowed for price lists."
        : "Only PNG, JPEG, WebP, or GIF image files are allowed."
    );
  }

  const folder = getPurposeFolder(purpose);
  const uuid = crypto.randomUUID();
  const storageKey = `${folder}/${uuid}.${detected.extension}`;

  if (!process.env.VERCEL) {
    const storageRoot = getUploadStorageDir();
    const targetDir = path.join(storageRoot, folder);
    await fs.mkdir(targetDir, { recursive: true }).catch(() => {});
    const fullPath = path.resolve(storageRoot, storageKey);
    if (!fullPath.startsWith(storageRoot + path.sep)) {
      throw new Error("Invalid storage path.");
    }
    await fs.writeFile(fullPath, buffer).catch(() => {});
  }

  const safeOriginalName = sanitizeDownloadFilename(file.name, detected.extension);

  const record = await prisma.storedFile.create({
    data: {
      storageKey,
      originalName: safeOriginalName,
      mimeType: detected.mimeType,
      sizeBytes: buffer.length,
      purpose,
      content: buffer,
      uploadedById,
    },
  });

  return {
    id: record.id,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    originalName: record.originalName,
  };
}

export async function readStoredFileBuffer(storageKey: string): Promise<Buffer> {
  const storageRoot = getUploadStorageDir();
  const fullPath = path.resolve(storageRoot, storageKey);
  if (!fullPath.startsWith(storageRoot + path.sep)) {
    throw new Error("Invalid storage path.");
  }
  return fs.readFile(fullPath);
}

export async function readStoredFileData(file: {
  storageKey: string;
  content?: Uint8Array | Buffer | null;
}): Promise<Buffer> {
  if (file.content && file.content.length > 0) {
    return Buffer.from(file.content);
  }
  return readStoredFileBuffer(file.storageKey);
}

export async function deleteStoredFileIfUnused(fileId: string): Promise<void> {
  const file = await prisma.storedFile.findUnique({
    where: { id: fileId },
    include: {
      _count: {
        select: {
          businessLogos: true,
          businessCards: true,
          productImages: true,
          priceLists: true,
        },
      },
    },
  });
  if (!file) return;

  const totalRefs =
    file._count.businessLogos +
    file._count.businessCards +
    file._count.productImages +
    file._count.priceLists;

  if (totalRefs > 0) return;

  const storageRoot = getUploadStorageDir();
  const fullPath = path.resolve(storageRoot, file.storageKey);
  if (fullPath.startsWith(storageRoot + path.sep)) {
    await fs.unlink(fullPath).catch(() => {});
  }
  await prisma.storedFile.delete({ where: { id: file.id } }).catch(() => {});
}
