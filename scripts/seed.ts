import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const STORAGE_ROOT = path.resolve(process.cwd(), process.env.UPLOAD_STORAGE_DIR || "./storage");

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Generates a crisp gradient + geometric highlight PNG buffer with zero external dependencies.
 */
function createSamplePng(
  width: number,
  height: number,
  c1: [number, number, number],
  c2: [number, number, number],
  accent: [number, number, number]
): Buffer {
  const raw = Buffer.alloc(height * (1 + width * 3));
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.24;

  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0; // filter type 0
    const ty = y / (height - 1);

    for (let x = 0; x < width; x++) {
      const tx = x / (width - 1);
      const t = (tx * 0.55 + ty * 0.45);
      let r = Math.round(c1[0] * (1 - t) + c2[0] * t);
      let g = Math.round(c1[1] * (1 - t) + c2[1] * t);
      let b = Math.round(c1[2] * (1 - t) + c2[2] * t);

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < radius && dist > radius * 0.62) {
        r = accent[0];
        g = accent[1];
        b = accent[2];
      } else if (dist < radius * 0.4) {
        r = Math.min(255, Math.round((r + accent[0]) / 2));
        g = Math.min(255, Math.round((g + accent[1]) / 2));
        b = Math.min(255, Math.round((b + accent[2]) / 2));
      }

      const px = rowStart + 1 + x * 3;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function createSamplePdf(title: string, lines: string[]): Buffer {
  const escaped = [title, "", ...lines].map((l) =>
    l.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)")
  );
  const textOps = escaped
    .map((line, i) => `BT /F1 ${i === 0 ? 18 : 11} Tf 50 ${750 - i * 24} Td (${line}) Tj ET`)
    .join("\n");

  const objects: string[] = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    `5 0 obj << /Length ${Buffer.byteLength(textOps, "utf8")} >> stream\n${textOps}\nendstream endobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

async function storeSampleFile(params: {
  folder: string;
  ext: string;
  originalName: string;
  mimeType: string;
  purpose: string;
  buffer: Buffer;
}) {
  const dir = path.join(STORAGE_ROOT, params.folder);
  await fs.mkdir(dir, { recursive: true });
  const storageKey = `${params.folder}/${crypto.randomUUID()}.${params.ext}`;
  await fs.writeFile(path.join(STORAGE_ROOT, storageKey), params.buffer);

  return prisma.storedFile.create({
    data: {
      storageKey,
      originalName: params.originalName,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
      purpose: params.purpose,
    },
  });
}

async function main() {
  const existingProducts = await prisma.product.count();
  if (existingProducts > 0) {
    console.log("Database already contains products; skipping seed.");
    return;
  }

  const logoFile = await storeSampleFile({
    folder: "business",
    ext: "png",
    originalName: "meridian-logo.png",
    mimeType: "image/png",
    purpose: "BUSINESS_LOGO",
    buffer: createSamplePng(240, 240, [15, 118, 110], [17, 24, 39], [245, 158, 11]),
  });

  await prisma.businessProfile.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      businessName: "Meridian Hardware & Industrial",
      tagline: "Precision architectural hardware, LED lighting, and workshop solutions",
      description:
        "Serving contractors, architects, and retail distributors since 2012. Browse our verified product catalog, inspect technical specifications, download our latest wholesale price list, or message our sales desk directly.",
      logoFileId: logoFile.id,
      email: "sales@meridian-hardware.example",
      phone: "+1 555 234 8890",
      whatsapp: "+1 555 234 8890",
      address: "420 Commerce Park, Suite 14",
      city: "Austin",
      state: "TX",
      country: "USA",
      website: "https://example.com",
      businessHours: "Mon - Sat: 9:00 AM - 6:30 PM",
      socialLinksJson: JSON.stringify({
        linkedin: "https://linkedin.com",
        instagram: "https://instagram.com",
        youtube: "https://youtube.com",
      }),
      activeCardDesign: "CLASSIC",
    },
    update: {},
  });

  const categoriesData = [
    { name: "Architectural Lighting", slug: "architectural-lighting", description: "Energy-efficient commercial and residential LED fixtures", sortOrder: 1 },
    { name: "Door & Cabinet Hardware", slug: "door-cabinet-hardware", description: "Heavy-duty stainless steel hinges, locks, and handles", sortOrder: 2 },
    { name: "Workshop Power Tools", slug: "workshop-power-tools", description: "Brushless cordless and benchtop equipment", sortOrder: 3 },
  ];

  const categories = [];
  for (const cat of categoriesData) {
    categories.push(
      await prisma.category.upsert({
        where: { slug: cat.slug },
        create: cat,
        update: cat,
      })
    );
  }

  const productsSeed = [
    {
      name: "LumenPro 24W Recessed Panel Light",
      slug: "lumenpro-24w-recessed-panel-light",
      sku: "LP-24W-CW",
      shortDescription: "Ultra-slim die-cast aluminum LED panel with flicker-free driver.",
      description:
        "Engineered for commercial offices, showrooms, and modern residences. Features high-CRI illumination, surge protection up to 2.5 kV, and an anodized aluminum heat sink for long service life.",
      categoryId: categories[0].id,
      priceLabel: "$38 / unit",
      isFeatured: true,
      status: "PUBLISHED",
      specifications: [
        { label: "Wattage", value: "24W" },
        { label: "Color Temperature", value: "4000K Neutral White" },
        { label: "Luminous Flux", value: "2,400 lm" },
        { label: "Warranty", value: "3 Years" },
      ],
      colors: [[14, 116, 144], [30, 41, 59], [250, 204, 21]] as const,
    },
    {
      name: "TitanLock 304SS Mortise Handle Set",
      slug: "titanlock-304ss-mortise-handle-set",
      sku: "TL-304-SN",
      shortDescription: "Brushed 304 stainless steel mortise lockset for commercial doors.",
      description:
        "Precision-cast marine-grade 304 stainless steel handle with dual-spring mechanism and 5-pin brass cylinder. Tested to 200,000 cycles for high-traffic doorways.",
      categoryId: categories[1].id,
      priceLabel: "$64 / set",
      isFeatured: true,
      status: "PUBLISHED",
      specifications: [
        { label: "Material", value: "304 Stainless Steel" },
        { label: "Finish", value: "Satin Nickel" },
        { label: "Door Thickness", value: "35mm - 55mm" },
        { label: "Cycle Rating", value: "200,000 Cycles" },
      ],
      colors: [[51, 65, 85], [15, 23, 42], [226, 232, 240]] as const,
    },
    {
      name: "TorqueMax 20V Brushless Impact Driver",
      slug: "torquemax-20v-brushless-impact-driver",
      sku: "TM-20V-ID",
      shortDescription: "Compact 180 Nm brushless impact driver with 3-speed selector.",
      description:
        "Built for framing, cabinetry, and industrial assembly. Includes an all-metal 1/4-inch hex quick-release chuck, integrated tri-LED work light, and ergonomic overmolded grip.",
      categoryId: categories[2].id,
      priceLabel: "$129 / kit",
      isFeatured: true,
      status: "PUBLISHED",
      specifications: [
        { label: "Max Torque", value: "180 Nm" },
        { label: "Motor Type", value: "Brushless DC" },
        { label: "No-Load Speed", value: "0 - 3,200 RPM" },
        { label: "Chuck Size", value: '1/4" Hex' },
      ],
      colors: [[180, 83, 9], [28, 25, 23], [251, 191, 36]] as const,
    },
    {
      name: "AeroTrack 30W Magnetic Spot Fixture",
      slug: "aerotrack-30w-magnetic-spot-fixture",
      sku: "AT-30W-BK",
      shortDescription: "Adjustable 360-degree architectural track spotlight (CRI 95+).",
      description:
        "Designed for galleries, retail displays, and hospitality interiors. Snap-in magnetic rail mounting allows rapid reconfiguration without tools.",
      categoryId: categories[0].id,
      priceLabel: "$52 / unit",
      isFeatured: false,
      status: "PUBLISHED",
      specifications: [
        { label: "Wattage", value: "30W" },
        { label: "CRI", value: "95+" },
        { label: "Beam Angle", value: "24 deg" },
        { label: "Housing", value: "Matte Black Aluminum" },
      ],
      colors: [[17, 24, 39], [6, 78, 59], [52, 211, 153]] as const,
    },
  ];

  for (const item of productsSeed) {
    const imgFile1 = await storeSampleFile({
      folder: "products",
      ext: "png",
      originalName: `${item.slug}-1.png`,
      mimeType: "image/png",
      purpose: "PRODUCT_IMAGE",
      buffer: createSamplePng(800, 600, [...item.colors[0]], [...item.colors[1]], [...item.colors[2]]),
    });
    const imgFile2 = await storeSampleFile({
      folder: "products",
      ext: "png",
      originalName: `${item.slug}-2.png`,
      mimeType: "image/png",
      purpose: "PRODUCT_IMAGE",
      buffer: createSamplePng(800, 600, [...item.colors[1]], [...item.colors[0]], [...item.colors[2]]),
    });

    await prisma.product.create({
      data: {
        name: item.name,
        slug: item.slug,
        sku: item.sku,
        shortDescription: item.shortDescription,
        description: item.description,
        categoryId: item.categoryId,
        priceLabel: item.priceLabel,
        specificationsJson: JSON.stringify(item.specifications),
        status: item.status,
        isFeatured: item.isFeatured,
        publishedAt: new Date(),
        images: {
          create: [
            {
              fileId: imgFile1.id,
              altText: `${item.name} primary view`,
              sortOrder: 0,
              isPrimary: true,
            },
            {
              fileId: imgFile2.id,
              altText: `${item.name} detail view`,
              sortOrder: 1,
              isPrimary: false,
            },
          ],
        },
      },
    });
  }

  const pdfBuffer = createSamplePdf("Meridian Hardware - 2026 Catalog Price List", [
    "LP-24W-CW  | LumenPro 24W Recessed Panel Light        | $38 / unit",
    "TL-304-SN  | TitanLock 304SS Mortise Handle Set       | $64 / set",
    "TM-20V-ID  | TorqueMax 20V Brushless Impact Driver    | $129 / kit",
    "AT-30W-BK  | AeroTrack 30W Magnetic Spot Fixture      | $52 / unit",
    "",
    "Contact sales@meridian-hardware.example for bulk volume discounts.",
  ]);

  const pdfFile = await storeSampleFile({
    folder: "price-lists",
    ext: "pdf",
    originalName: "Meridian-Price-List-2026.pdf",
    mimeType: "application/pdf",
    purpose: "PRICE_LIST_PDF",
    buffer: pdfBuffer,
  });

  await prisma.priceList.create({
    data: {
      title: "2026 Wholesale & Retail Price List",
      versionLabel: "v2026.1",
      fileId: pdfFile.id,
      isCurrent: true,
    },
  });

  console.log("Seeded sample business profile, categories, products, images, and price-list PDF.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
