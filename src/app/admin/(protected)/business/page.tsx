"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Image as ImageIcon,
  Loader2,
  Save,
  Trash2,
  Upload,
} from "lucide-react";

interface BusinessData {
  businessName: string;
  tagline: string;
  description: string;
  logoUrl: string | null;
  businessCardUrl: string | null;
  businessCardMimeType: string | null;
  businessCardName: string | null;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  state: string;
  country: string;
  website: string;
  businessHours: string;
  socialLinks: {
    instagram: string;
    facebook: string;
    linkedin: string;
    youtube: string;
    x: string;
  };
}

const EMPTY_DATA: BusinessData = {
  businessName: "",
  tagline: "",
  description: "",
  logoUrl: null,
  businessCardUrl: null,
  businessCardMimeType: null,
  businessCardName: null,
  email: "",
  phone: "",
  whatsapp: "",
  address: "",
  city: "",
  state: "",
  country: "",
  website: "",
  businessHours: "",
  socialLinks: {
    instagram: "",
    facebook: "",
    linkedin: "",
    youtube: "",
    x: "",
  },
};

export default function AdminBusinessPage() {
  const [form, setForm] = useState<BusinessData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<"logo" | "businessCard" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function loadProfile() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/business");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load profile");
      const p = data.profile;
      setForm({
        businessName: p.businessName ?? "",
        tagline: p.tagline ?? "",
        description: p.description ?? "",
        logoUrl: p.logoUrl ?? null,
        businessCardUrl: p.businessCardUrl ?? null,
        businessCardMimeType: p.businessCardMimeType ?? null,
        businessCardName: p.businessCardName ?? null,
        email: p.email ?? "",
        phone: p.phone ?? "",
        whatsapp: p.whatsapp ?? "",
        address: p.address ?? "",
        city: p.city ?? "",
        state: p.state ?? "",
        country: p.country ?? "",
        website: p.website ?? "",
        businessHours: p.businessHours ?? "",
        socialLinks: {
          instagram: p.socialLinks?.instagram ?? "",
          facebook: p.socialLinks?.facebook ?? "",
          linkedin: p.socialLinks?.linkedin ?? "",
          youtube: p.socialLinks?.youtube ?? "",
          x: p.socialLinks?.x ?? "",
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load business profile.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfile();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    try {
      const res = await fetch("/api/admin/business", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save business profile.");
        return;
      }
      setSavedMsg("Business profile saved and updated on the public catalog.");
    } catch {
      setError("Network error while saving business profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAssetUpload(kind: "logo" | "businessCard", file: File) {
    setUploadingKind(kind);
    setError(null);
    setSavedMsg(null);

    try {
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("action", "upload");
      fd.append("file", file);

      const res = await fetch("/api/admin/business", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed");
        return;
      }

      if (kind === "logo") {
        setForm((prev) => ({ ...prev, logoUrl: data.url }));
      } else {
        setForm((prev) => ({
          ...prev,
          businessCardUrl: data.url,
          businessCardMimeType: data.mimeType,
          businessCardName: data.originalName,
        }));
      }
      setSavedMsg(kind === "logo" ? "Business logo updated." : "Business card updated.");
    } catch {
      setError("Failed to upload file.");
    } finally {
      setUploadingKind(null);
    }
  }

  async function handleAssetRemove(kind: "logo" | "businessCard") {
    setUploadingKind(kind);
    setError(null);
    setSavedMsg(null);

    try {
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("action", "remove");
      const res = await fetch("/api/admin/business", { method: "POST", body: fd });
      if (!res.ok) {
        setError("Failed to remove file.");
        return;
      }
      if (kind === "logo") {
        setForm((prev) => ({ ...prev, logoUrl: null }));
      } else {
        setForm((prev) => ({
          ...prev,
          businessCardUrl: null,
          businessCardMimeType: null,
          businessCardName: null,
        }));
      }
      setSavedMsg("File removed.");
    } finally {
      setUploadingKind(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
        Loading business profile...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Business Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure public company branding, logo, business card, contact details, and social links.
        </p>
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

      {/* Logo & Business Card Uploads */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ImageIcon className="h-4 w-4 text-teal-700" />
            Business Logo
          </h2>
          <p className="mt-1 text-xs text-slate-500">PNG, JPEG, WebP, or GIF (max 5 MB).</p>

          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              {form.logoUrl ? (
                <img src={form.logoUrl} alt="Current business logo" className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-7 w-7 text-slate-400" />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700">
                <Upload className="h-3.5 w-3.5" />
                {uploadingKind === "logo" ? "Uploading..." : "Upload Logo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  disabled={uploadingKind !== null}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAssetUpload("logo", f);
                    e.target.value = "";
                  }}
                />
              </label>
              {form.logoUrl && (
                <button
                  type="button"
                  onClick={() => handleAssetRemove("logo")}
                  disabled={uploadingKind !== null}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CreditCard className="h-4 w-4 text-teal-700" />
            Business Card Image / PDF
          </h2>
          <p className="mt-1 text-xs text-slate-500">PNG, JPEG, WebP, or PDF (max 10 MB).</p>

          <div className="mt-4 flex items-center gap-4">
            <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              {form.businessCardUrl ? (
                form.businessCardMimeType === "application/pdf" ? (
                  <a
                    href={form.businessCardUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 text-center text-[11px] font-semibold text-teal-700 underline"
                  >
                    PDF Card
                  </a>
                ) : (
                  <img
                    src={form.businessCardUrl}
                    alt="Business card preview"
                    className="h-full w-full object-cover"
                  />
                )
              ) : (
                <CreditCard className="h-7 w-7 text-slate-400" />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700">
                <Upload className="h-3.5 w-3.5" />
                {uploadingKind === "businessCard" ? "Uploading..." : "Upload Card"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="hidden"
                  disabled={uploadingKind !== null}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAssetUpload("businessCard", f);
                    e.target.value = "";
                  }}
                />
              </label>
              {form.businessCardUrl && (
                <button
                  type="button"
                  onClick={() => handleAssetRemove("businessCard")}
                  disabled={uploadingKind !== null}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Text Fields Form */}
      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="bp-name" className="block text-sm font-semibold text-slate-800">
              Business Name <span className="text-red-600">*</span>
            </label>
            <input
              id="bp-name"
              type="text"
              required
              placeholder="Enter your business or store name"
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="bp-tagline" className="block text-sm font-semibold text-slate-800">
              Tagline
            </label>
            <input
              id="bp-tagline"
              type="text"
              placeholder="Short tagline shown under your business name"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="bp-desc" className="block text-sm font-semibold text-slate-800">
              Business Description <span className="text-red-600">*</span>
            </label>
            <textarea
              id="bp-desc"
              required
              rows={4}
              placeholder="Describe what your business offers..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="bp-email" className="block text-sm font-semibold text-slate-800">
              Public Contact Email
            </label>
            <input
              id="bp-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="bp-phone" className="block text-sm font-semibold text-slate-800">
              Phone Number
            </label>
            <input
              id="bp-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="bp-whatsapp" className="block text-sm font-semibold text-slate-800">
              WhatsApp Number
            </label>
            <input
              id="bp-whatsapp"
              type="tel"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="bp-website" className="block text-sm font-semibold text-slate-800">
              Website URL
            </label>
            <input
              id="bp-website"
              type="url"
              placeholder="https://example.com"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="bp-address" className="block text-sm font-semibold text-slate-800">
              Street Address
            </label>
            <input
              id="bp-address"
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="bp-city" className="block text-sm font-semibold text-slate-800">
              City
            </label>
            <input
              id="bp-city"
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bp-state" className="block text-sm font-semibold text-slate-800">
                State
              </label>
              <input
                id="bp-state"
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="bp-country" className="block text-sm font-semibold text-slate-800">
                Country
              </label>
              <input
                id="bp-country"
                type="text"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="bp-hours" className="block text-sm font-semibold text-slate-800">
              Business Hours
            </label>
            <input
              id="bp-hours"
              type="text"
              placeholder="Mon - Sat: 9:00 AM - 6:00 PM"
              value={form.businessHours}
              onChange={(e) => setForm({ ...form, businessHours: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <h3 className="text-sm font-bold text-slate-900">Social Media Links</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Enter full URLs starting with https:// or http://. Leave blank to hide.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(["instagram", "facebook", "linkedin", "youtube", "x"] as const).map((key) => (
              <div key={key}>
                <label
                  htmlFor={`social-${key}`}
                  className="block text-xs font-semibold capitalize text-slate-700"
                >
                  {key === "x" ? "X (Twitter)" : key}
                </label>
                <input
                  id={`social-${key}`}
                  type="url"
                  placeholder={`https://${key}.com/...`}
                  value={form.socialLinks[key]}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      socialLinks: { ...form.socialLinks, [key]: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving..." : "Save Business Profile"}
          </button>
        </div>
      </form>
    </div>
  );
}
