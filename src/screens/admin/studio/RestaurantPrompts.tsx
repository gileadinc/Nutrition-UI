"use client";

import { useEffect, useRef, useState } from "react";
import type { RestaurantPreset } from "@/lib/api/endpoints/adminImages";
import { compileStudioPrompt, resolveBrief, type VisualBrief } from "./studioBrief";
import { ANGLE_BY_FOOD, BACKDROP, BACKDROP_NAME, newRestaurantPrompt } from "./promptSystem/buildPrompt";
import {
  allRestaurants,
  approveRestaurant,
  customRestaurants,
  removeRestaurant,
  saveDraft,
} from "./promptSystem/restaurantStore";

const resolveAngle = (foodType: string) =>
  ANGLE_BY_FOOD[foodType] === "horizontal" ? ("eye_level_0deg" as const) : ("overhead_90deg" as const);
/** The recipe example the rules tab compiles. */
const RECIPE = {
  name: "Lemon-herb salmon plate",
  text: "Lemon-herb salmon plate — crispy-skin salmon fillet with dill and lemon zest, tri-color quinoa, blistered cherry tomatoes, charred asparagus",
};
const VARIANTS = ["Balanced", "Tighter crop", "More space", "Softer shadow"];
const VIEWS = { fast_hack: "Restaurants", add: "Add restaurant", recipe: "Recipe rules" } as const;
const FIELD = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal";
const PILL = "rounded-full border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-40";

/**
 * Restaurant prompts (the admin handoff's prompt system, 2026-12-23): packaging records bundled with
 * the app plus restaurants added in this browser, a preview of the compiled prompt, an "Add
 * restaurant" flow that drafts records with a chat model, and the recipe rules.
 */
export function RestaurantPrompts({
  onClose,
  onUse,
  initialView = "fast_hack",
}: {
  /** Kept for callers; the packaging records come from the prompt system. */
  presets?: RestaurantPreset[];
  onClose: () => void;
  initialView?: keyof typeof VIEWS;
  /** Fill the Image Studio with this restaurant and dish. */
  onUse?: (key: string | undefined, dish: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<keyof typeof VIEWS>(initialView);
  const [search, setSearch] = useState("");
  const [key, setKey] = useState("");
  const [dish, setDish] = useState("");
  const [visible, setVisible] = useState("");
  const [variant, setVariant] = useState(0);
  const [status, setStatus] = useState("");
  const [name, setName] = useState("");
  const [foods, setFoods] = useState("");
  const [answer, setAnswer] = useState("");
  const [, setRevision] = useState(0);

  const records = allRestaurants()
    .filter((r) => r.status === "active")
    .flatMap((r) => r.items.map((item) => ({ key: `${r.id}/${item.id}`, restaurantId: r.id, source: r.name, item })));
  const list = records.filter((record) =>
    `${record.source} ${record.item.name}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const selected = list.find((record) => record.key === key) ?? list[0];
  const defaultDish = selected?.item.name.replace(/\s*\([^)]*\)\s*$/, "") ?? "";

  const resolved = view === "recipe" ? resolveBrief({ kind: "recipe", text: RECIPE.text, presetAngle: "overhead_90deg" }) : undefined;
  const brief: VisualBrief | undefined =
    view === "recipe"
      ? resolved && "brief" in resolved
        ? resolved.brief
        : undefined
      : view === "fast_hack" && selected
        ? {
            kind: "fast_hack",
            dish: dish.trim() || defaultDish,
            visibleDetails: visible.trim(),
            restaurant: selected.source,
            foodType: selected.item.foodType,
            packaging: selected.item.packaging,
            cameraAngle: resolveAngle(selected.item.foodType),
            background: BACKDROP,
            vessel: "clear_unbranded_packaging",
          }
        : undefined;
  const prompt = brief ? compileStudioPrompt(brief, variant) : "";
  const drafts = view === "add" ? customRestaurants() : [];

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const previous = document.activeElement;
    if (typeof node.showModal === "function") node.showModal();
    else node.setAttribute("open", "");
    node.querySelector("button")?.focus();
    return () => {
      if (node.open && typeof node.close === "function") node.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(done);
    } catch {
      setStatus("Couldn’t copy automatically. Select the text and copy it manually.");
    }
  }
  const refresh = (message: string) => {
    setStatus(message);
    setRevision((value) => value + 1);
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="restaurant-prompts-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[min(62rem,calc(100%-2rem))] max-w-none overflow-auto rounded-2xl border border-slate-200 bg-white p-0 text-brand-navy shadow-xl backdrop:bg-slate-950/40"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
        <h2 className="text-lg font-bold" id="restaurant-prompts-title">
          Restaurant prompts
        </h2>
        <button type="button" onClick={onClose} className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-semibold">
          Close
        </button>
      </header>
      <div className="space-y-4 p-5">
        <p className="text-sm text-slate-600">
          Packaging presets bundled with the app, plus restaurants you add in this browser. Previewing a prompt does not
          generate an image. Check packaging against a real photo before relying on it.
        </p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={view === kind}
              className="rounded-full border border-slate-200 px-3 py-2 text-sm font-semibold aria-pressed:bg-brand-navy aria-pressed:text-white"
              onClick={() => {
                setView(kind);
                setStatus("");
              }}
            >
              {VIEWS[kind]}
            </button>
          ))}
        </div>

        {view === "add" ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              1. Enter the restaurant and its foods. 2. Copy the drafting prompt into ChatGPT or Gemini, with packaging
              photos if you have them. 3. Paste the answer back. 4. Check it, then approve.
            </p>
            <label className="block text-sm font-semibold">
              Restaurant name
              <input className={FIELD} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="block text-sm font-semibold">
              Foods, one per line
              <textarea className={FIELD} rows={3} value={foods} onChange={(e) => setFoods(e.target.value)} />
            </label>
            <button
              type="button"
              className={PILL}
              disabled={!name.trim() || !foods.trim()}
              onClick={() =>
                copy(newRestaurantPrompt(name, foods.split("\n").filter((f) => f.trim())), "Drafting prompt copied.")
              }
            >
              Copy drafting prompt
            </button>
            <label className="block text-sm font-semibold">
              Paste the answer
              <textarea className={`${FIELD} font-mono`} rows={5} value={answer} onChange={(e) => setAnswer(e.target.value)} />
            </label>
            <button
              type="button"
              className={PILL}
              disabled={!answer.trim()}
              onClick={() => {
                try {
                  const draft = saveDraft(answer);
                  setAnswer("");
                  refresh(`Saved ${draft.name} as a draft.`);
                } catch (error) {
                  setStatus(error instanceof SyntaxError ? "That isn’t valid JSON. Paste the whole answer." : (error as Error).message);
                }
              }}
            >
              Save draft
            </button>
            <ul className="space-y-2">
              {drafts.map((r) => (
                <li key={r.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong>{r.name}</strong>
                    <span className="text-slate-600">{r.status === "draft" ? "Draft" : "Approved"}</span>
                    {r.status === "draft" && (
                      <button
                        type="button"
                        className={`${PILL} ml-auto`}
                        onClick={() => {
                          approveRestaurant(r.id);
                          refresh(`${r.name} approved.`);
                        }}
                      >
                        Approve {r.name}
                      </button>
                    )}
                    <button
                      type="button"
                      className={`${PILL} ${r.status === "draft" ? "" : "ml-auto"}`}
                      onClick={() => {
                        removeRestaurant(r.id);
                        refresh(`${r.name} removed.`);
                      }}
                    >
                      Remove {r.name}
                    </button>
                  </div>
                  <ul className="mt-2 space-y-1">
                    {r.items.map((i) => (
                      <li key={i.id}>
                        <span className="font-semibold">{i.name}</span> ({i.foodType}): {i.packaging}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-2">
              {view === "fast_hack" ? (
                <>
                  <label className="block text-sm font-semibold" htmlFor="restaurant-prompt-search">
                    Find a restaurant meal
                  </label>
                  <input
                    id="restaurant-prompt-search"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setStatus("");
                    }}
                    placeholder="Search restaurant or food"
                    className={FIELD}
                  />
                  <ul className="max-h-80 space-y-1 overflow-auto">
                    {list.map((record) => (
                      <li key={record.key}>
                        <button
                          type="button"
                          aria-pressed={record.key === selected?.key}
                          onClick={() => {
                            setKey(record.key);
                            setDish("");
                            setVisible("");
                            setStatus("");
                          }}
                          className="w-full rounded-lg border border-slate-200 p-2 text-left text-sm aria-pressed:border-brand-navy aria-pressed:bg-slate-100"
                        >
                          <span className="block text-xs text-slate-600">{record.source}</span>
                          {record.item.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {!list.length && (
                    <p role="status" className="text-sm text-slate-600">
                      No matching restaurant meals.
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-600">
                  Recipe example: {RECIPE.name}. Burgers, sandwiches and tacos are shot from the side; bowls, soups, salads
                  and plates are shot overhead.
                </p>
              )}
            </div>
            {brief && (
              <section aria-label="Compiled prompt" className="min-w-0 space-y-3">
                <h3 className="font-semibold">{brief.dish}</h3>
                <p className="text-sm text-slate-600">
                  {BACKDROP_NAME === "white" ? "White" : "Grey"} {BACKDROP} background ·{" "}
                  {brief.cameraAngle === "overhead_90deg" ? "90° overhead" : "0° eye level"}
                </p>
                {view === "fast_hack" && (
                  <label className="block text-sm font-semibold">
                    Dish name
                    <input className={FIELD} value={dish} placeholder={defaultDish} onChange={(e) => setDish(e.target.value)} />
                  </label>
                )}
                {view === "fast_hack" && (
                  <label className="block text-sm font-semibold">
                    Visible ingredients
                    <textarea
                      className={FIELD}
                      rows={2}
                      value={visible}
                      placeholder="Sesame bun, two beef patties, cheese, pickles"
                      onChange={(e) => {
                        setVisible(e.target.value);
                        setStatus("");
                      }}
                    />
                  </label>
                )}
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <label htmlFor="restaurant-prompt-variant">Option</label>
                  <select
                    id="restaurant-prompt-variant"
                    className="rounded-lg border border-slate-300 p-2"
                    value={variant}
                    onChange={(event) => {
                      setVariant(Number(event.target.value));
                      setStatus("");
                    }}
                  >
                    {VARIANTS.map((label, index) => (
                      <option key={label} value={index}>
                        {index + 1}. {label}
                      </option>
                    ))}
                  </select>
                  <span className="ml-auto flex flex-wrap gap-2">
                    {onUse && view === "fast_hack" && selected && (
                      <button
                        type="button"
                        className={PILL}
                        onClick={() => {
                          onUse(undefined, [brief.dish, brief.visibleDetails].filter(Boolean).join(" — "));
                          onClose();
                        }}
                      >
                        Use in studio
                      </button>
                    )}
                    <button type="button" className={PILL} onClick={() => copy(prompt, "Prompt copied.")}>
                      Copy prompt
                    </button>
                  </span>
                </div>
                <pre className="whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed">
                  {prompt}
                </pre>
              </section>
            )}
          </div>
        )}
        <p role="status" className="text-xs text-slate-600">
          {status}
        </p>
      </div>
    </dialog>
  );
}
