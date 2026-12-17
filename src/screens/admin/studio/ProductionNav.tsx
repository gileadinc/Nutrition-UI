"use client";

import { Icon } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";

/** Header of the image catalogue, presets and chat pages. */
export function ProductionNav({ active }: { active: "catalogue" | "presets" | "chat" }) {
  const links: [string, string, boolean][] = [
    ["Content", ROUTES.adminCatalogue, false],
    ["Image catalogue", ROUTES.adminStudio, active === "catalogue"],
    ["Image chat", `${ROUTES.adminStudio}?tab=chat`, active === "chat"],
    ["Needs an image", `${ROUTES.adminStudio}?tab=needs`, false],
    ["Presets & flags", `${ROUTES.adminStudio}?tab=presets`, active === "presets"],
    ["Media library", `${ROUTES.adminStudio}?tab=library`, false],
    ["Style", `${ROUTES.adminStudio}?tab=style`, false],
  ];
  return (
    <nav aria-label="Production navigation" className="flex flex-wrap items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-sm font-bold text-brand-navy">
        <Icon name="sparkles" size={16} /> Content production
      </span>
      <div className="flex flex-wrap gap-1">
        {links.map(([label, to, on]) => (
          <Link
            key={label}
            to={to}
            aria-current={on ? "page" : undefined}
            className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold text-brand-navy", on ? "bg-[var(--admin-icon-well)]" : "hover:bg-navy-soft")}
          >
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
