"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { InquiryForm } from "@/components/InquiryForm";
import type { PublicProduct } from "@/lib/catalog-data";

interface InquiryModalProps {
  open: boolean;
  onClose: () => void;
  selectedProduct: PublicProduct | null;
  availableProducts: PublicProduct[];
}

export function InquiryModal({
  open,
  onClose,
  selectedProduct,
  availableProducts,
}: InquiryModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inquiry-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="inquiry-modal-title" className="text-lg font-bold text-slate-900">
              {selectedProduct ? "Product Inquiry" : "Send Us an Inquiry"}
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Share your contact details and question. Your details stay private with our sales team.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inquiry dialog"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          <InquiryForm
            selectedProduct={
              selectedProduct ? { id: selectedProduct.id, name: selectedProduct.name } : null
            }
            availableProducts={availableProducts.map((p) => ({ id: p.id, name: p.name }))}
            source={selectedProduct ? "CARD" : "GENERAL"}
          />
        </div>
      </div>
    </div>
  );
}
