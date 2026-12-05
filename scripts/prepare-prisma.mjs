import fs from "node:fs";
import path from "node:path";

// Load .env if present (for local runs) without overwriting existing process.env
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const databaseUrl = process.env.DATABASE_URL || "";
const isVercel = process.env.VERCEL === "1";

if (isVercel && (!databaseUrl || databaseUrl.startsWith("file:"))) {
  console.error(
    "\n[Vercel Setup Required] DATABASE_URL must be a PostgreSQL connection string (e.g. Neon, Supabase, or Vercel Postgres).\n" +
      "SQLite file:./dev.db does not persist on Vercel's read-only serverless filesystem.\n" +
      "Set DATABASE_URL, SESSION_SECRET (32+ chars), and ADMIN_SETUP_TOKEN (16+ chars) in Vercel Project Settings -> Environment Variables, then redeploy.\n"
  );
  process.exit(1);
}

const desiredProvider =
  databaseUrl.startsWith("postgres://") || databaseUrl.startsWith("postgresql://")
    ? "postgresql"
    : "sqlite";

const schemaPath = path.resolve(process.cwd(), "prisma", "schema.prisma");
const schema = fs.readFileSync(schemaPath, "utf8");
const updated = schema.replace(
  /provider\s*=\s*"(sqlite|postgresql)"/,
  `provider = "${desiredProvider}"`
);

if (updated !== schema) {
  fs.writeFileSync(schemaPath, updated, "utf8");
  console.log(`Configured Prisma datasource provider: ${desiredProvider}`);
} else {
  console.log(`Prisma datasource provider already set to: ${desiredProvider}`);
}
