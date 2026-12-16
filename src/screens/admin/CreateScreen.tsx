"use client";

import { Icon, type IconName } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { entries, statusOf, updatedAt, useCatalogue } from "./catalogue";

const TYPES: { kind: "recipes" | "fast-hacks"; label: string; hint: string; image: string; icon: IconName }[] = [
  {
    kind: "recipes",
    label: "Recipe",
    hint: "Share what goes in a dish and how to make it.",
    image: "07-lemon-herb-salmon",
    icon: "chefHat",
  },
  {
    kind: "fast-hacks",
    label: "Fast Hack",
    hint: "Show what to order and what to add, remove, or swap.",
    image: "02-turkey-sandwich",
    icon: "bolt",
  },
];

/** Where "Create content" lands: pick a format, or pick up a recent draft. */
export function CreateScreen() {
  const cat = useCatalogue();
  const drafts = (cat.data ? entries(cat.data, ["recipes", "fast-hacks"]) : [])
    .filter((e) => ["DRAFT", "REJECTED", ""].includes(statusOf(e.item)))
    .sort((a, b) => (updatedAt(b.item)?.getTime() ?? 0) - (updatedAt(a.item)?.getTime() ?? 0));

  return (
    <div className="mx-auto grid max-w-5xl gap-4 pb-12">
      <header className="rounded-2xl bg-[radial-gradient(ellipse_at_88%_0,#2a4873,transparent_66%),linear-gradient(#152544,#152544)] px-5 py-6 text-white md:px-9 md:py-7">
        <Link to={ROUTES.adminCatalogue} className="text-[13px] font-bold text-[#dbe6fa] hover:underline">
          Content library
        </Link>
        <h1 className="mt-2 text-[clamp(29px,3.1vw,43px)] font-extrabold leading-tight tracking-tight">
          What are you creating?
        </h1>
        <p className="mt-2 text-sm text-[#e1eafa]">Pick a format to start.</p>
      </header>

      <nav aria-label="Content types" className="grid grid-cols-2 gap-3.5">
        {TYPES.map((t) => (
          <Link
            key={t.kind}
            to={ROUTES.adminCatalogueNew(t.kind)}
            aria-label={t.label}
            className="group relative block min-w-0 overflow-hidden rounded-2xl border border-border-default bg-white hover:border-[#758fb8] hover:shadow-md"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- static art, sized by the card */}
            <img
              src={`/img/food-cards-v2/${t.image}-640.webp`}
              alt=""
              className="block h-[clamp(112px,17vw,208px)] w-full bg-white object-cover"
            />
            <span className="block bg-[#edf2fa] py-4 pl-4 pr-11">
              <span className="flex items-center gap-2.5 text-base font-semibold text-text-primary md:text-xl">
                <Icon name={t.icon} size={20} className="hidden sm:block" />
                {t.label}
              </span>
              <span className="mt-1 block text-xs text-text-secondary sm:pl-[30px] md:text-[13px]">{t.hint}</span>
            </span>
            <span
              aria-hidden
              className="absolute bottom-3.5 right-3 grid size-8 place-items-center rounded-full border border-[#d8e3f2] bg-white font-extrabold text-[var(--admin-selected)]"
            >
              →
            </span>
          </Link>
        ))}
      </nav>

      {drafts.length > 0 && (
        <details open className="border-t border-border-default pt-4 text-[13px] text-text-secondary">
          <summary className="w-fit cursor-pointer py-1">
            Recent drafts <span className="ml-1 text-[var(--admin-selected)]">{drafts.length}</span>
          </summary>
          <ul className="mt-2 divide-y divide-border-divider rounded-xl border border-border-default bg-white px-4">
            {drafts.slice(0, 5).map((e) => (
              <li key={`${e.kind}:${e.item.id}`}>
                <Link
                  to={ROUTES.adminCatalogueItem(e.kind, e.item.id)}
                  className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm text-text-primary hover:text-primary"
                >
                  <span className="min-w-0 truncate font-semibold">{e.name}</span>
                  <span className="shrink-0 text-xs text-text-secondary">
                    {e.kind === "recipes" ? "Recipe" : "Fast hack"}
                    {statusOf(e.item) === "REJECTED" && " · Changes requested"} <span aria-hidden>→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
