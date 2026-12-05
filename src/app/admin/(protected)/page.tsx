import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ExternalLink,
  FileText,
  Inbox,
  KeyRound,
  LayoutGrid,
  Package,
  Plus,
  Share2,
} from "lucide-react";
import { ShareCatalogButton } from "@/components/admin/ShareCatalogButton";
import { ensureBusinessProfileRow } from "@/lib/catalog-data";
import { formatDateTime } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const [
    profile,
    publishedCount,
    draftCount,
    newInquiryCount,
    totalInquiryCount,
    currentPriceList,
    recentInquiries,
  ] = await Promise.all([
    ensureBusinessProfileRow(),
    prisma.product.count({ where: { status: "PUBLISHED" } }),
    prisma.product.count({ where: { status: "DRAFT" } }),
    prisma.inquiry.count({ where: { status: "NEW" } }),
    prisma.inquiry.count(),
    prisma.priceList.findFirst({
      where: { isCurrent: true },
      include: { file: { select: { originalName: true } } },
    }),
    prisma.inquiry.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        visitorName: true,
        place: true,
        productNameSnapshot: true,
        status: true,
        createdAt: true,
      },
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Dashboard Overview</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your catalog, branding, security passkey, price list, and customer inquiries.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="btn-sheen inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add New Product
        </Link>
      </div>

      {/* Share Live Public Website Card */}
      <div className="flex flex-col gap-4 rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-teal-50/90 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-teal-600 text-white shadow-xs">
            <Share2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Share Your Live Public Catalog</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              Share this single public link with customers. Visitors always see the customer catalog
              (never admin login), and any products you publish or update appear automatically when
              they open or refresh the link.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <ShareCatalogButton label="Copy Public Link" />
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Preview Site
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Published Products
            </span>
            <Package className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{publishedCount}</p>
          <p className="mt-1 text-xs text-slate-500">{draftCount} draft(s) hidden from public</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              New Inquiries
            </span>
            <Inbox className="h-5 w-5 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{newInquiryCount}</p>
          <p className="mt-1 text-xs text-slate-500">{totalInquiryCount} total inquiries</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Card Design
            </span>
            <LayoutGrid className="h-5 w-5 text-teal-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">{profile.activeCardDesign}</p>
          <Link
            href="/admin/card-design"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
          >
            Change layout <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Price List PDF
            </span>
            <FileText className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2 truncate text-sm font-bold text-slate-900">
            {currentPriceList ? currentPriceList.file.originalName : "Not uploaded"}
          </p>
          <Link
            href="/admin/price-list"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
          >
            {currentPriceList ? "Replace PDF" : "Upload PDF"} <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Recent Inquiries & Quick Links */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">Recent Customer Inquiries</h2>
            <Link
              href="/admin/inquiries"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Open Inbox
            </Link>
          </div>

          {recentInquiries.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No inquiries received yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentInquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {inq.visitorName}{" "}
                      <span className="font-normal text-slate-500">({inq.place})</span>
                    </p>
                    <p className="text-xs text-slate-600">{inq.productNameSnapshot}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        inq.status === "NEW"
                          ? "bg-amber-100 text-amber-900"
                          : inq.status === "IN_PROGRESS"
                            ? "bg-sky-100 text-sky-900"
                            : "bg-emerald-100 text-emerald-900"
                      }`}
                    >
                      {inq.status === "IN_PROGRESS" ? "PENDING" : inq.status.replace("_", " ")}
                    </span>
                    <span className="text-xs text-slate-400">
                      {formatDateTime(inq.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h2 className="text-base font-bold text-slate-900">Quick Setup &amp; Security</h2>
          <Link
            href="/admin/business"
            className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-sm font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <span className="flex items-center gap-2.5">
              <Building2 className="h-4 w-4 text-indigo-600" />
              Set Business Profile
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
          <Link
            href="/admin/products"
            className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-sm font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <span className="flex items-center gap-2.5">
              <Package className="h-4 w-4 text-indigo-600" />
              Manage Products
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
          <Link
            href="/admin/security"
            className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-sm font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <span className="flex items-center gap-2.5">
              <KeyRound className="h-4 w-4 text-teal-600" />
              Security, Passkey &amp; Sessions
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>
      </div>
    </div>
  );
}
