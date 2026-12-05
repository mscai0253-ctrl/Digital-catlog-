"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, MessageSquare, Store, X } from "lucide-react";
import type { PublicBusinessProfile } from "@/lib/catalog-data";

interface PublicHeaderProps {
  business: PublicBusinessProfile;
  onGeneralInquire?: () => void;
}

export function PublicHeader({ business, onGeneralInquire }: PublicHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const displayName = business.businessName.trim() || "Digital Product Catalog";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-lg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-indigo-600 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="group flex min-w-0 items-center gap-3">
          {business.logoUrl ? (
            <img
              src={business.logoUrl}
              alt={`${displayName} logo`}
              className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover bg-white shadow-xs transition group-hover:scale-105"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-teal-600 text-white shadow-sm transition group-hover:scale-105">
              <Store className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            <span className="block truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
              {displayName}
            </span>
            {business.tagline && (
              <span className="hidden truncate text-xs text-slate-500 sm:block">
                {business.tagline}
              </span>
            )}
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          <Link
            href="/#catalog"
            className="text-sm font-semibold text-slate-700 transition hover:text-indigo-600"
          >
            Catalog
          </Link>
          <Link
            href="/#price-list"
            className="text-sm font-semibold text-slate-700 transition hover:text-indigo-600"
          >
            Price List
          </Link>
          <Link
            href="/#contact"
            className="text-sm font-semibold text-slate-700 transition hover:text-indigo-600"
          >
            Contact
          </Link>
          {onGeneralInquire ? (
            <button
              type="button"
              onClick={onGeneralInquire}
              className="btn-sheen inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              Inquire
            </button>
          ) : (
            <Link
              href="/#contact"
              className="btn-sheen inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700"
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              Contact Us
            </Link>
          )}
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-700 transition hover:bg-slate-50 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="animate-fade-in-up border-t border-slate-200 bg-white px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-2">
            <Link
              href="/#catalog"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
            >
              Catalog
            </Link>
            <Link
              href="/#price-list"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
            >
              Price List
            </Link>
            <Link
              href="/#contact"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
            >
              Contact
            </Link>
            {onGeneralInquire && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onGeneralInquire();
                }}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Send Inquiry
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
