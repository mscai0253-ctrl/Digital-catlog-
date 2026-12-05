import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Tag } from "lucide-react";
import { InquiryForm } from "@/components/InquiryForm";
import { ProductGallery } from "@/components/ProductGallery";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicHeader } from "@/components/PublicHeader";
import { getPublicBusinessProfile, getPublicProductBySlug } from "@/lib/catalog-data";

export const dynamic = "force-dynamic";

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await context.params;
  const [product, business] = await Promise.all([
    getPublicProductBySlug(slug),
    getPublicBusinessProfile(),
  ]);
  const displayName = business.businessName.trim() || "Digital Product Catalog";

  if (!product) {
    return { title: `Product Not Found | ${displayName}` };
  }

  return {
    title: `${product.name} | ${displayName}`,
    description: product.shortDescription || product.description.slice(0, 155),
  };
}

export default async function ProductDetailPage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const [product, business] = await Promise.all([
    getPublicProductBySlug(slug),
    getPublicBusinessProfile(),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader business={business} />

      <main id="main-content" className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-sm text-slate-600">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-medium text-teal-700 hover:text-teal-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Catalog
          </Link>
          {product.category && (
            <>
              <span aria-hidden="true">/</span>
              <span>{product.category.name}</span>
            </>
          )}
        </nav>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left: Gallery & Specs */}
          <div className="lg:col-span-7 space-y-8">
            <ProductGallery images={product.images} productName={product.name} />

            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-bold text-slate-900">Product Description</h2>
              <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-base">
                {product.description}
              </div>
            </section>

            {product.specifications.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-bold text-slate-900">Specifications &amp; Attributes</h2>
                <dl className="mt-4 divide-y divide-slate-100">
                  {product.specifications.map((spec, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <dt className="text-sm font-medium text-slate-500">{spec.label}</dt>
                      <dd className="text-sm font-semibold text-slate-900">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>

          {/* Right: Summary & Embedded Prefilled Inquiry Form */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center gap-2">
                {product.category && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    {product.category.name}
                  </span>
                )}
                {product.sku && (
                  <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs text-slate-600">
                    SKU: {product.sku}
                  </span>
                )}
              </div>

              <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                {product.name}
              </h1>

              {product.shortDescription && (
                <p className="mt-2 text-sm text-slate-600">{product.shortDescription}</p>
              )}

              <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 border border-slate-100">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Indicative Price
                </span>
                <span className="text-lg font-bold text-slate-900">
                  {product.priceLabel || "Request Custom Quote"}
                </span>
              </div>

              <div className="mt-4 flex items-center gap-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                Direct inquiry goes straight to{" "}
                {business.businessName.trim() || "our sales"}&apos;s team.
              </div>
            </div>

            <div className="rounded-2xl border border-teal-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">Inquire About This Product</h2>
              <p className="mt-1 text-sm text-slate-600">
                Leave your contact details and our team will get back to you promptly.
              </p>
              <div className="mt-5">
                <InquiryForm
                  selectedProduct={{ id: product.id, name: product.name }}
                  source="DETAIL_PAGE"
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter business={business} />
    </div>
  );
}
