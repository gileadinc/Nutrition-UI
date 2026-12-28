"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
import { PageContainer } from "@/components/Layout";
import { MiniRing } from "@/components/Charts";
import { Segmented } from "@/components/Segmented";
import { ConfirmDialog } from "@/components/Collections";
import { Dialog } from "@/components/Collections/Dialog";
import { AppTextField } from "@/components/TextField";
import { CONTROL_ON } from "@/components/styles";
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
  const pct = list.items.length ? Math.round((picked / list.items.length) * 100) : 0;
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
      <PrimaryButton label="Add an item" onPress={() => setAdding(true)} />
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
    <PageContainer variant="focused" pathname="/shopping-list">
      <div className={cn(list.items.length === 0 && "md:mx-auto md:max-w-[15.5rem]")}>
      <div>
        <button
          type="button"
          aria-label="Go back"
          onClick={back}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border-default bg-white"
        >
          <Icon name="arrowBack" size={20} color="var(--color-text-primary)" />
        </button>
        <h1 className="mt-4 text-[1.75rem] type-display leading-[38px] tracking-[-0.98px] text-brand-navy">
          Shopping List
        </h1>
      </div>
      {list.items.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-[20px] border border-border-divider bg-white px-6 pb-4 pt-9 text-center">
          <span
            aria-hidden
            className="flex size-16 items-center justify-center rounded-full bg-brand-teal-soft text-positive-ink"
          >
            <Icon name="shoppingCart" size={24} color="currentColor" />
          </span>
          <h2 className="mt-4 type-section-title text-text-primary">Your list is empty</h2>
          <p className="mt-2 max-w-sm text-[15px] leading-6 text-text-secondary">
            Open a recipe, add what you need, or add your own items to your shopping list.
          </p>
          <div className="mt-5 w-full max-w-xs">{addItem}</div>
          <Link
            to="/recipes"
            className="mt-3 flex min-h-11 items-center rounded-full px-4 type-button text-brand-navy"
          >
            Browse recipes
          </Link>
        </div>
      ) : (
        <>
          <section
            aria-label="Basket progress"
            className="panel mt-5 flex items-center gap-4 px-5 py-4"
          >
            <MiniRing
              value={picked}
              goal={list.items.length}
              size={52}
              stroke={5}
              color="var(--color-brand-navy)"
              label={`${pct}% of your list is in the basket`}
            >
              <span
                aria-hidden
                className="text-[12px] type-row-figure tabular-nums text-brand-navy"
              >
                {pct}%
              </span>
            </MiniRing>
            <div className="min-w-0">
              <p className="type-section-title text-text-primary">
                {picked} of {list.items.length} in basket
              </p>
              <p className="text-onb-meta type-meta text-text-secondary">
                {recipeCount === 0
                  ? "Items you added"
                  : `From ${recipeCount} ${recipeCount === 1 ? "recipe" : "recipes"}`}
              </p>
            </div>
          </section>
          <div className="mt-4">
            <Segmented
              label="Group list"
              value={view}
              options={["By aisle", "By recipe"]}
              onChange={setView}
            />
          </div>
          <div className="mt-5 flex max-w-md flex-col gap-3">{addItem}</div>
          <div className="mt-5 flex flex-col gap-6">
            {groups.map((g) => (
              <section key={g.key}>
                <h2 className="onb-eyebrow">
                  {g.label} <span className="text-text-secondary">· {g.items.length}</span>
                </h2>
                <ul className="mt-1 border-y border-border-divider">
                  {g.items.map((item) =>
                    editing === item.id ? (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center gap-2 border-b border-border-divider py-2 last:border-b-0"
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
                        className="flex items-center border-b border-border-divider last:border-b-0"
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.checked}
                          onClick={() => list.toggle(item.id)}
                          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-3 text-left"
                        >
                          <span
                            className={cn(
                              "flex size-5 shrink-0 items-center justify-center rounded-md border",
                              item.checked ? CONTROL_ON : "border-border-default",
                            )}
                          >
                            {item.checked && (
                              <Icon name="tick" size={13} color="var(--color-on-primary)" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={cn(
                                "block text-onb-body type-item-title",
                                item.checked
                                  ? "text-text-neutral-400 line-through"
                                  : "text-text-primary",
                              )}
                            >
                              {item.name}
                            </span>
                            {item.source && (
                              <span className="block text-onb-meta type-meta text-text-secondary">
                                {item.source}
                              </span>
                            )}
                          </span>
                          {item.quantity && (
                            <span className="shrink-0 text-onb-meta type-meta text-text-secondary">
                              {item.quantity}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => startEdit(item)}
                          className="-mr-2 ml-1 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-brand-warm-gray/70"
                        >
                          <Icon name="pencilEdit" size={16} color="var(--color-text-secondary)" />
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
