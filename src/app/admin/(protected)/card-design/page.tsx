"use client";

import { useEffect, useState } from "react";
import { Check, CheckCircle2, Loader2, Save } from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import type { PublicProduct } from "@/lib/catalog-data";
import type { CardDesign } from "@/lib/validation";

const DESIGN_OPTIONS: Array<{
  id: CardDesign;
  name: string;
  description: string;
}> = [
  {
    id: "CLASSIC",
    name: "Classic Grid Card",
    description: "Balanced 4:3 image, category pill, short summary, price, and dual action buttons.",
  },
  {
    id: "MINIMAL",
    name: "Minimal Gallery Card",
    description: "Clean square visual focus with refined typography and understated actions.",
  },
  {
    id: "SHOWCASE",
    name: "Specification Showcase Card",
    description: "Highlights top 3 technical attributes right on the card for spec-driven buyers.",
  },
  {
    id: "COMPACT",
    name: "Compact Horizontal Row",
    description: "Dense mobile-friendly horizontal layout ideal for wholesale and large SKU catalogs.",
  },
];

const SAMPLE_PREVIEW_PRODUCT: PublicProduct = {
  id: "sample",
  name: "Sample Catalog Product",
  slug: "sample-product",
  sku: "SKU-001",
  shortDescription: "Example product summary previewing how your catalog cards look to visitors.",
  description: "Example product description.",
  priceLabel: "Request Quote",
  isFeatured: true,
  publishedAt: null,
  category: { id: "cat", name: "Category", slug: "category" },
  specifications: [
    { label: "Attribute 1", value: "Value A" },
    { label: "Attribute 2", value: "Value B" },
    { label: "Warranty", value: "Standard" },
  ],
  images: [],
};

export default function AdminCardDesignPage() {
  const [selected, setSelected] = useState<CardDesign>("CLASSIC");
  const [previewProduct, setPreviewProduct] = useState<PublicProduct>(SAMPLE_PREVIEW_PRODUCT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const [designRes, prodRes] = await Promise.all([
          fetch("/api/admin/card-design"),
          fetch("/api/admin/products"),
        ]);
        const designData = await designRes.json();
        if (designData.activeCardDesign) {
          setSelected(designData.activeCardDesign);
        }
        const prodData = await prodRes.json();
        const firstProd = prodData.products?.[0];
        if (firstProd) {
          setPreviewProduct({
            id: firstProd.id,
            name: firstProd.name,
            slug: firstProd.slug,
            sku: firstProd.sku,
            shortDescription: firstProd.shortDescription,
            description: firstProd.description,
            priceLabel: firstProd.priceLabel,
            isFeatured: firstProd.isFeatured,
            publishedAt: firstProd.publishedAt,
            category: firstProd.category,
            specifications: firstProd.specifications ?? [],
            images: (firstProd.images ?? []).map((img: { id: string; url: string; altText: string; isPrimary: boolean; sortOrder: number }) => ({
              id: img.id,
              url: img.url,
              altText: img.altText || firstProd.name,
              isPrimary: img.isPrimary,
              sortOrder: img.sortOrder,
            })),
          });
        }
      } catch {
        setError("Unable to load card design settings.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/admin/card-design", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeCardDesign: selected }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save card design.");
        return;
      }
      setSavedMsg(`Active public catalog card layout updated to ${selected}.`);
    } catch {
      setError("Network error while saving card design.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
        Loading card designs...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Product Card Design</h1>
          <p className="mt-1 text-sm text-slate-600">
            Choose the layout applied across the public catalog. Visitors cannot change this setting.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Applying..." : "Apply Selected Design"}
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}
      {savedMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-700" />
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          {DESIGN_OPTIONS.map((option) => {
            const active = selected === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setSelected(option.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-teal-600 bg-teal-50/70 ring-2 ring-teal-200"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{option.name}</span>
                  {active && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      <Check className="h-3 w-3" /> Selected
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{option.description}</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Live Preview — {DESIGN_OPTIONS.find((d) => d.id === selected)?.name}
            </h2>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">
              {selected}
            </span>
          </div>

          <div className={selected === "COMPACT" ? "max-w-xl" : "max-w-sm mx-auto"}>
            <ProductCard product={previewProduct} design={selected} previewMode />
          </div>
        </div>
      </div>
    </div>
  );
}
