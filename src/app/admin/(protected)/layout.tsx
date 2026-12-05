import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getCurrentAdmin } from "@/lib/auth";
import { ensureBusinessProfileRow } from "@/lib/catalog-data";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/admin/login");
  }

  const [profile, newInquiriesCount] = await Promise.all([
    ensureBusinessProfileRow(),
    prisma.inquiry.count({ where: { status: "NEW" } }),
  ]);

  return (
    <AdminShell
      adminName={admin.name}
      adminEmail={admin.email}
      businessName={profile.businessName}
      newInquiriesCount={newInquiriesCount}
    >
      {children}
    </AdminShell>
  );
}
