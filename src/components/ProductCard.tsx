"use client";

import Link from "next/link";
import { ArrowRight, MessageSquare, Package, Sparkles, Star } from "lucide-react";
import type { PublicProduct } from "@/lib/catalog-data";
import type { CardDesign } from "@/lib/validation";

interface ProductCardProps {
  product: PublicProduct;
  design: CardDesign;
  onInquire?: (product: PublicProduct) => void;
  previewMode?: boolean;
  index?: number;
}

export function ProductCard({
  product,
  design,
  onInquire,
  previewMode = false,
  index = 0,
}: ProductCardProps) {
  const primaryImage = product.images[0] ?? null;
  const detailHref = previewMode ? "#" : `/products/${product.slug}`;
  const delayMs = Math.min(index, 8) * 55;

  const handlePreviewClick = (e: React.MouseEvent) => {
    if (previewMode) e.preventDefault();
  };

  const placeholderMedia = (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-indigo-50/60 to-teal-50/70 text-indigo-400">
      <Package className="h-11 w-11 opacity-75 transition duration-500 group-hover:scale-110" aria-hidden="true" />
    </div>
  );

  if (design === "COMPACT") {
    return (
      <article
        style={{ animationDelay: `${delayMs}ms` }}
        className="animate-fade-in-up card-interactive group flex flex-col sm:flex-row gap-4 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-950/5"
      >
        <Link
          href={detailHref}
          onClick={handlePreviewClick}
          className="relative h-40 sm:h-28 sm:w-32 shrink-0 overflow-hidden rounded-xl bg-slate-100"
        >
          {primaryImage ? (
            <img
              src={primaryImage.url}
              alt={primaryImage.altText}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-108"
            />
          ) : (
            placeholderMedia
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {product.category && (
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
                  {product.category.name}
                </span>
              )}
              {product.sku && (
                <span className="font-mono text-slate-400">SKU: {product.sku}</span>
              )}
            </div>
            <h3 className="mt-1.5 text-base font-bold text-slate-900 line-clamp-1">
              <Link
                href={detailHref}
                onClick={handlePreviewClick}
                className="transition hover:text-indigo-700"
              >
                {product.name}
              </Link>
            </h3>
            <p className="mt-0.5 text-sm text-slate-600 line-clamp-2">
              {product.shortDescription || product.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="text-sm font-bold text-slate-900">
              {product.priceLabel || "Request Quote"}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => !previewMode && onInquire?.(product)}
                className="btn-sheen inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:from-indigo-700 hover:to-teal-700"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                Inquire
              </button>
              <Link
                href={detailHref}
                onClick={handlePreviewClick}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
              >
                Details
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (design === "MINIMAL") {
    return (
      <article
        style={{ animationDelay: `${delayMs}ms` }}
        className="animate-fade-in-up card-interactive group flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200/90 shadow-sm hover:ring-indigo-300 hover:shadow-xl hover:shadow-indigo-950/10"
      >
        <Link
          href={detailHref}
          onClick={handlePreviewClick}
          className="relative aspect-square w-full overflow-hidden bg-slate-100"
        >
          {primaryImage ? (
            <img
              src={primaryImage.url}
              alt={primaryImage.altText}
              loading="lazy"
              className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-108"
            />
          ) : (
            placeholderMedia
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/30 via-transparent to-transparent opacity-0 transition duration-300 group-hover:opacity-100" />
          {product.isFeatured && (
            <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-slate-950/80 px-3 py-1 text-[11px] font-semibold text-amber-300 backdrop-blur-md">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
              Featured
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col p-5">
          {product.category && (
            <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-600">
              {product.category.name}
            </p>
          )}
          <h3 className="mt-1.5 text-lg font-bold text-slate-900 line-clamp-2">
            <Link href={detailHref} onClick={handlePreviewClick} className="transition hover:text-indigo-700">
              {product.name}
            </Link>
          </h3>
          {product.priceLabel && (
            <p className="mt-1.5 text-sm font-bold text-teal-700">{product.priceLabel}</p>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <Link
              href={detailHref}
              onClick={handlePreviewClick}
              className="inline-flex items-center gap-1 text-sm font-semibold text-slate-700 transition hover:text-indigo-700"
            >
              View product
              <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => !previewMode && onInquire?.(product)}
              className="btn-sheen inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Inquire
            </button>
          </div>
        </div>
      </article>
    );
  }

  if (design === "SHOWCASE") {
    const topSpecs = product.specifications.slice(0, 3);
    return (
      <article
        style={{ animationDelay: `${delayMs}ms` }}
        className="animate-fade-in-up card-interactive group flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm hover:border-indigo-300 hover:shadow-2xl hover:shadow-indigo-950/10"
      >
        <Link
          href={detailHref}
          onClick={handlePreviewClick}
          className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100"
        >
          {primaryImage ? (
            <img
              src={primaryImage.url}
              alt={primaryImage.altText}
              loading="lazy"
              className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-108"
            />
          ) : (
            placeholderMedia
          )}
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent px-4 py-3">
            <span className="rounded-lg bg-white/95 px-2.5 py-1 text-xs font-bold text-slate-900 shadow-xs">
              {product.category?.name || "Catalog Item"}
            </span>
            {product.priceLabel && (
              <span className="rounded-lg bg-gradient-to-r from-indigo-600 to-teal-600 px-3 py-1 text-xs font-bold text-white shadow-xs">
                {product.priceLabel}
              </span>
            )}
          </div>
        </Link>

        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-lg font-extrabold text-slate-900 leading-snug">
              <Link href={detailHref} onClick={handlePreviewClick} className="transition hover:text-indigo-700">
                {product.name}
              </Link>
            </h3>
            {product.isFeatured && (
              <Sparkles className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
            )}
          </div>
          {product.sku && (
            <p className="mt-1 font-mono text-xs text-slate-400">Model / SKU: {product.sku}</p>
          )}
          <p className="mt-2 text-sm text-slate-600 line-clamp-2">
            {product.shortDescription || product.description}
          </p>

          {topSpecs.length > 0 && (
            <dl className="mt-4 grid grid-cols-1 gap-1.5 rounded-2xl border border-indigo-100/70 bg-gradient-to-br from-slate-50 to-indigo-50/40 p-3.5 text-xs">
              {topSpecs.map((spec, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">{spec.label}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{spec.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-auto grid grid-cols-2 gap-2.5 pt-5">
            <Link
              href={detailHref}
              onClick={handlePreviewClick}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/40"
            >
              Details
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => !previewMode && onInquire?.(product)}
              className="btn-sheen inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              Inquire
            </button>
          </div>
        </div>
      </article>
    );
  }

  // Default: CLASSIC
  return (
    <article
      style={{ animationDelay: `${delayMs}ms` }}
      className="animate-fade-in-up card-interactive group flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-950/10"
    >
      <Link
        href={detailHref}
        onClick={handlePreviewClick}
        className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100"
      >
        {primaryImage ? (
          <img
            src={primaryImage.url}
            alt={primaryImage.altText}
            loading="lazy"
            className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-108"
          />
        ) : (
          placeholderMedia
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent opacity-0 transition duration-300 group-hover:opacity-100" />
        {product.isFeatured && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-bold text-slate-950 shadow-sm">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Featured
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          {product.category ? (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700 ring-1 ring-indigo-200/60">
              {product.category.name}
            </span>
          ) : (
            <span />
          )}
          {product.sku && <span className="font-mono text-slate-400">{product.sku}</span>}
        </div>

        <h3 className="mt-2.5 text-lg font-bold text-slate-900 leading-snug line-clamp-2">
          <Link href={detailHref} onClick={handlePreviewClick} className="transition hover:text-indigo-700">
            {product.name}
          </Link>
        </h3>

        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">
          {product.shortDescription || product.description}
        </p>

        {product.priceLabel && (
          <p className="mt-3 text-base font-extrabold text-teal-700">{product.priceLabel}</p>
        )}

        <div className="mt-auto flex items-center gap-2.5 pt-4">
          <button
            type="button"
            onClick={() => !previewMode && onInquire?.(product)}
            className="btn-sheen inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            Inquire
          </button>
          <Link
            href={detailHref}
            onClick={handlePreviewClick}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700"
          >
            View
          </Link>
        </div>
      </div>
    </article>
  );
}
