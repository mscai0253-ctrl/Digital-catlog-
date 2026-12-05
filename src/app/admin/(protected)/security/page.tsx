"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Monitor,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";

interface SecurityAccount {
  loginId: string;
  name: string;
  role: string;
  hasPasskey: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

interface SessionItem {
  id: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

interface AuditLogItem {
  id: string;
  actorEmail: string;
  action: string;
  detail: string;
  createdAt: string;
}

export default function AdminSecurityPage() {
  const router = useRouter();
  const [account, setAccount] = useState<SecurityAccount | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [revealLoginId, setRevealLoginId] = useState(true);

  // Change Password state
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [showPwNew, setShowPwNew] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  // Passkey state
  const [pkCurrentPassword, setPkCurrentPassword] = useState("");
  const [pkValue, setPkValue] = useState("");
  const [showPkValue, setShowPkValue] = useState(false);
  const [savingPk, setSavingPk] = useState(false);

  // Delete Account state
  const [delPassword, setDelPassword] = useState("");
  const [delPasskey, setDelPasskey] = useState("");
  const [delConfirm, setDelConfirm] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadSecurity() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/security");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load security data");
      setAccount(data.account);
      setSessions(data.sessions ?? []);
      setAuditLogs(data.auditLogs ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load security settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSecurity();
  }, []);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPw(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/security", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_password",
          currentPassword: pwCurrent,
          newPassword: pwNew,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update password.");
        return;
      }
      setPwCurrent("");
      setPwNew("");
      setStatusMsg(data.message);
      await loadSecurity();
    } finally {
      setSavingPw(false);
    }
  }

  async function handleSavePasskey(e: React.FormEvent) {
    e.preventDefault();
    setSavingPk(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/security", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_passkey",
          currentPassword: pkCurrentPassword,
          passkey: pkValue,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save passkey.");
        return;
      }
      setPkCurrentPassword("");
      setPkValue("");
      setStatusMsg(data.message);
      await loadSecurity();
    } finally {
      setSavingPk(false);
    }
  }

  async function handleRemovePasskey() {
    if (!pkCurrentPassword) {
      setError("Enter your current password in the passkey form first to remove the passkey.");
      return;
    }
    setSavingPk(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/security", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove_passkey",
          currentPassword: pkCurrentPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not remove passkey.");
        return;
      }
      setPkCurrentPassword("");
      setStatusMsg(data.message);
      await loadSecurity();
    } finally {
      setSavingPk(false);
    }
  }

  async function handleRevokeOthers() {
    setError(null);
    setStatusMsg(null);
    const res = await fetch("/api/admin/security", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke_other_sessions" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to sign out other sessions.");
      return;
    }
    setStatusMsg(data.message);
    await loadSecurity();
  }

  async function handleRevokeSession(sessionId: string) {
    setError(null);
    setStatusMsg(null);
    const res = await fetch("/api/admin/security", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke_session", sessionId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to revoke session.");
      return;
    }
    setStatusMsg(data.message);
    await loadSecurity();
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeletingAccount(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/security", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_account",
          currentPassword: delPassword,
          currentPasskey: delPasskey,
          confirmText: delConfirm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to delete admin account.");
        return;
      }
      router.replace("/admin/login");
      router.refresh();
    } finally {
      setDeletingAccount(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Loading admin security center...
      </div>
    );
  }

  const maskedId = account?.loginId
    ? account.loginId.replace(/^(..)(.*)(@.*)$/, (_, a, b, c) => `${a}${"•".repeat(Math.max(3, b.length))}${c}`)
    : "";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Admin Security &amp; Passkey</h1>
        <p className="mt-1 text-sm text-slate-600">
          Only authenticated admins can view or update passwords, passkeys, and active sessions.
          Public catalog visitors are never redirected here.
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
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-700" />
          {statusMsg}
        </div>
      )}

      {/* Account Summary */}
      {account && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Admin Login ID
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900">
                {revealLoginId ? account.loginId : maskedId}
              </span>
              <button
                type="button"
                onClick={() => setRevealLoginId((v) => !v)}
                aria-label={revealLoginId ? "Mask Login ID" : "Reveal Login ID"}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                {revealLoginId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Security Passkey
            </p>
            <p className="mt-1">
              {account.hasPasskey ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5" /> Enabled
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                  <ShieldAlert className="h-3.5 w-3.5" /> Not Set
                </span>
              )}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Last Sign In
            </p>
            <p className="mt-1 text-sm font-medium text-slate-700">
              {account.lastLoginAt ? formatDateTime(account.lastLoginAt) : "Current session"}
            </p>
          </div>
        </div>
      )}

      {/* Password & Passkey Forms */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleChangePassword}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">Change Admin Password</h2>
          </div>

          <div>
            <label htmlFor="sec-cur-pw" className="block text-sm font-semibold text-slate-800">
              Current Password
            </label>
            <input
              id="sec-cur-pw"
              type="password"
              required
              value={pwCurrent}
              onChange={(e) => setPwCurrent(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="sec-new-pw" className="block text-sm font-semibold text-slate-800">
              New Password (min 12 chars)
            </label>
            <div className="relative mt-1">
              <input
                id="sec-new-pw"
                type={showPwNew ? "text" : "password"}
                required
                minLength={12}
                value={pwNew}
                onChange={(e) => setPwNew(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPwNew((v) => !v)}
                aria-label={showPwNew ? "Hide new password" : "Show new password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
              >
                {showPwNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPw}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-60"
          >
            {savingPw ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            Update Password
          </button>
        </form>

        <form
          onSubmit={handleSavePasskey}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900">
              {account?.hasPasskey ? "Change Admin Passkey" : "Set Admin Security Passkey"}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Require a secondary passkey on admin login. Only you can configure or change it here.
          </p>

          <div>
            <label htmlFor="pk-cur-pw" className="block text-sm font-semibold text-slate-800">
              Confirm Current Password
            </label>
            <input
              id="pk-cur-pw"
              type="password"
              required
              value={pkCurrentPassword}
              onChange={(e) => setPkCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="pk-value" className="block text-sm font-semibold text-slate-800">
              New Passkey (min 6 chars)
            </label>
            <div className="relative mt-1">
              <input
                id="pk-value"
                type={showPkValue ? "text" : "password"}
                required
                minLength={6}
                value={pkValue}
                onChange={(e) => setPkValue(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPkValue((v) => !v)}
                aria-label={showPkValue ? "Hide passkey" : "Show passkey"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
              >
                {showPkValue ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={savingPk}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:from-indigo-700 hover:to-teal-700 disabled:opacity-60"
            >
              {savingPk ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {account?.hasPasskey ? "Update Passkey" : "Enable Passkey"}
            </button>
            {account?.hasPasskey && (
              <button
                type="button"
                disabled={savingPk}
                onClick={handleRemovePasskey}
                className="rounded-xl border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                Disable Passkey
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Active Sessions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Monitor className="h-5 w-5 text-indigo-600" />
            Active Admin Sessions ({sessions.length})
          </h2>
          {sessions.length > 1 && (
            <button
              type="button"
              onClick={handleRevokeOthers}
              className="rounded-xl border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Sign Out All Other Sessions
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {sessions.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">
                  {s.userAgent}
                  {s.isCurrent && (
                    <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                      This Device
                    </span>
                  )}
                </p>
                <p className="text-xs text-slate-500">
                  Signed in {formatDateTime(s.createdAt)} &bull; Expires {formatDateTime(s.expiresAt)}
                </p>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  onClick={() => handleRevokeSession(s.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Delete Account & Make New Login */}
      <form
        onSubmit={handleDeleteAccount}
        className="rounded-2xl border border-red-200 bg-red-50/40 p-6 shadow-xs space-y-4"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <h2 className="text-base font-bold text-red-950">
              Delete Admin Account &amp; Make New Login
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-red-800">
              Removes your current admin login credentials and signs you out so you can create a
              brand-new Admin Login ID, Password, and Passkey on <code>/admin/login</code>. Your
              business profile, products, price list, and inquiries are preserved.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="del-pw" className="block text-xs font-semibold text-red-950">
              Current Password <span className="text-red-600">*</span>
            </label>
            <input
              id="del-pw"
              type="password"
              required
              value={delPassword}
              onChange={(e) => setDelPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-sm"
            />
          </div>

          {account?.hasPasskey && (
            <div>
              <label htmlFor="del-pk" className="block text-xs font-semibold text-red-950">
                Current Admin Passkey <span className="text-red-600">*</span>
              </label>
              <input
                id="del-pk"
                type="password"
                required
                value={delPasskey}
                onChange={(e) => setDelPasskey(e.target.value)}
                className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="del-confirm" className="block text-xs font-semibold text-red-950">
              Type <span className="font-mono">DELETE</span> to confirm{" "}
              <span className="text-red-600">*</span>
            </label>
            <input
              id="del-confirm"
              type="text"
              required
              placeholder="DELETE"
              value={delConfirm}
              onChange={(e) => setDelConfirm(e.target.value)}
              className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={deletingAccount}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {deletingAccount
            ? "Deleting Admin Account..."
            : "Delete Current Login & Setup New Admin"}
        </button>
      </form>

      {/* Security Audit Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-slate-900">Recent Security Audit Log</h2>
        {auditLogs.length === 0 ? (
          <p className="text-sm text-slate-500">No security events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Event</th>
                  <th className="py-2 pr-4">Actor</th>
                  <th className="py-2 pr-4">Detail</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-4 font-mono text-xs font-bold text-slate-800">
                      {log.action}
                    </td>
                    <td className="py-2 pr-4 text-slate-600">{log.actorEmail || "—"}</td>
                    <td className="py-2 pr-4 text-slate-600">{log.detail}</td>
                    <td className="py-2 text-slate-500">{formatDateTime(log.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
