"use client";

import { AppImage } from "@/components/AppImage";
import { MACROS, type Macro } from "./CreatorNutrition";

export interface DishPreview {
  title: string;
  description: string;
  image: string | null;
  restaurant: string | null;
  /** Category, time and difficulty, whichever are set. */
  meta: string[];
  /** Headed lists: ingredients and method, or how to order and why it works. */
  lists: { heading: string; items: string[]; numbered?: boolean; empty: string }[];
  macros: Record<Macro, string>;
}

/** The customer-facing detail page, opened on demand. */
export function DetailPreview({ dish }: { dish: DishPreview }) {
  const known = !!Number(dish.macros.calories);
  return (
    <div aria-label="Dish detail preview">
      {dish.image ? (
        <AppImage src={dish.image} alt={dish.title || "Dish photo"} className="aspect-[4/3] w-full rounded-2xl bg-brand-warm-gray object-cover" />
      ) : (
        <div className="grid aspect-[4/3] w-full place-items-center rounded-2xl bg-navy-soft text-xs text-text-secondary">No photo yet</div>
      )}
      {dish.restaurant !== null && <p className="mt-3 text-xs font-semibold text-accent-ink">{dish.restaurant || "Restaurant not set"}</p>}
      <h3 className="mt-2 text-xl font-bold text-brand-navy">{dish.title || "Untitled"}</h3>
      {dish.meta.length > 0 && <p className="text-xs text-text-secondary">{dish.meta.join(" · ")}</p>}
      <p className="mt-2 text-sm text-text-primary">{dish.description || "No description yet."}</p>
      {dish.lists.map((list) => {
        const Tag = list.numbered ? "ol" : "ul";
        return (
          <section key={list.heading}>
            <h4 className="mt-4 text-sm font-bold text-brand-navy">{list.heading}</h4>
            {list.items.length ? (
              <Tag className={list.numbered ? "mt-1 list-decimal pl-5 text-sm text-text-primary" : "mt-1 list-disc pl-5 text-sm text-text-primary"}>
                {list.items.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </Tag>
            ) : (
              <p className="mt-1 text-sm text-text-secondary">{list.empty}</p>
            )}
          </section>
        );
      })}
      <h4 className="mt-4 text-sm font-bold text-brand-navy">Nutrition per serving</h4>
      {known ? (
        <dl className="mt-2 grid grid-cols-4 gap-2 text-sm">
          {MACROS.map(([key, label, unit]) => (
            <div key={key}>
              <dd className="font-semibold text-text-primary">
                {dish.macros[key] ? `${dish.macros[key]}${key === "calories" ? "" : unit}` : "—"}
              </dd>
              <dt className="text-[10px] text-text-secondary">{label}</dt>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-1 text-sm text-text-secondary">Nutrition is not available yet.</p>
      )}
    </div>
  );
}
