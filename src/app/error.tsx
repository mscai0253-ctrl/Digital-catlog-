"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Service Temporarily Unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">
          We could not load this page right now. If this site was just deployed, verify that the
          database environment variables are configured.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
