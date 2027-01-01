"use client";

/** Step 1 of a recipe, laid out as the admin design: card information, classification, benefits. */

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import type { FormValues } from "../contentTypes";
import { Button } from "../primitives";
import { CATEGORIES } from "../settingsStore";
import { SideSheet } from "../SideSheet";
import { FIELD } from "../ui";
import { Labelled } from "./steps";

const BOX = "flex flex-col gap-3 rounded-xl border border-border-default p-4";
const INPUT = `${FIELD} min-h-11`;

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={BOX}>
      <h2 className="text-sm font-bold text-brand-navy">{title}</h2>
      {children}
    </div>
  );
}

export function RecipeDetailsFields({
  values,
  set,
}: {
  values: FormValues;
  set: (key: string, value: string) => void;
}) {
  const [tag, setTag] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const tags = (values.goalTags ?? "").split("\n").map((t) => t.trim()).filter(Boolean);
  const write = (next: string[]) => set("goalTags", next.join("\n"));
  const add = (name: string) => {
    const t = name.trim();
    if (!t || tags.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    write([...tags, t]);
    setTag("");
  };
  const saved = ["High protein", "Low carb", "Vegetarian", "Quick", "Easy", "Medium", "Hard"];

  return (
    <>
      <Box title="Card information">
        <Labelled label="Dish Name" htmlFor="f-title">
          <input id="f-title" value={values.title} placeholder="Honey Garlic Chicken Rice Bowl" onChange={(e) => set("title", e.target.value)} className={INPUT} />
        </Labelled>
        <Labelled label="Description" htmlFor="f-description">
          <textarea id="f-description" rows={3} maxLength={160} value={values.description} placeholder="Briefly describe the dish" onChange={(e) => set("description", e.target.value)} className={FIELD} />
        </Labelled>
      </Box>
      <Box title="Classification">
        <div className="grid gap-3 sm:grid-cols-2">
          <Labelled label="Meal Category" htmlFor="f-category">
            <select id="f-category" value={values.category ?? ""} onChange={(e) => set("category", e.target.value)} className={INPUT}>
              <option value="">Choose a category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Labelled>
          <Labelled label="Total Time (min)" htmlFor="f-prepTimeMinutes">
            <input id="f-prepTimeMinutes" type="number" min={1} value={values.prepTimeMinutes} placeholder="15" onChange={(e) => set("prepTimeMinutes", e.target.value)} className={INPUT} />
          </Labelled>
        </div>
        <Labelled label="Tags" htmlFor="f-tag">
          <div className="flex gap-2">
            <input
              id="f-tag"
              value={tag}
              placeholder="Search or create a tag"
              onChange={(e) => setTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                add(tag);
              }}
              className={INPUT}
            />
            <Button variant="secondary" className="shrink-0" onClick={() => add(tag)}>
              Add Tag
            </Button>
          </div>
        </Labelled>
        {tags.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {tags.map((t) => (
              <li key={t}>
                <button type="button" aria-label={`Remove tag ${t}`} onClick={() => write(tags.filter((x) => x !== t))} className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-xs font-semibold text-accent-ink">
                  {t}
                  <Icon name="close" size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-text-secondary">Choose or create your own tags. None are added automatically.</p>
        <button type="button" onClick={() => setBrowsing(true)} className="w-fit text-xs font-semibold text-brand-navy underline">
          Browse saved tags
        </button>
      </Box>
      {browsing && (
        <SideSheet title="Saved tags" onClose={() => setBrowsing(false)}>
          <div className="flex flex-wrap gap-2">
            {saved.map((t) => (
              <Button key={t} size="sm" variant={tags.includes(t) ? "primary" : "secondary"} aria-pressed={tags.includes(t)} onClick={() => (tags.includes(t) ? write(tags.filter((x) => x !== t)) : add(t))}>
                {t}
              </Button>
            ))}
          </div>
        </SideSheet>
      )}
    </>
  );
}

function BenefitList({ legend, mark }: { legend: string; mark: (i: number) => ReactNode }) {
  const [rows, setRows] = useState([""]);
  return (
    <fieldset className="flex min-w-0 flex-col gap-2 rounded-xl border border-border-default px-4 pb-4 pt-2">
      <legend className="px-1 text-sm font-bold text-brand-navy">{legend}</legend>
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--admin-icon-well)] text-xs font-semibold text-brand-navy">
            {mark(i)}
          </span>
          <input aria-label={`${legend} ${i + 1}`} value={row} onChange={(e) => setRows(rows.map((r, j) => (j === i ? e.target.value : r)))} className={INPUT} />
        </div>
      ))}
      <Button variant="secondary" size="sm" icon="plusSign" className="w-fit" onClick={() => setRows([...rows, ""])}>
        Add item
      </Button>
    </fieldset>
  );
}

/** The recipe API has nowhere to keep these yet, and the note says so. */
export function RecipeBenefits() {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-brand-navy">Benefits</h2>
        <div className="flex items-center gap-3 text-xs text-text-secondary">
          AI suggestions require a configured provider.
          <Button variant="secondary" size="sm" disabled>
            Use AI
          </Button>
        </div>
      </div>
      <p className="text-xs font-semibold text-accent-ink">Benefits are not saved with recipes yet.</p>
      <div className="grid gap-3 md:grid-cols-2">
        <BenefitList legend="Why it works" mark={(i) => i + 1} />
        <BenefitList legend="Gold benefits" mark={() => <Icon name="tick" size={13} />} />
      </div>
    </section>
  );
}
