"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Eye,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ProductCard } from "@/components/ProductCard";
import { ShareCatalogButton } from "@/components/admin/ShareCatalogButton";
import type { PublicProduct } from "@/lib/catalog-data";
import type { CardDesign, ProductSpecification } from "@/lib/validation";

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface EditorImage {
  id: string;
  fileId: string;
  url: string;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
}

interface ProductEditorProps {
  productId?: string;
}

export function ProductEditor({ productId }: ProductEditorProps) {
  const router = useRouter();
  const isEditing = Boolean(productId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [activeCardDesign, setActiveCardDesign] = useState<CardDesign>("CLASSIC");

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [sku, setSku] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [priceLabel, setPriceLabel] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [isFeatured, setIsFeatured] = useState(false);
  const [specifications, setSpecifications] = useState<ProductSpecification[]>([]);
  const [images, setImages] = useState<EditorImage[]>([]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [catRes, designRes] = await Promise.all([
          fetch("/api/admin/categories"),
          fetch("/api/admin/card-design"),
        ]);
        const catData = await catRes.json();
        const designData = await designRes.json();
        setCategories(catData.categories ?? []);
        if (designData.activeCardDesign) setActiveCardDesign(designData.activeCardDesign);

        if (productId) {
          const prodRes = await fetch(`/api/admin/products/${productId}`);
          const prodData = await prodRes.json();
          if (!prodRes.ok) throw new Error(prodData.error || "Product not found");
          const p = prodData.product;
          setName(p.name ?? "");
          setSlug(p.slug ?? "");
          setSku(p.sku ?? "");
          setCategoryId(p.categoryId ?? "");
          setPriceLabel(p.priceLabel ?? "");
          setShortDescription(p.shortDescription ?? "");
          setDescription(p.description ?? "");
          setStatus(p.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT");
          setIsFeatured(Boolean(p.isFeatured));
          setSpecifications(p.specifications ?? []);
          setImages(p.images ?? []);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load editor data.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [productId]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    const cleanSpecs = specifications.filter(
      (s) => s.label.trim().length > 0 && s.value.trim().length > 0
    );

    try {
      const payload = {
        name,
        slug,
        sku,
        categoryId: categoryId || null,
        priceLabel,
        shortDescription,
        description,
        status,
        isFeatured,
        specifications: cleanSpecs,
      };

      const res = await fetch(
        isEditing ? `/api/admin/products/${productId}` : "/api/admin/products",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save product.");
        return;
      }

      if (!isEditing && data.product?.id) {
        router.replace(`/admin/products/${data.product.id}/edit`);
        return;
      }

      setSlug(data.product?.slug ?? slug);
      setSavedMsg("Product saved successfully.");
    } catch {
      setError("Network error while saving product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleImageUpload(files: FileList | null) {
    if (!files || files.length === 0 || !productId) return;
    setUploadingImages(true);
    setError(null);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append("files", f));
      const res = await fetch(`/api/admin/products/${productId}/images`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Image upload failed.");
        return;
      }
      setImages((prev) => [...prev, ...(data.images ?? [])]);
    } catch {
      setError("Failed to upload images.");
    } finally {
      setUploadingImages(false);
    }
  }

  async function persistImageOrder(nextImages: EditorImage[], primaryId?: string) {
    if (!productId) return;
    const resolvedPrimary =
      primaryId ?? nextImages.find((i) => i.isPrimary)?.id ?? nextImages[0]?.id;

    const updated = nextImages.map((img, idx) => ({
      ...img,
      sortOrder: idx,
      isPrimary: img.id === resolvedPrimary,
    }));
    setImages(updated);

    const res = await fetch(`/api/admin/products/${productId}/images`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageIds: updated.map((i) => i.id),
        primaryImageId: resolvedPrimary,
      }),
    });
    if (!res.ok) {
      setError("Failed to save image order.");
    }
  }

  function moveImage(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const copy = [...images];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    persistImageOrder(copy);
  }

  async function handleDeleteImage(imageId: string) {
    if (!productId) return;
    const res = await fetch(
      `/api/admin/products/${productId}/images?imageId=${encodeURIComponent(imageId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      setError("Failed to remove image.");
      return;
    }
    const remaining = images.filter((i) => i.id !== imageId);
    if (remaining.length > 0 && !remaining.some((i) => i.isPrimary)) {
      remaining[0] = { ...remaining[0], isPrimary: true };
    }
    setImages(remaining);
  }

  const previewProduct: PublicProduct = {
    id: productId ?? "preview",
    name: name || "Untitled Product",
    slug: slug || "preview",
    sku,
    shortDescription,
    description: description || "Product description preview...",
    priceLabel,
    isFeatured,
    publishedAt: null,
    category: categories.find((c) => c.id === categoryId) ?? null,
    specifications: specifications.filter((s) => s.label.trim() && s.value.trim()),
    images: [...images]
      .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder)
      .map((img) => ({
        id: img.id,
        url: img.url,
        altText: img.altText || name,
        isPrimary: img.isPrimary,
        sortOrder: img.sortOrder,
      })),
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
        Loading product editor...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Products
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {isEditing ? "Edit Product" : "Create New Product"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEditing && status === "PUBLISHED" && slug && (
            <ShareCatalogButton path={`/products/${slug}`} variant="compact" />
          )}
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Eye className="h-4 w-4 text-teal-700" />
            Preview Before Publishing
          </button>
        </div>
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

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900">Product Information</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="block text-sm font-semibold text-slate-800">
                Product Name <span className="text-red-600">*</span>
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-slug" className="block text-sm font-semibold text-slate-800">
                URL Slug (auto-generated if blank)
              </label>
              <input
                id="prod-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                placeholder="e.g. lumenpro-24w-panel"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-sku" className="block text-sm font-semibold text-slate-800">
                SKU / Model Code
              </label>
              <input
                id="prod-sku"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-cat" className="block text-sm font-semibold text-slate-800">
                Category
              </label>
              <select
                id="prod-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-price" className="block text-sm font-semibold text-slate-800">
                Price Label (optional)
              </label>
              <input
                id="prod-price"
                type="text"
                placeholder="e.g. $45 / unit or Contact for quote"
                value={priceLabel}
                onChange={(e) => setPriceLabel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-short" className="block text-sm font-semibold text-slate-800">
                Short Card Summary
              </label>
              <input
                id="prod-short"
                type="text"
                maxLength={320}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-desc" className="block text-sm font-semibold text-slate-800">
                Full Description <span className="text-red-600">*</span>
              </label>
              <textarea
                id="prod-desc"
                required
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-status" className="block text-sm font-semibold text-slate-800">
                Visibility Status
              </label>
              <select
                id="prod-status"
                value={status}
                onChange={(e) => setStatus(e.target.value === "PUBLISHED" ? "PUBLISHED" : "DRAFT")}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="DRAFT">Draft (Hidden from public)</option>
                <option value="PUBLISHED">Published (Visible on catalog)</option>
              </select>
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700"
                />
                Feature this product on catalog
              </label>
            </div>
          </div>
        </div>

        {/* Specifications Builder */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Product Attributes &amp; Specifications</h2>
              <p className="text-xs text-slate-500">
                Add technical details such as Material, Wattage, Dimensions, or Warranty.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSpecifications((prev) => [...prev, { label: "", value: "" }])}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Attribute
            </button>
          </div>

          {specifications.length === 0 ? (
            <p className="text-xs text-slate-500">No specifications added yet.</p>
          ) : (
            <div className="space-y-2.5">
              {specifications.map((spec, idx) => (
                <div key={idx} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    placeholder="Attribute (e.g. Material)"
                    value={spec.label}
                    onChange={(e) => {
                      const next = [...specifications];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setSpecifications(next);
                    }}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Value (e.g. 304 Stainless Steel)"
                    value={spec.value}
                    onChange={(e) => {
                      const next = [...specifications];
                      next[idx] = { ...next[idx], value: e.target.value };
                      setSpecifications(next);
                    }}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    aria-label="Remove attribute"
                    onClick={() =>
                      setSpecifications((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-xl border border-slate-200 p-2 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving..." : isEditing ? "Save Changes" : "Save Product & Add Images"}
          </button>
        </div>
      </form>

      {/* Image Manager (after product is created) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Product Images</h2>
            <p className="text-xs text-slate-500">
              Upload PNG, JPEG, WebP, or GIF images (max 5 MB each). Reorder or select a primary cover image.
            </p>
          </div>
          {isEditing && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700">
              <Upload className="h-3.5 w-3.5" />
              {uploadingImages ? "Uploading..." : "Upload Images"}
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                disabled={uploadingImages}
                onChange={(e) => {
                  handleImageUpload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>

        {!isEditing ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
            Save the product details above first, then upload and arrange product images right here.
          </p>
        ) : images.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
            No images uploaded yet for this product.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {images.map((img, idx) => (
              <div
                key={img.id}
                className={`overflow-hidden rounded-xl border ${
                  img.isPrimary ? "border-teal-600 ring-2 ring-teal-200" : "border-slate-200"
                }`}
              >
                <div className="relative aspect-[4/3] bg-slate-100">
                  <img src={img.url} alt={img.altText || name} className="h-full w-full object-cover" />
                  {img.isPrimary && (
                    <span className="absolute left-2 top-2 rounded-full bg-teal-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      Primary
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1 bg-white p-2.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveImage(idx, -1)}
                      aria-label="Move image earlier"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      onClick={() => moveImage(idx, 1)}
                      aria-label="Move image later"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {!img.isPrimary && (
                      <button
                        type="button"
                        onClick={() => persistImageOrder(images, img.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Star className="h-3 w-3" />
                        Set Primary
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteImage(img.id)}
                      aria-label="Delete image"
                      className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Preview Modal */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Product Preview"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-slate-50 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Pre-Publish Product Preview</h2>
                <p className="text-xs text-slate-500">
                  Active Card Layout: <span className="font-mono">{activeCardDesign}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Catalog Card View
                </h3>
                <ProductCard product={previewProduct} design={activeCardDesign} previewMode />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Detail Summary
                </h3>
                <p className="text-lg font-bold text-slate-900">{previewProduct.name}</p>
                {previewProduct.priceLabel && (
                  <p className="mt-1 text-sm font-semibold text-teal-700">
                    {previewProduct.priceLabel}
                  </p>
                )}
                <p className="mt-3 whitespace-pre-line text-sm text-slate-700">
                  {previewProduct.description}
                </p>
                {previewProduct.specifications.length > 0 && (
                  <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-2 text-xs">
                    {previewProduct.specifications.map((s, idx) => (
                      <div key={idx} className="flex justify-between py-2">
                        <dt className="text-slate-500">{s.label}</dt>
                        <dd className="font-semibold text-slate-900">{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
