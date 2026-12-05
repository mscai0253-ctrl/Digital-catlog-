import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, hashIp } from "@/lib/rate-limit";
import { inquirySubmissionSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`inquiry:ip:${ip}`, 5, 10 * 60);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "You have submitted several inquiries recently. Please wait a few minutes before trying again.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = inquirySubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Please check your inquiry details.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Honeypot check: automated bots filling hidden field
    if (data.companyFax && data.companyFax.trim().length > 0) {
      return NextResponse.json(
        { error: "Unable to process submission." },
        { status: 400 }
      );
    }

    // Timing check: reject instant sub-second bot posts
    if (typeof data.formLoadedAt === "number") {
      const elapsedMs = Date.now() - data.formLoadedAt;
      if (elapsedMs >= 0 && elapsedMs < 1200) {
        return NextResponse.json(
          { error: "Please take a moment to review your inquiry before submitting." },
          { status: 400 }
        );
      }
    }

    let resolvedProductId: string | null = null;
    let productNameSnapshot = "General Business Inquiry";

    if (data.productId) {
      const product = await prisma.product.findFirst({
        where: {
          id: data.productId,
          status: "PUBLISHED",
        },
        select: { id: true, name: true },
      });

      if (!product) {
        return NextResponse.json(
          { error: "Selected product is unavailable." },
          { status: 400 }
        );
      }

      resolvedProductId = product.id;
      productNameSnapshot = product.name;
    }

    const created = await prisma.inquiry.create({
      data: {
        productId: resolvedProductId,
        productNameSnapshot,
        visitorName: data.visitorName,
        mobileNumber: data.mobileNumber,
        place: data.place,
        message: data.message,
        status: "NEW",
        source: data.source,
        ipHash: hashIp(ip),
      },
      select: {
        id: true,
        productNameSnapshot: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        referenceId: created.id.slice(-8).toUpperCase(),
        productName: created.productNameSnapshot,
        submittedAt: created.createdAt.toISOString(),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Inquiry submission error:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Failed to submit inquiry. Please try again." },
      { status: 500 }
    );
  }
}
