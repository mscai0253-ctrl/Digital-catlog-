import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const STORAGE_ROOT = path.resolve(process.cwd(), process.env.UPLOAD_STORAGE_DIR || "./storage");

async function main() {
  const includeAdmins = process.argv.includes("--include-admins");

  await prisma.$transaction([
    prisma.inquiryNote.deleteMany(),
    prisma.inquiry.deleteMany(),
    prisma.priceList.deleteMany(),
    prisma.productImage.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.businessProfile.deleteMany(),
    prisma.storedFile.deleteMany(),
    prisma.rateLimitBucket.deleteMany(),
    prisma.adminAuditLog.deleteMany(),
    ...(includeAdmins ? [prisma.adminSession.deleteMany(), prisma.adminUser.deleteMany()] : []),
  ]);

  // Create clean empty singleton profile with no demo branding
  await prisma.businessProfile.create({
    data: {
      id: "singleton",
      businessName: "",
      tagline: "",
      description: "",
      email: "",
      phone: "",
      whatsapp: "",
      address: "",
      city: "",
      state: "",
      country: "",
      website: "",
      businessHours: "",
      socialLinksJson: "{}",
      activeCardDesign: "CLASSIC",
    },
  });

  // Clean stored demo files from ./storage
  await fs.rm(STORAGE_ROOT, { recursive: true, force: true });
  await fs.mkdir(STORAGE_ROOT, { recursive: true });

  console.log(
    includeAdmins
      ? "Wiped all demo data, storage files, and admin accounts."
      : "Wiped all demo products, categories, business profile, price lists, inquiries, and storage files."
  );
}

main()
  .catch((err) => {
    console.error("Failed to wipe demo data:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
