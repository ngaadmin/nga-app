"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/**
 * TEST-ONLY venture toggle bar rendered only on /test-launchpad-venture
 * (which 404s in production). Never shown in the live dashboard.
 * Lets a reviewer toggle between loaded test businesses with one tap.
 */
export function TestVentureSwitcher({
  activeVentureId,
  ventures,
  draft,
}: {
  activeVentureId: string | null;
  ventures: readonly { id: string; title: string }[];
  draft?: string;
}) {
  const searchParams = useSearchParams();
  const cohort = searchParams.get("cohort");
  const source = searchParams.get("source");

  const hrefFor = (ventureId: string | null) => {
    const q = new URLSearchParams();
    if (ventureId) q.set("venture", ventureId);
    q.set("draft", draft || "latest");
    if (cohort) q.set("cohort", cohort);
    if (source) q.set("source", source);
    return `/test-launchpad-venture?${q.toString()}`;
  };

  return (
    <nav
      aria-label="Test business switcher"
      data-test-venture-switcher
      className="shrink-0 z-sticky flex w-full max-w-full flex-wrap items-center justify-center gap-1 border-b border-[#D9E2EC] bg-[#F4F7FB] px-2 py-1 text-[11px] leading-tight"
    >
      <span className="mr-1 font-semibold text-[#486581]">Test preview:</span>
      <Link
        href={hrefFor(null)}
        className={`rounded-full px-2.5 py-1 font-semibold transition ${
          activeVentureId === null
            ? "bg-[#19347D] text-white"
            : "bg-white text-[#19347D] ring-1 ring-[#BCCCDC] hover:bg-[#EBF4FF]"
        }`}
      >
        All businesses
      </Link>
      {ventures.map((v) => {
        const active = activeVentureId === v.id;
        return (
          <Link
            key={v.id}
            href={hrefFor(v.id)}
            data-switch-venture={v.id}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-2.5 py-1 font-semibold transition ${
              active
                ? "bg-[#19347D] text-white"
                : "bg-white text-[#19347D] ring-1 ring-[#BCCCDC] hover:bg-[#EBF4FF]"
            }`}
          >
            {v.title}
          </Link>
        );
      })}
    </nav>
  );
}
