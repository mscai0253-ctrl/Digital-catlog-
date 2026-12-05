"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

interface ShareCatalogButtonProps {
  path?: string;
  label?: string;
  variant?: "sidebar" | "card" | "compact";
}

export function ShareCatalogButton({
  path = "/",
  label = "Share Public Catalog Link",
  variant = "card",
}: ShareCatalogButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const url = `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  }

  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={handleCopy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-indigo-500 hover:to-teal-500"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
        {copied ? "Public Link Copied!" : label}
      </button>
    );
  }

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={handleCopy}
        title="Copy public product link"
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
        {copied ? "Copied" : "Share"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="btn-sheen inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700"
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? "Public Link Copied!" : label}
    </button>
  );
}
