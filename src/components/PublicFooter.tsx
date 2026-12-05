import type { PublicBusinessProfile } from "@/lib/catalog-data";

export function PublicFooter({ business }: { business: PublicBusinessProfile }) {
  const displayName = business.businessName.trim() || "Digital Product Catalog";
  const socialEntries = Object.entries(business.socialLinks || {}).filter(
    ([, url]) => Boolean(url && url.trim())
  );

  return (
    <footer className="border-t border-slate-800 bg-[#0B1120] text-slate-300">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div>
          <p className="text-base font-bold text-white">{displayName}</p>
          {business.tagline && (
            <p className="mt-1 text-sm text-slate-400">{business.tagline}</p>
          )}
          <p className="mt-2 text-xs text-slate-500">
            &copy; {new Date().getFullYear()} {displayName}. All rights reserved.
          </p>
        </div>

        {socialEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-4 text-sm">
            {socialEntries.map(([platform, url]) => (
              <a
                key={platform}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="capitalize text-slate-300 transition hover:text-teal-300"
              >
                {platform === "x" ? "X / Twitter" : platform}
              </a>
            ))}
          </div>
        )}
      </div>
    </footer>
  );
}
