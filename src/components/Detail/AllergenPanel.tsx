import { Icon } from "@/components/Icon";
import type { AllergenInfo, AllergenKey } from "@/lib/api";
import { ALLERGEN } from "@/lib/nutrition/constants";

/** Backend keys, what to call them, and the profile allergy each one matches. */
const ALLERGENS: Record<AllergenKey, { label: string; profile: string }> = {
  milk: { label: "milk", profile: ALLERGEN.dairy },
  egg: { label: "egg", profile: ALLERGEN.eggs },
  peanut: { label: "peanuts", profile: ALLERGEN.peanuts },
  tree_nut: { label: "tree nuts", profile: ALLERGEN.treeNuts },
  wheat: { label: "wheat", profile: ALLERGEN.wheat },
  gluten: { label: "gluten", profile: ALLERGEN.wheat },
  soy: { label: "soy", profile: ALLERGEN.soy },
  fish: { label: "fish", profile: ALLERGEN.fish },
  shellfish: { label: "shellfish", profile: ALLERGEN.shellfish },
  sesame: { label: "sesame", profile: ALLERGEN.sesame },
};

const names = (keys: AllergenKey[]) =>
  keys
    .map((k) => ALLERGENS[k]?.label ?? k)
    .map((n) => n.charAt(0).toUpperCase() + n.slice(1))
    .join(", ");

/**
 * What the backend knows about an item's allergens. Only `verified` is stated as fact, and
 * nothing here ever reads as "allergen-free" when the data is missing or unchecked.
 * `conflicts` is the server's `dietaryConflicts` for the signed-in person.
 */
export function AllergenPanel({
  allergens,
  userAllergies,
  conflicts = [],
  checkWith = "the label",
}: {
  allergens: AllergenInfo | null;
  userAllergies: string[];
  conflicts?: string[];
  checkWith?: "the label" | "the restaurant";
}) {
  const status = allergens?.status ?? "unknown";
  const contains = allergens?.contains ?? [];
  const mayContain = (allergens?.mayContain ?? []).filter((k) => !contains.includes(k));
  const listed = [...contains, ...mayContain];
  const listsMine =
    status !== "unknown" && listed.some((k) => userAllergies.includes(ALLERGENS[k]?.profile));
  const mine = listsMine || conflicts.length > 0;

  let title: string;
  const lines: string[] = [];
  if (status === "verified") {
    title = contains.length ? `Contains: ${names(contains)}` : "No major allergens";
    if (mayContain.length) lines.push(`May contain: ${names(mayContain)}.`);
  } else if (status === "needs_review" && listed.length) {
    title = contains.length
      ? `Contains: ${names(contains)} (not yet checked by our team)`
      : `May contain: ${names(mayContain)} (not yet checked by our team)`;
    if (contains.length && mayContain.length) lines.push(`May contain: ${names(mayContain)}.`);
  } else {
    title = "Allergens not checked yet";
    lines.push("Don’t assume it is allergen-free.");
  }
  lines.push(`Allergen information is a guide, not a guarantee. Check ${checkWith}.`);

  return (
    <div
      role="note"
      aria-label="Allergens"
      className="flex items-start gap-2.5 rounded-2xl border border-border-default p-3.5"
      style={
        mine
          ? {
              backgroundColor: "var(--color-missed-dose-surface)",
              borderColor: "color-mix(in srgb, var(--color-status-over) 35%, transparent)",
            }
          : undefined
      }
    >
      <span className="shrink-0">
        <Icon
          name={mine ? "alert" : "info"}
          size={18}
          color={mine ? "var(--color-status-over)" : "var(--color-text-secondary)"}
        />
      </span>
      <div>
        <p className="text-onb-body type-section-title text-text-primary">{title}</p>
        <p className="mt-1 text-[13px] leading-5 type-meta text-text-secondary">
          {conflicts.length > 0
            ? `Conflicts with your allergies or diet: ${conflicts.join(", ").replace(/_/g, " ")}. `
            : listsMine
              ? "Includes an allergy in your profile. "
              : ""}
          {lines.join(" ")}
        </p>
      </div>
    </div>
  );
}
