import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { ensureBusinessProfileRow } from "@/lib/catalog-data";
import { prisma } from "@/lib/prisma";
import { cardDesignSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, { checkCsrf: false });
  if ("response" in auth) return auth.response;

  const profile = await ensureBusinessProfileRow();
  return NextResponse.json({
    activeCardDesign: profile.activeCardDesign,
  });
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = cardDesignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid card design option" }, { status: 400 });
  }

  await ensureBusinessProfileRow();
  const updated = await prisma.businessProfile.update({
    where: { id: "singleton" },
    data: { activeCardDesign: parsed.data.activeCardDesign },
  });

  return NextResponse.json({
    success: true,
    activeCardDesign: updated.activeCardDesign,
  });
}
