import "dotenv/config";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const BASE_URL = process.env.E2E_BASE_URL || "http://127.0.0.1:3098";
const prisma = new PrismaClient();

function createTinyPng(): Buffer {
  const raw = Buffer.from([0, 16, 185, 129, 0, 79, 70, 229]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(2, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;

  function crc32(buf: Buffer): number {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return (c ^ 0xffffffff) >>> 0;
  }
  function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function createTinyPdf(): Buffer {
  return Buffer.from(
    "%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n",
    "utf8"
  );
}

async function runTest(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

async function main() {
  let adminCookie = "";
  const testEmail = "e2e-admin@example.com";
  const testPassword = "E2E-Strong-Password!2026";
  const testPasskey = "E2E-Passkey-99";
  let publishedProductId = "";
  let publishedSlug = "";
  let draftImageFileId = "";

  // Seed temporary test admin
  const passwordHash = await bcrypt.hash(testPassword, 10);
  await prisma.adminUser.upsert({
    where: { email: testEmail },
    create: {
      email: testEmail,
      name: "E2E Admin",
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
    },
    update: {
      passwordHash,
      passkeyHash: null,
      failedLoginCount: 0,
      lockedUntil: null,
      isActive: true,
    },
  });

  await runTest("1. Empty public catalog loads with 200 and no admin redirect", async () => {
    const res = await fetch(`${BASE_URL}/`, { redirect: "manual" });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes("Digital Product Catalog"));
    assert.ok(!html.includes("Meridian Hardware"), "Old demo data should be wiped");
  });

  await runTest("2. Unauthenticated admin routes and APIs are strictly blocked", async () => {
    const pageRes = await fetch(`${BASE_URL}/admin`, { redirect: "manual" });
    assert.equal(pageRes.status, 307);
    assert.ok(pageRes.headers.get("location")?.includes("/admin/login"));

    const apiRes = await fetch(`${BASE_URL}/api/admin/inquiries`);
    assert.equal(apiRes.status, 401);

    const csrfRes = await fetch(`${BASE_URL}/api/admin/business`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessName: "Hack", description: "Unauthorized" }),
    });
    assert.equal(csrfRes.status, 403);

    const setupBlocked = await fetch(`${BASE_URL}/api/auth/setup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        setupToken: process.env.ADMIN_SETUP_TOKEN || "anything",
        name: "Attacker",
        email: "attacker@example.com",
        password: "AttackerPassword123!",
      }),
    });
    assert.equal(setupBlocked.status, 403);
  });

  await runTest("3. Admin login succeeds and issues HttpOnly session cookie", async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
      },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    assert.equal(res.status, 200);
    const setCookie = res.headers.get("set-cookie") || "";
    assert.ok(setCookie.includes("dc_admin_session="));
    assert.ok(setCookie.toLowerCase().includes("httponly"));
    adminCookie = setCookie.split(";")[0];
  });

  await runTest("4. Admin sets passkey, logs out, and passkey is enforced on next login", async () => {
    const pkRes = await fetch(`${BASE_URL}/api/admin/security`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        action: "set_passkey",
        currentPassword: testPassword,
        passkey: testPasskey,
      }),
    });
    assert.equal(pkRes.status, 200);

    await fetch(`${BASE_URL}/api/auth/logout`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: adminCookie },
    });

    // Missing passkey should fail
    const noPk = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ email: testEmail, password: testPassword, passkey: "" }),
    });
    assert.equal(noPk.status, 401);

    // Correct Login ID + password + passkey should succeed
    const ok = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword,
        passkey: testPasskey,
      }),
    });
    assert.equal(ok.status, 200);
    adminCookie = (ok.headers.get("set-cookie") || "").split(";")[0];
  });

  await runTest("5. Admin updates business profile, creates products, uploads PNG/PDF, sets card design", async () => {
    const bizRes = await fetch(`${BASE_URL}/api/admin/business`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        businessName: "Orion Precision Works",
        tagline: "Real-world verified catalog",
        description: "High-precision industrial components for commercial clients.",
        email: "sales@orion.example",
        phone: "+1 555 888 1212",
      }),
    });
    assert.equal(bizRes.status, 200);

    // Create published product
    const pubRes = await fetch(`${BASE_URL}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        name: "Orion Valve X100",
        sku: "OR-X100",
        shortDescription: "Precision brass industrial valve",
        description: "Heavy-duty brass valve rated for 25 bar commercial lines.",
        priceLabel: "$95 / unit",
        specifications: [{ label: "Pressure", value: "25 Bar" }],
        status: "PUBLISHED",
        isFeatured: true,
      }),
    });
    assert.equal(pubRes.status, 201);
    const pubData = await pubRes.json();
    publishedProductId = pubData.product.id;
    publishedSlug = pubData.product.slug;

    // Create draft product
    const draftRes = await fetch(`${BASE_URL}/api/admin/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        name: "Secret Draft Prototype",
        description: "Internal draft product that must remain hidden.",
        status: "DRAFT",
      }),
    });
    assert.equal(draftRes.status, 201);
    const draftData = await draftRes.json();

    // Reject fake SVG disguised as PNG
    const badForm = new FormData();
    badForm.append("file", new Blob(["<svg onload=alert(1)></svg>"], { type: "image/png" }), "bad.png");
    const badUpload = await fetch(`${BASE_URL}/api/admin/products/${publishedProductId}/images`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: adminCookie },
      body: badForm,
    });
    assert.equal(badUpload.status, 400);

    // Upload valid PNG to published & draft products
    const pngBuf = new Uint8Array(createTinyPng());
    const pubForm = new FormData();
    pubForm.append("file", new Blob([pngBuf], { type: "image/png" }), "valve.png");
    const okImg = await fetch(`${BASE_URL}/api/admin/products/${publishedProductId}/images`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: adminCookie },
      body: pubForm,
    });
    assert.equal(okImg.status, 201);

    const draftForm = new FormData();
    draftForm.append("file", new Blob([pngBuf], { type: "image/png" }), "draft.png");
    const draftImgRes = await fetch(`${BASE_URL}/api/admin/products/${draftData.product.id}/images`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: adminCookie },
      body: draftForm,
    });
    assert.equal(draftImgRes.status, 201);
    const draftImgJson = await draftImgRes.json();
    draftImageFileId = draftImgJson.images[0].fileId;

    // Upload PDF price list
    const pdfForm = new FormData();
    pdfForm.append("title", "Orion 2026 Price List");
    pdfForm.append("file", new Blob([new Uint8Array(createTinyPdf())], { type: "application/pdf" }), "orion-prices.pdf");
    const pdfRes = await fetch(`${BASE_URL}/api/admin/price-list`, {
      method: "POST",
      headers: { Origin: BASE_URL, Cookie: adminCookie },
      body: pdfForm,
    });
    assert.equal(pdfRes.status, 201);

    // Switch card design to SHOWCASE
    const cardRes = await fetch(`${BASE_URL}/api/admin/card-design`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({ activeCardDesign: "SHOWCASE" }),
    });
    assert.equal(cardRes.status, 200);
  });

  await runTest("6. Shared public URL reflects updates on refresh, never redirects to login, and hides drafts", async () => {
    const publicHome = await fetch(`${BASE_URL}/`, { redirect: "manual" });
    assert.equal(publicHome.status, 200);
    const html = await publicHome.text();
    assert.ok(html.includes("Orion Precision Works"));
    assert.ok(html.includes("Orion Valve X100"));
    assert.ok(!html.includes("Secret Draft Prototype"));

    const detailRes = await fetch(`${BASE_URL}/products/${publishedSlug}`, { redirect: "manual" });
    assert.equal(detailRes.status, 200);

    const draftDetailRes = await fetch(`${BASE_URL}/products/secret-draft-prototype`, { redirect: "manual" });
    assert.equal(draftDetailRes.status, 404);

    const draftImgPublic = await fetch(`${BASE_URL}/api/files/public/${draftImageFileId}`);
    assert.equal(draftImgPublic.status, 404);

    const pdfDownload = await fetch(`${BASE_URL}/api/price-list/download`);
    assert.equal(pdfDownload.status, 200);
    assert.equal(pdfDownload.headers.get("content-type"), "application/pdf");
  });

  await runTest("7. Visitor submits inquiry (honeypot guarded) and admin updates status & private note", async () => {
    const botRes = await fetch(`${BASE_URL}/api/inquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: publishedProductId,
        visitorName: "Bot User",
        mobileNumber: "+1 555 000 1111",
        place: "BotCity",
        message: "Spam message",
        companyFax: "filled-by-bot",
      }),
    });
    assert.equal(botRes.status, 400);

    const inqRes = await fetch(`${BASE_URL}/api/inquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: publishedProductId,
        visitorName: "Rohan Mehta",
        mobileNumber: "+1 555 321 7788",
        place: "Chicago",
        message: "Need bulk pricing for 40 valves.",
        source: "DETAIL_PAGE",
        formLoadedAt: Date.now() - 5000,
      }),
    });
    assert.equal(inqRes.status, 201);

    const inboxRes = await fetch(`${BASE_URL}/api/admin/inquiries`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(inboxRes.status, 200);
    const inboxData = await inboxRes.json();
    assert.equal(inboxData.items.length, 1);
    const inquiryId = inboxData.items[0].id;

    const patchRes = await fetch(`${BASE_URL}/api/admin/inquiries/${inquiryId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({ status: "PENDING" }),
    });
    assert.equal(patchRes.status, 200);
    const patchJson = await patchRes.json();
    assert.equal(patchJson.status, "IN_PROGRESS");

    const noteRes = await fetch(`${BASE_URL}/api/admin/inquiries/${inquiryId}/notes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({ note: "Called buyer, sending quote tomorrow." }),
    });
    assert.equal(noteRes.status, 201);

    // Mark Solved -> inquiry & notes must be automatically deleted
    const solvedRes = await fetch(`${BASE_URL}/api/admin/inquiries/${inquiryId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({ status: "SOLVED" }),
    });
    assert.equal(solvedRes.status, 200);
    const solvedJson = await solvedRes.json();
    assert.equal(solvedJson.deleted, true);

    const afterInbox = await fetch(`${BASE_URL}/api/admin/inquiries`, {
      headers: { Cookie: adminCookie },
    });
    const afterData = await afterInbox.json();
    assert.equal(afterData.items.length, 0);
  });

  await runTest("8. Password reset via recovery key & account deletion preserve catalog for new login", async () => {
    const newPassword = "E2E-Reset-Password!2026";
    const badReset = await fetch(`${BASE_URL}/api/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        setupToken: "wrong-token-value-123456",
        email: testEmail,
        newPassword,
      }),
    });
    assert.equal(badReset.status, 401);

    const okReset = await fetch(`${BASE_URL}/api/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        setupToken: process.env.ADMIN_SETUP_TOKEN,
        email: testEmail,
        newPassword,
      }),
    });
    assert.equal(okReset.status, 200);

    // Sign in with the reset password + existing passkey
    const relogin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        email: testEmail,
        password: newPassword,
        passkey: testPasskey,
      }),
    });
    assert.equal(relogin.status, 200);
    adminCookie = (relogin.headers.get("set-cookie") || "").split(";")[0];

    // Delete account requires correct password + passkey + DELETE text
    const delFail = await fetch(`${BASE_URL}/api/admin/security`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        action: "delete_account",
        currentPassword: "wrong-password",
        currentPasskey: testPasskey,
        confirmText: "DELETE",
      }),
    });
    assert.equal(delFail.status, 403);

    const delOk = await fetch(`${BASE_URL}/api/admin/security`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Origin: BASE_URL,
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        action: "delete_account",
        currentPassword: newPassword,
        currentPasskey: testPasskey,
        confirmText: "DELETE",
      }),
    });
    assert.equal(delOk.status, 200);

    // Verify public catalog still shows published product after admin deletion
    const publicStillOk = await fetch(`${BASE_URL}/`);
    assert.equal(publicStillOk.status, 200);
    const html = await publicStillOk.text();
    assert.ok(html.includes("Orion Valve X100"));

    // Verify new admin can now be created via setup
    const newSetup = await fetch(`${BASE_URL}/api/auth/setup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({
        setupToken: process.env.ADMIN_SETUP_TOKEN,
        name: "New Owner",
        email: "new-owner@example.com",
        password: "BrandNewOwner!2026",
        passkey: "OwnerKey99",
      }),
    });
    assert.equal(newSetup.status, 201);
  });

  console.log("ALL 8 E2E DEMO CHECKS PASSED.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
