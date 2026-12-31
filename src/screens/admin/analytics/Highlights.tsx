"use client";

import type { ReactNode } from "react";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { CARD } from "../ui";
import type { Leaders, VisitDrop } from "./highlightMetrics";

const count = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 });
const pct0 = (n: number) => `${Math.round(n)}%`;

/** A linked tile that keeps a visible focus ring. */
export function TileLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      {children}
    </Link>
  );
}

/** Where the most people stopped, and how many people that is out of how many reached the step before. */
export function VisitDropCard({ drop, loading }: { drop: VisitDrop | null; loading?: boolean }) {
  return (
    <section aria-label="Biggest drop-off" className={cn(CARD, "h-full min-w-0")}>
      <h3 className="text-xs font-semibold text-text-secondary">Biggest drop-off</h3>
      {loading ? (
        <p className="mt-2 text-sm text-text-secondary">Loading…</p>
      ) : drop ? (
        <>
          <p className="mt-1 text-2xl font-bold tabular-nums text-brand-navy">{pct0(drop.pct)}</p>
          <p className="mt-1 break-words text-sm font-semibold text-brand-navy">Before: {drop.to}</p>
          <p className="mt-1 text-xs text-text-secondary">
            {count(drop.lost)} of {count(drop.eligible)} people reaching “{drop.from}” did not continue.
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm text-text-secondary">No comparable drop-off in this period.</p>
      )}
    </section>
  );
}

/** Most opened recipe, fast hack and restaurant. A type with no opens says so instead of naming a leader. */
export function ContentLeaders({ leaders, restaurantReady, unavailable, children }: { leaders: Leaders | null; restaurantReady: boolean; unavailable?: boolean; children?: ReactNode }) {
  const cards: { label: string; name?: string; views?: number; href?: string; loading: boolean; suffix: string }[] = [
    {
      label: "Most opened recipe",
      name: leaders?.recipe?.title,
      views: leaders?.recipe?.views,
      href: leaders?.recipe ? ROUTES.adminCatalogueItem("recipes", leaders.recipe.id) : undefined,
      loading: !leaders,
      suffix: "opens",
    },
    {
      label: "Most opened fast hack",
      name: leaders?.hack?.title,
      views: leaders?.hack?.views,
      href: leaders?.hack ? ROUTES.adminCatalogueItem("fast-hacks", leaders.hack.id) : undefined,
      loading: !leaders,
      suffix: "opens",
    },
    {
      label: "Top restaurant by hack opens",
      name: leaders?.restaurant?.name,
      views: leaders?.restaurant?.views,
      href: leaders?.restaurant ? `${ROUTES.adminCatalogue}?type=fast-hacks&q=${encodeURIComponent(leaders.restaurant.name)}` : undefined,
      loading: !leaders || !restaurantReady,
      suffix: "opens of its fast hacks",
    },
  ];
  return (
    <div className={cn(CARD, "min-w-0")}>
      <h2 className="text-lg font-bold text-brand-navy">What’s leading</h2>
      <p className="text-[13px] text-text-secondary">Published catalogue</p>
      <div className="mt-3 divide-y divide-border-divider">
        {cards.map((card) => (
          <section key={card.label} aria-label={card.label} className="min-w-0 py-3">
            <h3 className="text-[13px] font-semibold text-text-secondary">{card.label}</h3>
            {unavailable ? (
              <p className="mt-1 text-sm text-text-secondary">Not available right now.</p>
            ) : card.loading ? (
              <p className="mt-1 text-sm text-text-secondary">Loading…</p>
            ) : card.name ? (
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                <p className="min-w-0 break-words text-[15px] font-bold text-brand-navy">
                  {card.href ? (
                    <Link to={card.href} className="underline-offset-2 hover:underline focus-visible:underline">
                      {card.name}
                    </Link>
                  ) : (
                    card.name
                  )}
                </p>
                <p className="text-[13px] tabular-nums text-text-secondary">
                  {count(card.views ?? 0)} {card.suffix}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-sm text-text-secondary">No opens in this period.</p>
            )}
          </section>
        ))}
        {children}
      </div>
    </div>
  );
}
