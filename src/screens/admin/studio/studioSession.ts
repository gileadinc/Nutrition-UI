import type { ImageEntityType, QaMetrics, RestaurantPreset } from "@/lib/api/endpoints/adminImages";
import type { VisualBrief } from "./studioBrief";

/** What one generated image is, in the Image Studio's conversation. */
export type OptionState = "pending" | "ready" | "failed";

export interface StudioOption {
  id: string;
  /** "Option 1" … within its turn. */
  label: string;
  slot: number;
  state: OptionState;
  src?: string;
  keys?: { hero?: string; feed?: string; cook_banner?: string };
  qaProof?: string;
  qa?: QaMetrics;
  model?: string;
  error?: string;
  /** The house rule: pure white to the outer edge. Off only when a non-white surface was chosen on purpose. */
  needsWhiteEdge: boolean;
  /** The catalogue item this was approved for, once it was. */
  approvedFor?: string;
}

export interface BriefMessage {
  author: "user" | "studio";
  text: string;
}

export type TurnKind = "brief" | "studio" | "custom" | "edit" | "chat";

export interface StudioTurn {
  id: string;
  kind: TurnKind;
  /** What the person asked for. */
  prompt: string;
  /** The clarifying questions and answers that led to this turn. */
  briefing: BriefMessage[];
  /** The dish or subject shown in the turn heading. */
  title: string;
  brief?: VisualBrief;
  /** The studio's own words (chat turns). */
  reply?: string;
  options: StudioOption[];
  /** An edit starts from another option. */
  sourceOptionId?: string;
  /** The prompt sent for option 1, shown in "Prompt used" so no guardrail is hidden. */
  promptUsed?: string;
  chat?: { sessionId: string; turnIndex: number };
}

export const allOptions = (turns: StudioTurn[]): StudioOption[] => turns.flatMap((t) => t.options);

export const readyOptions = (turns: StudioTurn[]) => allOptions(turns).filter((o) => o.state === "ready" && o.src);

/** The key the approve step and an edit start from. */
export const stagingKeyOf = (o: Pick<StudioOption, "keys">) => o.keys?.hero ?? o.keys?.feed;

/** The outer edge failed the automatic white check: this image can't be approved as it is. */
export const failsWhiteEdge = (o: Pick<StudioOption, "qa" | "needsWhiteEdge">) => o.needsWhiteEdge && o.qa?.whiteEdgeVerified === false;

export interface ApprovalInput {
  option: Pick<StudioOption, "qa" | "needsWhiteEdge" | "keys" | "state" | "approvedFor">;
  /** Five-check sign-off ticked. */
  checked: number;
  total: number;
  alt: string;
  hasDish: boolean;
}

/** Everything still standing between this image and approval, in plain words. Empty means ready. */
export function approvalBlockers({ option, checked, total, alt, hasDish }: ApprovalInput): string[] {
  const out: string[] = [];
  if (option.state !== "ready" || !stagingKeyOf(option)) out.push("This image has no saved copy to approve. Generate it again.");
  if (failsWhiteEdge(option)) out.push("The outer edge isn’t pure white, so this image can’t be approved. Edit it or try another option.");
  if (!hasDish) out.push("Choose the dish this photo is for.");
  if (checked < total) out.push(`Tick all ${total} checks (${checked} done).`);
  if (!alt.trim()) out.push("Add alt text.");
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[’']s?\b/g, "").replace(/\s+style$/i, "").replace(/[^a-z0-9]/g, "");

/** The restaurant preset for a chain name typed anywhere ("Chick-fil-A", "chickfila"). */
export function matchPreset(presets: RestaurantPreset[], chain: string | undefined): RestaurantPreset | undefined {
  const want = norm(chain ?? "");
  if (!want) return undefined;
  return presets.find((p) => norm(p.key) === want || norm(p.displayName ?? "") === want);
}

export const entityTypeOf = (kind: "recipe" | "fast_hack"): ImageEntityType => kind;
export const assetTypeOf = (kind: "recipe" | "fast_hack") => (kind === "fast_hack" ? ("fast_hack" as const) : ("dish_hero" as const));

/** A short, honest line for a failed or stopped option. */
export const optionError = (e: unknown, fallback = "Image generation failed. Try again.") =>
  e instanceof Error && e.message.trim() ? e.message : fallback;

let counter = 0;
export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}`;

export function pendingOptions(count: number, needsWhiteEdge: boolean, first = 1): StudioOption[] {
  return Array.from({ length: count }, (_, i) => ({
    id: newId("opt"),
    label: `Option ${first + i}`,
    slot: i,
    state: "pending" as const,
    needsWhiteEdge,
  }));
}
