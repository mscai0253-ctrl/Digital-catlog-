import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { getCurrentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const admin = await getCurrentAdmin();
  if (admin) {
    redirect("/admin");
  }

  const adminCount = await prisma.adminUser.count();
  const needsInitialSetup = adminCount === 0;
  const webSetupAvailable =
    needsInitialSetup && Boolean(process.env.ADMIN_SETUP_TOKEN?.trim());

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0B1120]" />}>
      <AdminLoginForm
        needsInitialSetup={needsInitialSetup}
        webSetupAvailable={webSetupAvailable}
      />
    </Suspense>
  );
}
