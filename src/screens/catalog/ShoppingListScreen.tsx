"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
import { PageContainer } from "@/components/Layout";
import { Segmented } from "@/components/Segmented";
import { ConfirmDialog } from "@/components/Collections";
import { Dialog } from "@/components/Collections/Dialog";
import { AppTextField } from "@/components/TextField";
import { meloActions } from "@/lib/melo";
import { Link, useBack } from "@/lib/nav";
import { toast, useShoppingList } from "@/lib/store";
import type { ShoppingItem } from "@/lib/store/shopping";

const AISLES = [
  { key: "produce", label: "PRODUCE" },
  { key: "protein", label: "PROTEIN" },
  { key: "dairy", label: "DAIRY" },
  { key: "pantry", label: "PANTRY" },
] as const;
type Aisle = (typeof AISLES)[number]["key"];

const PRODUCE = [
  "lemon",
  "lime",
  "spinach",
  "kale",
  "tomato",
  "cucumber",
  "onion",
  "garlic",
  "pepper",
  "avocado",
  "apple",
  "berries",
  "vegetable",
  "veggie",
  "asparagus",
  "cabbage",
  "sweet potato",
  "salad",
  "herb",
  "lettuce",
];
const PROTEIN = [
  "chicken",
  "salmon",
  "turkey",
  "beef",
  "shrimp",
  "tofu",
  "egg",
  "lentil",
  "chickpea",
  "fillet",
];
const DAIRY = ["yogurt", "milk", "cheese", "feta", "butter"];

function aisleOf(name: string): Aisle {
  const n = name.toLowerCase();
  if (PROTEIN.some((w) => n.includes(w))) return "protein";
  if (DAIRY.some((w) => n.includes(w))) return "dairy";
  if (PRODUCE.some((w) => n.includes(w))) return "produce";
  return "pantry";
}

export function ShoppingListScreen() {
  const back = useBack("/you");
  const list = useShoppingList();
  const [confirm, setConfirm] = useState<
    { kind: "item"; id: string; name: string } | { kind: "checked" } | { kind: "all" } | null
  >(null);
  const picked = list.items.filter((i) => i.checked).length;
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [view, setView] = useState<"By aisle" | "By recipe">("By aisle");
  const [editing, setEditing] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const recipeCount = new Set(list.items.map((i) => i.source).filter(Boolean)).size;
  const [amount, setAmount] = useState("");
  const close = () => {
    setAdding(false);
    setDraft("");
    setAmount("");
  };
  const submit = () => {
    const name = draft.trim();
    if (!name) return;
    if (list.add([name], null, { amount }) === 0) toast.success(`${name} is already on your list`);
    close();
  };
  const addItem = (
    <>
      <PrimaryButton
        label="Add an item"
        onPress={() => setAdding(true)}
        className={list.items.length ? "rounded-2xl bg-accent-button text-white enabled:hover:bg-accent-ink sm:w-auto sm:px-6" : undefined}
      />
      {adding && (
        <Dialog title="Add an Item" onClose={close}>
          <form
            className="mt-3 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <AppTextField labelAbove label="Item" value={draft} onChange={setDraft} />
            <AppTextField
              labelAbove
              label="Amount (optional)"
              placeholder="e.g. 2 lb, 1 bunch"
              value={amount}
              onChange={setAmount}
            />
            <PrimaryButton type="submit" label="Add to list" disabled={!draft.trim()} />
          </form>
        </Dialog>
      )}
    </>
  );
  const groups =
    view === "By aisle"
      ? AISLES.map((a) => ({
          key: a.key as string,
          label: a.label as string,
          items: list.items.filter((i) => aisleOf(i.name) === a.key),
        })).filter((g) => g.items.length > 0)
      : (() => {
          const bySource = new Map<string, ShoppingItem[]>();
          for (const i of list.items) {
            const k = i.source ?? "";
            bySource.set(k, [...(bySource.get(k) ?? []), i]);
          }
          return [...bySource.entries()]
            .sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)))
            .map(([k, items]) => ({
              key: `src-${k}`,
              label: k ? k.toUpperCase() : "ADDED BY YOU",
              items,
            }));
        })();

  const startEdit = (item: ShoppingItem) => {
    setEditing(item.id);
    setEditDraft(item.name);
  };
  const saveEdit = (item: ShoppingItem) => {
    const next = editDraft.trim();
    if (next && next !== item.name) list.rename(item.id, next);
    setEditing(null);
  };

  return (
    <PageContainer pathname="/shopping-list" className="max-w-[900px] max-md:pt-3">
      <div>
      <div>
        <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Go back"
          onClick={back}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border-default bg-white"
        >
          <Icon name="arrowBack" size={20} color="var(--color-text-primary)" />
        </button>
        <span className="flex-1" />
        <button
          type="button"
          aria-label="Ask ForkThis!"
          onClick={() => meloActions.open()}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border-default bg-white hover:border-primary focus-visible:outline-2 focus-visible:outline-focus lg:hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG mark */}
          <img alt="" src="/brand/brand-orange-fork.svg" className="h-6 w-2 object-contain" />
        </button>
        </div>
        <h1 className="mt-4 text-[1.75rem] type-display leading-[38px] tracking-[-0.98px] text-brand-navy">
          Shopping List
        </h1>
      </div>
      {list.items.length === 0 ? (
        <section
          aria-label="Empty Shopping List"
          className="mt-6 flex flex-col items-center rounded-[20px] border border-border-divider bg-white px-6 py-10 text-center sm:px-12 sm:py-14"
        >
          <span aria-hidden className="flex size-16 items-center justify-center rounded-full bg-navy-soft text-primary">
            <Icon name="shoppingCart" size={28} color="currentColor" />
          </span>
          <h2 className="mt-4 text-lg type-section-title text-brand-navy">Your list is empty</h2>
          <p className="mt-1.5 max-w-sm text-[15px] leading-6 text-text-secondary">
            Open a recipe, add what you need, or add your own items to your shopping list.
          </p>
          <div className="mt-6 w-full max-w-xs">{addItem}</div>
          <Link to="/recipes" className="mt-2 flex min-h-12 items-center rounded-full px-4 type-button text-primary">
            Browse recipes
          </Link>
        </section>
      ) : (
        <>
          <section
            aria-label="Basket progress"
            className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-border-divider bg-white p-5 sm:p-6"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
              <span aria-hidden className="hidden size-14 shrink-0 items-center justify-center rounded-2xl bg-navy-soft text-primary min-[360px]:flex">
                <Icon name="shoppingCart" size={27} color="currentColor" />
              </span>
              <div className="min-w-0">
                <p role="status" className="text-lg type-section-title leading-tight tracking-[-0.3px] text-text-primary sm:text-xl">
                  {picked} of {list.items.length} in basket
                </p>
                <p className="mt-1.5 text-onb-meta type-meta text-text-secondary">
                  {recipeCount === 0
                    ? "Your own items"
                    : `From ${recipeCount} ${recipeCount === 1 ? "recipe" : "recipes"}`}
                </p>
              </div>
            </div>
            <div className="shrink-0 rounded-xl bg-navy-soft px-3 py-2 text-center text-primary">
              <span className="block text-xl type-section-title tabular-nums">{list.items.length - picked}</span>
              <span className="block text-xs type-meta">To pick up</span>
            </div>
          </section>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="sm:w-[290px]">
              <Segmented label="Group list" value={view} options={["By aisle", "By recipe"]} onChange={setView} />
            </div>
            {addItem}
          </div>
          <div className="flex flex-col">
            {groups.map((g) => (
              <section key={g.key} aria-label={g.label} className="mt-7 sm:mt-8">
                <div className="flex items-center gap-3 px-1">
                  <h2 className="min-w-0 flex-1 text-lg type-section-title text-primary">{g.label}</h2>
                  <span className="text-onb-meta type-meta tabular-nums text-text-secondary">
                    {g.items.length} {g.items.length === 1 ? "item" : "items"}
                  </span>
                </div>
                <ul className="mt-3 divide-y divide-border-divider overflow-hidden rounded-2xl border border-border-divider bg-white">
                  {g.items.map((item) =>
                    editing === item.id ? (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center gap-2 px-3 py-3 sm:px-5"
                      >
                        <form
                          className="flex min-w-0 flex-1 gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            saveEdit(item);
                          }}
                        >
                          <input
                            autoFocus
                            aria-label={`Rename ${item.name}`}
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            className="h-11 min-w-0 flex-1 rounded-full border border-border-default bg-white px-4 text-onb-body text-text-primary focus-visible:outline-2 focus-visible:outline-focus"
                          />
                          <button
                            type="submit"
                            disabled={!editDraft.trim()}
                            className="h-11 shrink-0 rounded-full bg-brand-navy px-5 type-button text-white disabled:opacity-50"
                          >
                            Save
                          </button>
                        </form>
                        <button
                          type="button"
                          onClick={() => setConfirm({ kind: "item", id: item.id, name: item.name })}
                          className="h-11 shrink-0 rounded-full px-3 type-button-secondary text-text-secondary"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(null)}
                          className="h-11 shrink-0 rounded-full px-3 type-button-secondary text-text-secondary"
                        >
                          Cancel
                        </button>
                      </li>
                    ) : (
                      <li
                        key={item.id}
                        className="flex min-h-[78px] items-center gap-1 px-3 sm:px-5"
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.checked}
                          onClick={() => list.toggle(item.id)}
                          className="flex min-h-[78px] min-w-0 flex-1 items-center gap-3 py-3.5 text-left sm:gap-4"
                        >
                          <span
                            className={cn(
                              "flex size-7 shrink-0 items-center justify-center rounded-full border-[1.5px]",
                              item.checked ? "border-selected bg-selected text-on-selected" : "border-border-default",
                            )}
                          >
                            {item.checked && (
                              <Icon name="tick" size={15} color="currentColor" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-4">
                            <span className="block min-w-0 flex-1">
                              <span
                                className={cn(
                                  "block text-base type-item-title leading-snug tracking-[-0.2px] [overflow-wrap:anywhere]",
                                  item.checked ? "text-text-neutral-500 line-through" : "text-text-primary",
                                )}
                              >
                                {item.name}
                              </span>
                              {item.source && view === "By aisle" && (
                                <span className="mt-1 block text-onb-meta type-meta text-text-secondary">
                                  {item.source}
                                </span>
                              )}
                            </span>
                            {item.quantity && (
                              <span className="mt-1.5 inline-block max-w-full rounded-lg bg-navy-soft px-2.5 py-1.5 text-[0.8125rem] type-item-title leading-snug text-primary [overflow-wrap:anywhere] sm:mt-0 sm:max-w-[40%]">
                                {item.quantity}
                              </span>
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => startEdit(item)}
                          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-navy-soft text-primary hover:bg-border-divider"
                        >
                          <Icon name="pencilEdit" size={18} color="currentColor" />
                        </button>
                      </li>
                    ),
                  )}
                </ul>
              </section>
            ))}
          </div>
          <div className="mt-6 flex max-w-md flex-col gap-3">
            <SecondaryButton
              label="Clear picked up"
              className="text-onb-body"
              onPress={() => setConfirm({ kind: "checked" })}
              disabled={picked === 0}
            />
            <SecondaryButton
              label="Clear whole list"
              className="text-onb-body"
              onPress={() => setConfirm({ kind: "all" })}
            />
          </div>
        </>
      )}
      </div>
      {confirm && (
        <ConfirmDialog
          title={
            confirm.kind === "item"
              ? `Remove ${confirm.name}?`
              : confirm.kind === "checked"
                ? "Clear picked-up items?"
                : "Clear your whole list?"
          }
          body={
            confirm.kind === "item"
              ? "It will be taken off your shopping list."
              : confirm.kind === "checked"
                ? `${picked} picked-up ${picked === 1 ? "item" : "items"} will be removed from the list.`
                : "Every item on your shopping list will be removed."
          }
          confirmLabel={confirm.kind === "item" ? "Yes, remove it" : "Yes, clear it"}
          onConfirm={() => {
            if (confirm.kind === "item") list.remove(confirm.id);
            else if (confirm.kind === "checked") list.clearChecked();
            else list.clearAll();
            setConfirm(null);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </PageContainer>
  );
}
