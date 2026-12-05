"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Inbox,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Phone,
  Search,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { sanitizeTelHref } from "@/lib/validation";

interface InquiryNoteItem {
  id: string;
  note: string;
  authorName: string;
  createdAt: string;
}

interface InquiryItem {
  id: string;
  productId: string | null;
  productSlug: string | null;
  productName: string;
  visitorName: string;
  mobileNumber: string;
  place: string;
  message: string;
  status: "NEW" | "IN_PROGRESS" | "RESOLVED";
  source: string;
  createdAt: string;
  updatedAt: string;
  notes: InquiryNoteItem[];
}

function getStatusLabel(status: InquiryItem["status"]): string {
  if (status === "IN_PROGRESS") return "PENDING";
  return status;
}

export default function AdminInquiriesPage() {
  const [items, setItems] = useState<InquiryItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [counts, setCounts] = useState({
    ALL: 0,
    NEW: 0,
    PENDING: 0,
    IN_PROGRESS: 0,
    RESOLVED: 0,
  });
  const [products, setProducts] = useState<Array<{ id: string; name: string }>>([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 15, total: 0, totalPages: 1 });

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [dateRange, setDateRange] = useState("all");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function loadInquiries(targetPage = page) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (productFilter) params.set("productId", productFilter);
      if (dateRange) params.set("dateRange", dateRange);
      params.set("page", String(targetPage));

      const res = await fetch(`/api/admin/inquiries?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load inquiries");

      setItems(data.items ?? []);
      setCounts(
        data.counts ?? { ALL: 0, NEW: 0, PENDING: 0, IN_PROGRESS: 0, RESOLVED: 0 }
      );
      setProducts(data.products ?? []);
      setPagination(data.pagination ?? { page: 1, pageSize: 15, total: 0, totalPages: 1 });

      if (data.items?.length > 0) {
        setSelectedId((prev) =>
          prev && data.items.some((i: InquiryItem) => i.id === prev) ? prev : data.items[0].id
        );
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load inquiry inbox.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadInquiries(page);
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, statusFilter, productFilter, dateRange, page]);

  const selected = items.find((i) => i.id === selectedId) ?? null;

  async function handleStatusAction(
    inquiryId: string,
    nextStatus: "NEW" | "PENDING" | "SOLVED"
  ) {
    setUpdatingStatus(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/admin/inquiries/${inquiryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Update failed");

      if (data.deleted) {
        setStatusMsg("Inquiry marked as Solved and permanently removed from inbox.");
      } else {
        setStatusMsg(
          nextStatus === "PENDING"
            ? "Inquiry marked as Pending."
            : "Inquiry marked as New."
        );
      }
      await loadInquiries(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update inquiry.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !noteInput.trim()) return;
    setSavingNote(true);
    try {
      const res = await fetch(`/api/admin/inquiries/${selected.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: noteInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add note");
      setNoteInput("");
      setItems((prev) =>
        prev.map((item) =>
          item.id === selected.id ? { ...item, notes: [data.note, ...item.notes] } : item
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save private note.");
    } finally {
      setSavingNote(false);
    }
  }

  async function copyPhone(id: string, mobile: string) {
    await navigator.clipboard.writeText(mobile).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Inquiry Inbox</h1>
        <p className="mt-1 text-sm text-slate-600">
          Mark inquiries as <strong>Pending</strong> while following up, or click{" "}
          <strong>Solved</strong> to automatically delete them and keep your inbox clutter-free.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}
      {statusMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          {statusMsg}
        </div>
      )}

      {/* Status Tabs & Search Filters */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-2">
          {[
            { key: "", label: `All Active (${counts.ALL})` },
            { key: "NEW", label: `New (${counts.NEW})` },
            { key: "PENDING", label: `Pending (${counts.PENDING})` },
          ].map((tab) => (
            <button
              key={tab.key || "all"}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? "bg-gradient-to-r from-indigo-600 to-teal-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search visitor name, mobile, place, or product..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            aria-label="Filter by product"
            value={productFilter}
            onChange={(e) => {
              setProductFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by date"
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left List */}
        <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              Loading inbox...
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 text-center px-4">
              <Inbox className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">Inbox is clean — no pending inquiries</p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100">
                {items.map((item) => {
                  const active = item.id === selectedId;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(item.id);
                        }
                      }}
                      className={`cursor-pointer px-4 py-3.5 text-left transition ${
                        active ? "bg-indigo-50/70 border-l-4 border-l-indigo-600" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 text-sm">
                          {item.visitorName}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              item.status === "NEW"
                                ? "bg-amber-100 text-amber-900"
                                : "bg-sky-100 text-sky-900"
                            }`}
                          >
                            {getStatusLabel(item.status)}
                          </span>
                          <button
                            type="button"
                            disabled={updatingStatus}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStatusAction(item.id, "SOLVED");
                            }}
                            title="Mark Solved & Delete"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white transition hover:bg-emerald-700"
                          >
                            <CheckCheck className="h-3 w-3" />
                            Solved
                          </button>
                        </div>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-indigo-700">
                        {item.productName}
                      </p>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-600">{item.message}</p>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                        <span>{item.place}</span>
                        <span>{formatDateTime(item.createdAt)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                <span>
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="rounded-lg border border-slate-300 bg-white p-1.5 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    aria-label="Next page"
                    className="rounded-lg border border-slate-300 bg-white p-1.5 disabled:opacity-40"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Detail View */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          {!selected ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              Select an inquiry from the inbox to inspect details, mark Pending, or click Solved to remove it.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{selected.visitorName}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    {selected.place} • Submitted {formatDateTime(selected.createdAt)}
                  </p>
                </div>

                {/* Pending / Solved Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleStatusAction(selected.id, "PENDING")}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      selected.status === "IN_PROGRESS"
                        ? "bg-sky-700 text-white shadow-xs"
                        : "border border-slate-300 bg-white text-slate-700 hover:bg-sky-50 hover:border-sky-300"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Pending
                  </button>

                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleStatusAction(selected.id, "SOLVED")}
                    className="btn-sheen inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <CheckCheck className="h-4 w-4" />
                    Solved (Delete)
                  </button>
                </div>
              </div>

              {/* Contact Actions (Safe tel: link, no auto-messaging) */}
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4 border border-slate-100">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Customer Mobile
                  </p>
                  <p className="text-base font-bold text-slate-900">{selected.mobileNumber}</p>
                </div>
                <div className="ml-auto flex flex-wrap gap-2">
                  <a
                    href={sanitizeTelHref(selected.mobileNumber)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:from-indigo-700 hover:to-teal-700"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call Visitor
                  </a>
                  <button
                    type="button"
                    onClick={() => copyPhone(selected.id, selected.mobileNumber)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {copiedId === selected.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Number
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Product & Message */}
              <div className="space-y-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Inquired Product
                  </span>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{selected.productName}</span>
                    {selected.productId && (
                      <Link
                        href={`/admin/products/${selected.productId}/edit`}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Edit product
                      </Link>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Visitor Message
                  </span>
                  <div className="mt-1 whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
                    {selected.message}
                  </div>
                </div>
              </div>

              {/* Private Admin Notes */}
              <div className="border-t border-slate-100 pt-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-900">
                  Private Admin Notes (Removed automatically when Solved)
                </h3>

                <form onSubmit={handleAddNote} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    placeholder="Add an internal follow-up note..."
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={savingNote || !noteInput.trim()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-600 disabled:opacity-50"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    {savingNote ? "Saving..." : "Add Note"}
                  </button>
                </form>

                {selected.notes.length === 0 ? (
                  <p className="text-xs text-slate-500">No internal notes recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {selected.notes.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 text-sm"
                      >
                        <p className="text-slate-800">{n.note}</p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          {n.authorName} • {formatDateTime(n.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
