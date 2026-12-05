"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Terminal,
  UserPlus,
} from "lucide-react";

interface AdminLoginFormProps {
  needsInitialSetup?: boolean;
  webSetupAvailable?: boolean;
}

export function AdminLoginForm({
  needsInitialSetup = false,
  webSetupAvailable = false,
}: AdminLoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [mode, setMode] = useState<"signin" | "reset">("signin");

  const [setupToken, setSetupToken] = useState("");
  const [showSetupToken, setShowSetupToken] = useState(false);
  const [name, setName] = useState("");

  const [email, setEmail] = useState("");
  const [showLoginId, setShowLoginId] = useState(true);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passkey, setPasskey] = useState("");
  const [showPasskey, setShowPasskey] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, passkey }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Sign-in failed. Please check your credentials.");
        return;
      }

      const safeRedirect =
        nextPath && nextPath.startsWith("/admin") && !nextPath.startsWith("//")
          ? nextPath
          : "/admin";

      router.replace(safeRedirect);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleInitialSetup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setupToken,
          name,
          email,
          password,
          passkey,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not complete initial admin setup.");
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Network error while creating admin account.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setupToken,
          email,
          newPassword: password,
          newPasskey: passkey,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not reset password.");
        return;
      }

      setSetupToken("");
      setPassword("");
      setPasskey("");
      setMode("signin");
      setSuccessMsg(data.message || "Password reset! Sign in with your new credentials.");
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#0B1120] px-4 py-12">
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-indigo-600/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute -bottom-16 right-0 h-80 w-80 rounded-full bg-teal-500/20 blur-3xl"
      />

      <div className="animate-fade-in-up relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-7 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-600 text-white shadow-md">
            {needsInitialSetup ? (
              <UserPlus className="h-6 w-6" aria-hidden="true" />
            ) : mode === "reset" ? (
              <RotateCcw className="h-6 w-6" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {needsInitialSetup
                ? "First-Time Admin Setup"
                : mode === "reset"
                  ? "Reset Admin Password"
                  : "Protected Admin Sign In"}
            </h1>
            <p className="text-xs text-slate-500">
              {needsInitialSetup
                ? "Create your one-time administrator account"
                : mode === "reset"
                  ? "Recover access using your server Setup / Recovery Key"
                  : "Authorized access only • Rate-limited & audited"}
            </p>
          </div>
        </div>

        {needsInitialSetup && !webSetupAvailable ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-bold">No admin account has been created yet.</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900">
                To keep registration private, run the setup command in your project terminal:
              </p>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-teal-300">
                <Terminal className="h-4 w-4 shrink-0" />
                <span>npm.cmd run create-admin</span>
              </div>
              <p className="mt-2 text-xs text-amber-900">
                Once created, refresh this page to sign in.
              </p>
            </div>
          </div>
        ) : needsInitialSetup && webSetupAvailable ? (
          <form onSubmit={handleInitialSetup} className="mt-6 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-900">
              Enter the one-time <strong>Setup Key</strong> from your server configuration, then
              choose your Admin Login ID, Password, and optional Security Passkey. Setup locks
              automatically once created.
            </div>

            <div>
              <label htmlFor="setup-token" className="block text-sm font-semibold text-slate-800">
                One-Time Setup Key <span className="text-red-600">*</span>
              </label>
              <div className="relative mt-1">
                <input
                  id="setup-token"
                  type={showSetupToken ? "text" : "password"}
                  required
                  autoComplete="off"
                  value={setupToken}
                  onChange={(e) => setSetupToken(e.target.value)}
                  placeholder="Paste ADMIN_SETUP_TOKEN"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSetupToken((v) => !v)}
                  aria-label={showSetupToken ? "Hide Setup Key" : "Show Setup Key"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showSetupToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="setup-name" className="block text-sm font-semibold text-slate-800">
                Admin Name <span className="text-red-600">*</span>
              </label>
              <input
                id="setup-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Business Owner"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="setup-email" className="block text-sm font-semibold text-slate-800">
                Admin Login ID (Email) <span className="text-red-600">*</span>
              </label>
              <div className="relative mt-1">
                <input
                  id="setup-email"
                  type={showLoginId ? "email" : "password"}
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@yourbusiness.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginId((v) => !v)}
                  aria-label={showLoginId ? "Hide Login ID" : "Show Login ID"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showLoginId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="setup-password" className="block text-sm font-semibold text-slate-800">
                Password (min 12 chars) <span className="text-red-600">*</span>
              </label>
              <div className="relative mt-1">
                <input
                  id="setup-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={12}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 12 characters"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="setup-passkey"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800"
                >
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  Admin Passkey (Optional)
                </label>
                <span className="text-[11px] text-slate-400">Min 6 chars if set</span>
              </div>
              <div className="relative mt-1">
                <input
                  id="setup-passkey"
                  type={showPasskey ? "text" : "password"}
                  autoComplete="off"
                  value={passkey}
                  onChange={(e) => setPasskey(e.target.value)}
                  placeholder="Secondary security passkey"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasskey((v) => !v)}
                  aria-label={showPasskey ? "Hide passkey" : "Show passkey"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPasskey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-sheen inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creating Admin Account...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Complete Admin Setup
                </>
              )}
            </button>
          </form>
        ) : mode === "reset" ? (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-900">
              Enter your server <strong>Recovery Key</strong> (<code>ADMIN_SETUP_TOKEN</code> in{" "}
              <code>.env</code>) and your <strong>Admin Login ID</strong> to set a new password
              and optionally update your passkey.
            </div>

            <div>
              <label htmlFor="reset-token" className="block text-sm font-semibold text-slate-800">
                Server Recovery Key <span className="text-red-600">*</span>
              </label>
              <div className="relative mt-1">
                <input
                  id="reset-token"
                  type={showSetupToken ? "text" : "password"}
                  required
                  autoComplete="off"
                  value={setupToken}
                  onChange={(e) => setSetupToken(e.target.value)}
                  placeholder="Paste ADMIN_SETUP_TOKEN"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 font-mono text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSetupToken((v) => !v)}
                  aria-label={showSetupToken ? "Hide Recovery Key" : "Show Recovery Key"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showSetupToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reset-email" className="block text-sm font-semibold text-slate-800">
                Admin Login ID (Email) <span className="text-red-600">*</span>
              </label>
              <div className="relative mt-1">
                <input
                  id="reset-email"
                  type={showLoginId ? "email" : "password"}
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@company.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginId((v) => !v)}
                  aria-label={showLoginId ? "Hide Login ID" : "Show Login ID"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showLoginId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reset-password" className="block text-sm font-semibold text-slate-800">
                New Password (min 12 chars) <span className="text-red-600">*</span>
              </label>
              <div className="relative mt-1">
                <input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={12}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reset-passkey" className="block text-sm font-semibold text-slate-800">
                New Passkey (optional — leave blank to keep current)
              </label>
              <div className="relative mt-1">
                <input
                  id="reset-passkey"
                  type={showPasskey ? "text" : "password"}
                  autoComplete="off"
                  value={passkey}
                  onChange={(e) => setPasskey(e.target.value)}
                  placeholder="Min 6 chars if updating"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasskey((v) => !v)}
                  aria-label={showPasskey ? "Hide passkey" : "Show passkey"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPasskey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                disabled={loading}
                className="btn-sheen inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Resetting Password...
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Reset Password
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode("signin");
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back to Sign In
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{successMsg}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            {/* Login ID with show/hide toggle */}
            <div>
              <label htmlFor="admin-email" className="block text-sm font-semibold text-slate-800">
                Admin Login ID (Email)
              </label>
              <div className="relative mt-1">
                <input
                  id="admin-email"
                  type={showLoginId ? "email" : "password"}
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@company.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginId((v) => !v)}
                  aria-label={showLoginId ? "Hide Login ID" : "Show Login ID"}
                  title={showLoginId ? "Hide Login ID" : "Show Login ID"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showLoginId ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Password with show/hide toggle */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSuccessMsg(null);
                    setPassword("");
                    setPasskey("");
                    setMode("reset");
                  }}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Reset Password?
                </button>
              </div>
              <div className="relative mt-1">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Admin Security Passkey with show/hide toggle */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="admin-passkey"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800"
                >
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                  Admin Passkey
                </label>
                <span className="text-[11px] text-slate-400">Required if configured</span>
              </div>
              <div className="relative mt-1">
                <input
                  id="admin-passkey"
                  type={showPasskey ? "text" : "password"}
                  autoComplete="off"
                  value={passkey}
                  onChange={(e) => setPasskey(e.target.value)}
                  placeholder="Enter security passkey if set"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasskey((v) => !v)}
                  aria-label={showPasskey ? "Hide passkey" : "Show passkey"}
                  title={showPasskey ? "Hide passkey" : "Show passkey"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPasskey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-sheen inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-teal-700 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Verifying credentials...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Sign In to Dashboard
                </>
              )}
            </button>
          </form>
        )}

        <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
          To delete this admin account and make a new Login ID, sign in and open{" "}
          <strong>Security &amp; Passkey</strong>.
        </p>

        <div className="mt-5 border-t border-slate-100 pt-4 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Go to Public Catalog
          </Link>
        </div>
      </div>
    </div>
  );
}
