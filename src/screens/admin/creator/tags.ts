/**
 * The API has no field for a Fast Hack's meal category or a recipe's difficulty, so the creator keeps
 * them as ordinary goal tags and shows them as their own controls.
 */
export const DIFFICULTIES = ["Easy", "Medium", "Hard"];

const isOne = (choices: readonly string[]) => (tag: string) => {
  const t = tag.trim().toLowerCase();
  return choices.some((c) => c.toLowerCase() === t);
};

/** The chosen value among `choices`, spelled as the list spells it. */
export function pickedTag(tags: string, choices: readonly string[]): string {
  const found = tags.split("\n").find(isOne(choices));
  return found ? choices.find((c) => c.toLowerCase() === found.trim().toLowerCase())! : "";
}

/** The other tags, keeping empty rows so a list editor can hold one being typed. */
export function otherTags(tags: string, choices: readonly string[]): string {
  const match = isOne(choices);
  return tags.split("\n").filter((t) => !match(t)).join("\n");
}

/** The tags with `value` as the only one of `choices` (none when empty). */
export function withPicked(tags: string, choices: readonly string[], value: string): string {
  return [...otherTags(tags, choices).split("\n").filter((t) => t.trim()), ...(value ? [value] : [])].join("\n");
}

/** Typed tags replaced, keeping the chosen category or difficulty. */
export function withOthers(tags: string, choices: readonly string[], others: string): string {
  const picked = pickedTag(tags, choices);
  return picked ? `${others}\n${picked}` : others;
}
