import assert from "node:assert/strict";
import test from "node:test";
import { detectFileSignature, sanitizeDownloadFilename } from "../src/lib/storage";
import {
  businessProfileSchema,
  inquirySubmissionSchema,
  isSafeHttpUrl,
  sanitizeTelHref,
} from "../src/lib/validation";
import { hashPassword, verifyPassword } from "../src/lib/auth";

test("detectFileSignature validates magic bytes and rejects disguised scripts", () => {
  const fakePng = Buffer.from("<svg onload=alert(1)></svg>", "utf8");
  assert.equal(detectFileSignature(fakePng), null);

  const realPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  assert.deepEqual(detectFileSignature(realPng), {
    mimeType: "image/png",
    extension: "png",
  });

  const realPdf = Buffer.from("%PDF-1.4\n1 0 obj\n", "utf8");
  assert.deepEqual(detectFileSignature(realPdf), {
    mimeType: "application/pdf",
    extension: "pdf",
  });
});

test("sanitizeDownloadFilename strips directory traversal sequences", () => {
  assert.equal(sanitizeDownloadFilename("../../etc/passwd", "pdf"), "passwd");
  assert.equal(sanitizeDownloadFilename("..\\..\\secret.exe", "png"), "secret.exe");
});

test("isSafeHttpUrl blocks javascript: and data: URLs", () => {
  assert.equal(isSafeHttpUrl("https://example.com/page"), true);
  assert.equal(isSafeHttpUrl("http://localhost:3000"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("data:text/html,<script>alert(1)</script>"), false);

  const badProfile = businessProfileSchema.safeParse({
    businessName: "Test Co",
    description: "A valid business description here.",
    website: "javascript:alert(1)",
  });
  assert.equal(badProfile.success, false);
});

test("inquirySubmissionSchema validates mobile numbers and required fields", () => {
  const valid = inquirySubmissionSchema.safeParse({
    visitorName: "Ananya Rao",
    mobileNumber: "+1 555-234-5678",
    place: "Seattle",
    message: "Need quote for 50 units.",
  });
  assert.equal(valid.success, true);

  const badMobile = inquirySubmissionSchema.safeParse({
    visitorName: "Ananya Rao",
    mobileNumber: "123",
    place: "Seattle",
    message: "Need quote for 50 units.",
  });
  assert.equal(badMobile.success, false);
});

test("sanitizeTelHref creates safe tel: links", () => {
  assert.equal(sanitizeTelHref("+1 (555) 234-5678"), "tel:+15552345678");
  assert.equal(sanitizeTelHref("javascript:alert(1)"), "tel:1");
});

test("password hashing and verification work securely", async () => {
  const hash = await hashPassword("Sup3rS3cur3!Pass2026");
  assert.notEqual(hash, "Sup3rS3cur3!Pass2026");
  assert.equal(await verifyPassword("Sup3rS3cur3!Pass2026", hash), true);
  assert.equal(await verifyPassword("wrong-password", hash), false);
});
