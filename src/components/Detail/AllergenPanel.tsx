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

const names = (keys: AllergenKey[]) => keys.map((k) => ALLERGENS[k]?.label ?? k).join(", ");

/**
 * What the backend knows about an item's allergens. Only `verified` is stated as fact, and
 * nothing here ever reads as "allergen-free" when the data is missing or unchecked.
 */
export function AllergenPanel({
  allergens,
  userAllergies,
}: {
  allergens: AllergenInfo | null;
  userAllergies: string[];
}) {
  const status = allergens?.status ?? "unknown";
  const contains = allergens?.contains ?? [];
  const mayContain = (allergens?.mayContain ?? []).filter((k) => !contains.includes(k));
  const listed = [...contains, ...mayContain];
  const mine =
    status !== "unknown" && listed.some((k) => userAllergies.includes(ALLERGENS[k]?.profile));

  let title: string;
  let lines: string[];
  if (status === "verified") {
    title = contains.length ? `Contains ${names(contains)}` : "No major allergens listed";
    lines = mayContain.length ? [`May contain ${names(mayContain)}.`] : [];
    lines.push("Verified allergen information.");
  } else if (status === "needs_review" && listed.length) {
    title = `May contain ${names(listed)}`;
    lines = ["Not verified. Check the label or ask before you eat it."];
  } else {
    title =
      status === "needs_review" ? "Allergens not verified" : "Allergen information not available";
    lines = ["Don’t assume it is allergen-free. Check the label or ask before you eat it."];
  }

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
          {mine ? "Includes an allergy in your profile. " : ""}
          {lines.join(" ")}
        </p>
      </div>
    </div>
  );
}
