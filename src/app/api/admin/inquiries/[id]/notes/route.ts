import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { inquiryNoteSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if ("response" in auth) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.inquiry.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = inquiryNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid note" },
      { status: 400 }
    );
  }

  const created = await prisma.inquiryNote.create({
    data: {
      inquiryId: id,
      authorId: auth.admin.userId,
      note: parsed.data.note,
    },
    include: {
      author: { select: { name: true } },
    },
  });

  return NextResponse.json(
    {
      note: {
        id: created.id,
        note: created.note,
        authorName: created.author?.name ?? auth.admin.name,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
