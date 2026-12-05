"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, FileText, Loader2, Upload } from "lucide-react";
import { formatBytes, formatDateTime } from "@/lib/format";

interface CurrentPriceList {
  id: string;
  title: string;
  versionLabel: string;
  originalName: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
  previewUrl: string;
  publicDownloadUrl: string;
}

interface HistoryItem {
  id: string;
  title: string;
  versionLabel: string;
  originalName: string;
  sizeBytes: number;
  isCurrent: boolean;
  uploadedAt: string;
  uploadedBy: string;
}

export default function AdminPriceListPage() {
  const [current, setCurrent] = useState<CurrentPriceList | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [versionLabel, setVersionLabel] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function loadPriceLists() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/price-list");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load price list");
      setCurrent(data.current ?? null);
      setHistory(data.history ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load price lists.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPriceLists();
  }, []);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please choose a PDF file to upload.");
      return;
    }

    setUploading(true);
    setError(null);
    setSavedMsg(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title);
      fd.append("versionLabel", versionLabel);

      const res = await fetch("/api/admin/price-list", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to upload PDF.");
        return;
      }

      setTitle("");
      setVersionLabel("");
      setFile(null);
      setSavedMsg("New price-list PDF published successfully.");
      await loadPriceLists();
    } catch {
      setError("Network error while uploading PDF.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Price-List PDF Management</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload or replace the active PDF price list. Only the currently published PDF is downloadable by the public.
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

      {/* Current Active PDF */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">Currently Published Price List</h2>
        {loading ? (
          <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading...
          </div>
        ) : current ? (
          <div className="mt-4 flex flex-col gap-4 rounded-xl border border-teal-200 bg-teal-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <FileText className="mt-0.5 h-6 w-6 shrink-0 text-teal-700" />
              <div>
                <p className="font-bold text-slate-900">
                  {current.title}{" "}
                  {current.versionLabel && (
                    <span className="ml-1 rounded-md bg-teal-700 px-2 py-0.5 text-xs text-white">
                      {current.versionLabel}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {current.originalName} ({formatBytes(current.sizeBytes)}) • Uploaded{" "}
                  {formatDateTime(current.uploadedAt)} by {current.uploadedBy}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={current.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Preview
              </a>
              <a
                href={current.publicDownloadUrl}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </a>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">No price-list PDF has been uploaded yet.</p>
        )}
      </div>

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h2 className="text-base font-bold text-slate-900">Upload &amp; Replace Price List</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pl-title" className="block text-sm font-semibold text-slate-800">
              Display Title
            </label>
            <input
              id="pl-title"
              type="text"
              placeholder="e.g. 2026 Wholesale Price List"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pl-version" className="block text-sm font-semibold text-slate-800">
              Version / Edition Label
            </label>
            <input
              id="pl-version"
              type="text"
              placeholder="e.g. Q2 2026"
              value={versionLabel}
              onChange={(e) => setVersionLabel(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pl-file" className="block text-sm font-semibold text-slate-800">
            PDF File (max 20 MB) <span className="text-red-600">*</span>
          </label>
          <input
            id="pl-file"
            type="file"
            accept="application/pdf,.pdf"
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
          />
        </div>

        <button
          type="submit"
          disabled={uploading}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploading ? "Uploading PDF..." : "Publish New Price List"}
        </button>
      </form>

      {/* History */}
      {history.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Upload History</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Title</th>
                  <th className="py-2 pr-4">File</th>
                  <th className="py-2 pr-4">Size</th>
                  <th className="py-2 pr-4">Uploaded</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {item.title} {item.versionLabel ? `(${item.versionLabel})` : ""}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{item.originalName}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{formatBytes(item.sizeBytes)}</td>
                    <td className="py-2.5 pr-4 text-slate-500">{formatDateTime(item.uploadedAt)}</td>
                    <td className="py-2.5">
                      {item.isCurrent ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                          Current Public
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          Archived
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
