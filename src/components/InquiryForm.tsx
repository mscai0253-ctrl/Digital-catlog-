"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import type { InquirySource } from "@/lib/validation";

interface InquiryProductOption {
  id: string;
  name: string;
}

interface InquiryFormProps {
  selectedProduct?: InquiryProductOption | null;
  availableProducts?: InquiryProductOption[];
  source: InquirySource;
  onSuccess?: () => void;
}

export function InquiryForm({
  selectedProduct,
  availableProducts = [],
  source,
  onSuccess,
}: InquiryFormProps) {
  const [productId, setProductId] = useState<string>(selectedProduct?.id ?? "");
  const [visitorName, setVisitorName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [place, setPlace] = useState("");
  const [message, setMessage] = useState("");
  const [companyFax, setCompanyFax] = useState(""); // Honeypot
  const [formLoadedAt] = useState(() => Date.now());

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    referenceId: string;
    productName: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct ? selectedProduct.id : productId || null,
          visitorName,
          mobileNumber,
          place,
          message,
          source,
          companyFax,
          formLoadedAt,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to submit your inquiry.");
        return;
      }

      setConfirmation({
        referenceId: data.referenceId,
        productName: data.productName,
      });
      setVisitorName("");
      setMobileNumber("");
      setPlace("");
      setMessage("");
      onSuccess?.();
    } catch {
      setError("Network error while sending your inquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <div
        role="status"
        className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" aria-hidden="true" />
          <div>
            <h4 className="font-bold text-emerald-900">Inquiry received</h4>
            <p className="mt-1 text-sm text-emerald-800">
              Thank you! Your inquiry about <strong>{confirmation.productName}</strong> has been
              recorded (Reference: <span className="font-mono font-semibold">#{confirmation.referenceId}</span>).
              Our team will contact you shortly.
            </p>
            <button
              type="button"
              onClick={() => setConfirmation(null)}
              className="mt-3 text-sm font-semibold text-emerald-800 underline underline-offset-4 hover:text-emerald-950"
            >
              Send another inquiry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Selected Product */}
      <div>
        <label htmlFor="inq-product" className="block text-sm font-semibold text-slate-800">
          Selected Product
        </label>
        {selectedProduct ? (
          <input
            id="inq-product"
            type="text"
            readOnly
            value={selectedProduct.name}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-medium text-slate-800"
          />
        ) : (
          <select
            id="inq-product"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            <option value="">General Business Inquiry</option>
            {availableProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Honeypot anti-bot field (hidden from users and screen readers) */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="inq-company-fax">Company Fax</label>
        <input
          id="inq-company-fax"
          name="companyFax"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={companyFax}
          onChange={(e) => setCompanyFax(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="inq-name" className="block text-sm font-semibold text-slate-800">
            Your Name <span className="text-red-600">*</span>
          </label>
          <input
            id="inq-name"
            type="text"
            required
            maxLength={100}
            value={visitorName}
            onChange={(e) => setVisitorName(e.target.value)}
            placeholder="e.g. Priya Sharma"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="inq-mobile" className="block text-sm font-semibold text-slate-800">
            Mobile Number <span className="text-red-600">*</span>
          </label>
          <input
            id="inq-mobile"
            type="tel"
            required
            maxLength={25}
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            placeholder="e.g. +1 555 019 2834"
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="inq-place" className="block text-sm font-semibold text-slate-800">
          Place / City <span className="text-red-600">*</span>
        </label>
        <input
          id="inq-place"
          type="text"
          required
          maxLength={120}
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          placeholder="e.g. Austin, TX"
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="inq-message" className="block text-sm font-semibold text-slate-800">
          Query Message <span className="text-red-600">*</span>
        </label>
        <textarea
          id="inq-message"
          required
          rows={3}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us the quantity, specifications, or delivery details you need..."
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Sending inquiry...
          </>
        ) : (
          <>
            <Send className="h-4 w-4" aria-hidden="true" />
            Submit Product Inquiry
          </>
        )}
      </button>
    </form>
  );
}
