import "dotenv/config";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

const prisma = new PrismaClient();

const adminInputSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Valid Login ID (email) required").toLowerCase(),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(200),
  passkey: z
    .string()
    .refine((v) => v === "" || v.length >= 6, {
      message: "Optional passkey must be at least 6 characters",
    })
    .optional()
    .default(""),
});

async function main() {
  let name = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || "";
  let email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim() || "";
  let password = process.env.ADMIN_BOOTSTRAP_PASSWORD || "";
  let passkey = process.env.ADMIN_BOOTSTRAP_PASSKEY ?? "";
  const interactive = !name || !email || !password;

  if (interactive) {
    const rl = readline.createInterface({ input, output });
    try {
      if (!name) {
        name = (await rl.question("Admin Name (e.g. Store Admin): ")).trim();
      }
      if (!email) {
        email = (await rl.question("Admin Login ID (Email): ")).trim();
      }
      if (!password) {
        password = await rl.question("Admin Password (min 12 chars): ");
      }
      if (!passkey) {
        passkey = (await rl.question("Optional Security Passkey (min 6 chars, Enter to skip): ")).trim();
      }
    } finally {
      rl.close();
    }
  }

  const parsed = adminInputSchema.safeParse({ name, email, password, passkey });
  if (!parsed.success) {
    console.error("Invalid admin configuration:");
    for (const issue of parsed.error.issues) {
      console.error(` - ${issue.path.join(".")}: ${issue.message}`);
    }
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const passkeyHash = parsed.data.passkey
    ? await bcrypt.hash(parsed.data.passkey, 12)
    : null;

  const admin = await prisma.adminUser.upsert({
    where: { email: parsed.data.email },
    create: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      passkeyHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
    update: {
      name: parsed.data.name,
      passwordHash,
      ...(passkeyHash ? { passkeyHash } : {}),
      isActive: true,
      failedLoginCount: 0,
      lockedUntil: null,
    },
  });

  console.log(
    `Admin account ready: Login ID=${admin.email} (${admin.role})${
      admin.passkeyHash ? " [Passkey Enabled]" : ""
    }`
  );
}

main()
  .catch((err) => {
    console.error("Failed to create admin user:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
