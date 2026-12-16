/**
 * A Fast Hack's order: the menu item it starts from, the changes to it, and the line said at the
 * counter. The API stores changes on the menu item as `swaps` (one string each) and the line as the
 * first entry of `whatToOrder`.
 */

export type ModKind = "add" | "remove" | "swap" | "side";

export interface Modification {
  kind: ModKind;
  item: string;
  /** Only for a swap: what replaces the item. */
  replacement: string;
}

export const MOD_LABEL: Record<ModKind, string> = { add: "Add", remove: "Remove", swap: "Swap", side: "On the side" };

const clean = (text: string) => text.trim().replace(/\s+/g, " ");

export const isComplete = (m: Modification) => !!clean(m.item) && (m.kind !== "swap" || !!clean(m.replacement));

export function encodeModification(m: Modification): string {
  const item = clean(m.item);
  if (m.kind === "add") return `Add ${item}`;
  if (m.kind === "remove") return `No ${item}`;
  if (m.kind === "side") return `${item} on the side`;
  return `Swap ${item} for ${clean(m.replacement)}`;
}

/** Reads a stored swap back. Free text written elsewhere is kept as an "Add" so nothing is lost. */
export function decodeModification(text: string): Modification {
  const value = clean(text);
  const swap = /^swap (.+?) for (.+)$/i.exec(value);
  if (swap) return { kind: "swap", item: swap[1], replacement: swap[2] };
  const remove = /^(?:no|remove) (.+)$/i.exec(value);
  if (remove) return { kind: "remove", item: remove[1], replacement: "" };
  const side = /^(.+) on the side$/i.exec(value);
  if (side) return { kind: "side", item: side[1], replacement: "" };
  const add = /^add (.+)$/i.exec(value);
  return { kind: "add", item: add ? add[1] : value, replacement: "" };
}

/** The stored string for a change; free text that was never an "Add …" stays exactly as written. */
export const storedSwaps = (mods: Modification[], original: string[]) =>
  mods.filter(isComplete).map((m) => original.find((o) => o === m.item) ?? encodeModification(m));

function join(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** "Order the crispy chicken sandwich with extra pickles." Incomplete changes are left out. */
export function orderSentence(base: string, mods: readonly Modification[]): string {
  const typed = clean(base);
  if (!typed) return "";
  // Menu names come capitalised; mid-sentence they read in lower case.
  const item = /^[A-Z][a-z]/.test(typed) ? typed.charAt(0).toLowerCase() + typed.slice(1) : typed;
  const ready = mods.filter(isComplete);
  const phrase = (m: Modification) =>
    m.kind === "add"
      ? `extra ${clean(m.item)}`
      : m.kind === "remove"
        ? `no ${clean(m.item)}`
        : m.kind === "side"
          ? `the ${clean(m.item)} on the side`
          : `${clean(m.replacement)} instead of ${clean(m.item)}`;
  const parts = (["add", "swap", "side", "remove"] as ModKind[]).flatMap((k) => ready.filter((m) => m.kind === k).map(phrase));
  const body = parts.length ? ` with ${join(parts)}` : "";
  return `Order ${/^(the|a|an)\s/i.test(item) ? item : `the ${item}`}${body}.`;
}
