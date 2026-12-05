"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { InquiryModal } from "@/components/InquiryModal";
import { ProductCard } from "@/components/ProductCard";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicHeader } from "@/components/PublicHeader";
import type {
  PublicBusinessProfile,
  PublicCategory,
  PublicPriceList,
  PublicProduct,
} from "@/lib/catalog-data";
import { formatBytes, formatDate } from "@/lib/format";
import { sanitizeTelHref } from "@/lib/validation";

interface PublicCatalogClientProps {
  initialBusiness: PublicBusinessProfile;
  initialCategories: PublicCategory[];
  initialProducts: PublicProduct[];
  initialPriceList: PublicPriceList | null;
}

export function PublicCatalogClient({
  initialBusiness,
  initialCategories,
  initialProducts,
  initialPriceList,
}: PublicCatalogClientProps) {
  const [business] = useState(initialBusiness);
  const [categories] = useState(initialCategories);
  const [products, setProducts] = useState(initialProducts);
  const [priceList] = useState(initialPriceList);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sort, setSort] = useState("featured");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFirstRender = useRef(true);

  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiryProduct, setInquiryProduct] = useState<PublicProduct | null>(null);
  const [businessCardOpen, setBusinessCardOpen] = useState(false);

  const displayName = business.businessName.trim() || "Digital Product Catalog";
  const displayDescription =
    business.description.trim() ||
    "Browse published products, review full details, download the latest price list, and submit product inquiries.";

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  async function fetchProducts(q: string, category: string, sortBy: string) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (category) params.set("category", category);
      if (sortBy) params.set("sort", sortBy);

      const res = await fetch(`/api/public/catalog?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error("Could not load products");
      }
      const data = await res.json();
      setProducts(data.products ?? []);
    } catch {
      setError("We couldn't refresh the catalog right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    fetchProducts(debouncedQuery, selectedCategory, sort);
  }, [debouncedQuery, selectedCategory, sort]);

  function openProductInquiry(product: PublicProduct) {
    setInquiryProduct(product);
    setInquiryOpen(true);
  }

  function openGeneralInquiry() {
    setInquiryProduct(null);
    setInquiryOpen(true);
  }

  const socialEntries = Object.entries(business.socialLinks || {}).filter(
    ([, url]) => Boolean(url && url.trim())
  );

  const fullLocation = [business.address, business.city, business.state, business.country]
    .filter(Boolean)
    .join(", ");

  const phoneHref = sanitizeTelHref(business.phone);
  const whatsappDigits = business.whatsapp.replace(/\D/g, "");
  const hasQuickCardInfo =
    Boolean(business.logoUrl || fullLocation || business.phone || business.email || business.businessHours || business.businessCardUrl);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicHeader business={business} onGeneralInquire={openGeneralInquiry} />

      <main id="main-content" className="flex-1">
        {/* Hero / Business Overview */}
        <section className="relative overflow-hidden border-b border-slate-800/80 bg-[#0B1120] text-white">
          {/* Ambient Animated Gradient Orbs */}
          <div
            aria-hidden="true"
            className="animate-float-slow pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="animate-float-slow pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-teal-500/20 blur-3xl"
            style={{ animationDelay: "2.5s" }}
          />

          <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="animate-fade-in-up max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-1 text-xs font-semibold text-indigo-200 backdrop-blur-xs">
                  <Sparkles className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
                  Digital Product Catalog
                </div>

                <h1 className="mt-4 bg-gradient-to-r from-white via-slate-100 to-teal-200 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent sm:text-4xl lg:text-5xl">
                  {displayName}
                </h1>

                {business.tagline && (
                  <p className="mt-3 text-lg font-medium text-teal-300">{business.tagline}</p>
                )}

                <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                  {displayDescription}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href="#catalog"
                    className="btn-sheen inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-500 to-teal-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-950/40 transition hover:from-indigo-400 hover:to-teal-400"
                  >
                    Browse Products
                  </a>
                  {priceList && (
                    <a
                      href={priceList.downloadUrl}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-600/80 bg-white/5 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:border-teal-400/60 hover:bg-white/10"
                    >
                      <Download className="h-4 w-4 text-teal-300" aria-hidden="true" />
                      Download Price List
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={openGeneralInquiry}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-400/40 px-5 py-3 text-sm font-semibold text-indigo-100 transition hover:bg-indigo-500/20"
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    Send Inquiry
                  </button>
                </div>

                {socialEntries.length > 0 && (
                  <div className="mt-6 flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Connect:
                    </span>
                    {socialEntries.map(([platform, url]) => (
                      <a
                        key={platform}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium capitalize text-slate-100 transition hover:border-teal-400/40 hover:bg-white/15"
                      >
                        {platform === "x" ? "X" : platform}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Business Quick Card */}
              {hasQuickCardInfo && (
                <div
                  className="animate-fade-in-up w-full max-w-sm rounded-3xl border border-white/15 bg-white/10 p-6 shadow-2xl backdrop-blur-md"
                  style={{ animationDelay: "120ms" }}
                >
                  <div className="flex items-center gap-3.5">
                    {business.logoUrl && (
                      <img
                        src={business.logoUrl}
                        alt={`${displayName} logo`}
                        className="h-14 w-14 rounded-2xl bg-white object-cover p-0.5 shadow-sm"
                      />
                    )}
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-white">Business Information</h2>
                      {fullLocation && (
                        <p className="mt-0.5 text-xs text-slate-300 line-clamp-2">{fullLocation}</p>
                      )}
                    </div>
                  </div>

                  <dl className="mt-4 space-y-2.5 text-xs text-slate-200">
                    {business.phone && (
                      <div className="flex items-center gap-2.5">
                        <Phone className="h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
                        <a href={phoneHref} className="hover:underline">
                          {business.phone}
                        </a>
                      </div>
                    )}
                    {business.email && (
                      <div className="flex items-center gap-2.5">
                        <Mail className="h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
                        <a href={`mailto:${business.email}`} className="truncate hover:underline">
                          {business.email}
                        </a>
                      </div>
                    )}
                    {business.businessHours && (
                      <div className="flex items-center gap-2.5">
                        <Clock className="h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
                        <span>{business.businessHours}</span>
                      </div>
                    )}
                  </dl>

                  {business.businessCardUrl && (
                    <div className="mt-4 border-t border-white/15 pt-3">
                      {business.businessCardMimeType === "application/pdf" ? (
                        <a
                          href={business.businessCardUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
                        >
                          <CreditCard className="h-4 w-4" aria-hidden="true" />
                          View Digital Business Card (PDF)
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setBusinessCardOpen(true)}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
                        >
                          <CreditCard className="h-4 w-4" aria-hidden="true" />
                          View Business Card
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Catalog Section */}
        <section id="catalog" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Product Catalog
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Search by product name, SKU, category, or technical specifications.
              </p>
            </div>
            <p className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-bold text-indigo-700">
              {loading
                ? "Refreshing..."
                : `${products.length} published product${products.length === 1 ? "" : "s"}`}
            </p>
          </div>

          {/* Search & Filters */}
          <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search products"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search products, SKU, specifications..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:outline-none"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                <select
                  aria-label="Sort products"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="w-full sm:w-44 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none"
                >
                  <option value="featured">Featured First</option>
                  <option value="newest">Newest Arrivals</option>
                  <option value="name_asc">Name: A to Z</option>
                </select>
              </div>
            </div>

            {categories.length > 0 && (
              <div
                role="group"
                aria-label="Filter by category"
                className="flex flex-wrap items-center gap-2 pt-1"
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategory("")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedCategory === ""
                      ? "bg-gradient-to-r from-indigo-600 to-teal-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      selectedCategory === cat.slug
                        ? "bg-gradient-to-r from-indigo-600 to-teal-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {cat.name} ({cat.productCount})
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Grid / States */}
          <div className="mt-7">
            {error ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-6 py-12 text-center"
              >
                <AlertCircle className="h-10 w-10 text-red-600" aria-hidden="true" />
                <h3 className="mt-3 text-base font-bold text-red-950">Unable to load products</h3>
                <p className="mt-1 text-sm text-red-800">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchProducts(debouncedQuery, selectedCategory, sort)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Try Again
                </button>
              </div>
            ) : loading ? (
              <div
                aria-busy="true"
                aria-label="Loading products"
                className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
              >
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-80 animate-pulse rounded-3xl border border-slate-200 bg-white p-4"
                  >
                    <div className="h-44 rounded-2xl bg-slate-200" />
                    <div className="mt-4 h-4 w-2/3 rounded bg-slate-200" />
                    <div className="mt-2 h-3 w-full rounded bg-slate-100" />
                    <div className="mt-6 h-9 rounded-xl bg-slate-200" />
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="animate-fade-in-up flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Package className="h-7 w-7" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  {debouncedQuery || selectedCategory
                    ? "No matching products found"
                    : "No products published yet"}
                </h3>
                <p className="mt-1.5 max-w-md text-sm text-slate-600">
                  {debouncedQuery || selectedCategory
                    ? "Try clearing your search term or selecting a different category."
                    : "New products added and published to this catalog will appear here automatically."}
                </p>
                {(debouncedQuery || selectedCategory) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setDebouncedQuery("");
                      setSelectedCategory("");
                    }}
                    className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-600"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div
                className={
                  business.activeCardDesign === "COMPACT"
                    ? "grid grid-cols-1 gap-4 lg:grid-cols-2"
                    : "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
                }
              >
                {products.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    design={business.activeCardDesign}
                    onInquire={openProductInquiry}
                    index={idx}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Price List Section */}
        <section id="price-list" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-6 rounded-3xl border border-indigo-200/70 bg-gradient-to-r from-indigo-50/80 via-white to-teal-50/80 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between shadow-sm">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-600 text-white shadow-sm">
                  <FileText className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                    Official Price List
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
                    {priceList ? priceList.title : "Price List PDF"}
                  </h2>
                  {priceList ? (
                    <p className="mt-1.5 text-sm text-slate-600">
                      File: <span className="font-medium text-slate-900">{priceList.originalName}</span>{" "}
                      ({formatBytes(priceList.sizeBytes)})
                      {priceList.versionLabel ? ` • ${priceList.versionLabel}` : ""}
                      {" • "}Updated {formatDate(priceList.uploadedAt)}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-sm text-slate-600">
                      No price-list PDF has been published yet. Send an inquiry if you would like pricing details.
                    </p>
                  )}
                </div>
              </div>

              {priceList ? (
                <a
                  href={priceList.downloadUrl}
                  className="btn-sheen inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download Price List (PDF)
                </a>
              ) : (
                <button
                  type="button"
                  onClick={openGeneralInquiry}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                >
                  Request Pricing
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Contact & Business Details Section */}
        <section id="contact" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <h2 className="text-2xl font-extrabold text-slate-900">
                Contact {business.businessName.trim() || "Us"}
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Reach out for product availability, bulk pricing, or custom inquiries.
              </p>

              {(business.phone || business.email || fullLocation || business.businessHours) ? (
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {business.phone && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                        <Phone className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                        Phone
                      </div>
                      <a
                        href={phoneHref}
                        className="mt-2 block text-base font-bold text-slate-900 hover:text-indigo-700"
                      >
                        {business.phone}
                      </a>
                    </div>
                  )}

                  {business.email && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                        <Mail className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                        Email
                      </div>
                      <a
                        href={`mailto:${business.email}`}
                        className="mt-2 block truncate text-base font-bold text-slate-900 hover:text-indigo-700"
                      >
                        {business.email}
                      </a>
                    </div>
                  )}

                  {fullLocation && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                        <MapPin className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                        Address
                      </div>
                      <p className="mt-2 text-sm font-medium text-slate-800">{fullLocation}</p>
                    </div>
                  )}

                  {business.businessHours && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                        <Clock className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                        Business Hours
                      </div>
                      <p className="mt-2 text-sm font-medium text-slate-800">
                        {business.businessHours}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-white p-5 text-sm text-slate-500">
                  Contact details will appear here once configured. Use the inquiry form to send us a message directly.
                </p>
              )}

              {(business.website || whatsappDigits) && (
                <div className="mt-4 flex flex-wrap gap-3">
                  {business.website && (
                    <a
                      href={business.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      <Globe className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                      Visit Website
                    </a>
                  )}
                  {whatsappDigits && (
                    <a
                      href={`https://wa.me/${whatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      <MessageSquare className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      WhatsApp: {business.whatsapp}
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-indigo-200/70 bg-gradient-to-br from-white to-indigo-50/40 p-6 shadow-sm">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Have a question?</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Submit a product or general inquiry and our team will call or message you back.
                </p>
              </div>
              <button
                type="button"
                onClick={openGeneralInquiry}
                className="btn-sheen mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Open Inquiry Form
              </button>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter business={business} />

      <InquiryModal
        open={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        selectedProduct={inquiryProduct}
        availableProducts={products}
      />

      {/* Business Card Image Preview Modal */}
      {businessCardOpen && business.businessCardUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Business Card"
          onClick={() => setBusinessCardOpen(false)}
        >
          <div
            className="animate-modal-pop relative max-w-xl rounded-2xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {displayName} — Business Card
              </h3>
              <button
                type="button"
                onClick={() => setBusinessCardOpen(false)}
                aria-label="Close business card"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={business.businessCardUrl}
              alt={`${displayName} business card`}
              className="max-h-[70vh] w-full rounded-xl object-contain bg-slate-50"
            />
          </div>
        </div>
      )}
    </div>
  );
}
