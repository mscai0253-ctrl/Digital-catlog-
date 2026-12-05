"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Expand, Package, X } from "lucide-react";
import type { PublicProductImage } from "@/lib/catalog-data";

export function ProductGallery({
  images,
  productName,
}: {
  images: PublicProductImage[];
  productName: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-slate-400">
        <div className="text-center">
          <Package className="mx-auto h-14 w-14" aria-hidden="true" />
          <p className="mt-2 text-sm text-slate-500">No product image available</p>
        </div>
      </div>
    );
  }

  const current = images[activeIndex] ?? images[0];

  function prev() {
    setActiveIndex((i) => (i - 1 + images.length) % images.length);
  }

  function next() {
    setActiveIndex((i) => (i + 1) % images.length);
  }

  return (
    <div>
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <img
          src={current.url}
          alt={current.altText || productName}
          className="h-full w-full object-cover"
        />

        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label="Zoom product image"
          className="absolute right-3 top-3 rounded-xl bg-slate-900/75 p-2 text-white backdrop-blur-xs transition hover:bg-slate-900"
        >
          <Expand className="h-4 w-4" />
        </button>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-slate-800 shadow-md transition hover:bg-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-slate-800 shadow-md transition hover:bg-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View image ${idx + 1}`}
              aria-current={idx === activeIndex ? "true" : undefined}
              className={`relative h-18 w-22 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                idx === activeIndex
                  ? "border-teal-700 ring-2 ring-teal-200"
                  : "border-slate-200 opacity-75 hover:opacity-100"
              }`}
            >
              <img src={img.url} alt={img.altText || productName} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Product image zoom"
          onClick={() => setZoomOpen(false)}
        >
          <div className="relative max-h-[90vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom"
              className="absolute right-3 top-3 rounded-full bg-slate-900/80 p-2 text-white hover:bg-slate-900"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={current.url}
              alt={current.altText || productName}
              className="max-h-[85vh] rounded-2xl object-contain bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
