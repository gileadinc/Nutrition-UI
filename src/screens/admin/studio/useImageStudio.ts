"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adminApi, adminImagesApi, getErrorMessage } from "@/lib/api";
import type { ChatAspectRatio, ChatMode, ChatRequest, ChatResult, ImageEntityType, PreviewRequest, StyleOptions } from "@/lib/api/endpoints/adminImages";
import { toast } from "@/lib/store/toast";
import { entries, listOf, useCatalogue } from "../catalogue";
import { withRecipeContext } from "../imagePrompt";
import {
  compileStudioPrompt,
  editConstraintMessage,
  resolveBrief,
  STUDIO_NEGATIVE_PROMPT,
  angleFromPreset,
  type BriefKind,
  type Missing,
  type VisualBrief,
} from "./studioBrief";
import { customRestaurants } from "./promptSystem/restaurantStore";
import {
  allOptions,
  assetTypeOf,
  matchPreset,
  newId,
  optionError,
  pendingOptions,
  stagingKeyOf,
  type BriefMessage,
  type StudioOption,
  type StudioTurn,
} from "./studioSession";
import { cleanStyle, openAiModelKey, presetsOf, useStudioConfig } from "./styleOptions";
import { saveToLibrary } from "./useShoot";

export type StudioMode = "brief" | "studio" | "custom" | "chat";

export interface StudioSeed {
  title: string;
  kind: "recipe" | "fast_hack";
  chain?: string;
  imageUrl?: string;
  entityId?: string;
  /**
   * An image that was already generated elsewhere (e.g. the bulk runner). The studio opens with it selected, so it can
   * be checked, edited and approved here. Needs its staging keys to be approved or edited in place.
   */
  preload?: {
    src: string;
    keys?: { hero?: string; feed?: string; cook_banner?: string };
    qa?: import("@/lib/api/endpoints/adminImages").QaMetrics;
    qaProof?: string;
    model?: string;
  };
}

export interface StudioSettings {
  mode: StudioMode;
  kind: BriefKind;
  /** A restaurant preset key (`restaurantPresets[].key`). */
  restaurantKey: string;
  /** `recipes:ID` / `fast-hacks:ID` of the dish the photo is for, when the studio wasn't opened for one. */
  dishKey: string;
  /** null until the operator picks one, so the OpenAI default applies; "" is the server's own default. */
  modelKey: string | null;
  style: StyleOptions;
  /** A reference photo (image-to-image) the operator uploaded, as a data URI. */
  refData: { name: string; uri: string } | null;
  refUrl: string;
  /** Start from the photo the studio was opened with. */
  useSeedImage: boolean;
  /** Conversation only. */
  chatMode: ChatMode;
  /** Conversation only; "" is the server's own shape. */
  aspectRatio: ChatAspectRatio | "";
  /** Conversation only: keep the next turn's guidance for this restaurant. Turns itself off once sent. */
  saveRestaurant: boolean;
  count: (typeof VARIATIONS)[number];
}

const DEFAULT_SETTINGS: StudioSettings = {
  mode: "brief",
  kind: "fast_hack",
  restaurantKey: "",
  dishKey: "",
  modelKey: null,
  style: {},
  refData: null,
  refUrl: "",
  useSeedImage: false,
  chatMode: "auto",
  aspectRatio: "",
  saveRestaurant: false,
  count: 1,
};

/** How many photos one request makes. One is the default: it is the fastest. */
export const VARIATIONS = [1, 2, 4] as const;
/** Used by the free-form (custom prompt) mode, which sends the operator's words as they are. */
const CUSTOM_AVOID =
  "hands, faces, people, logos, brand marks, cutlery in action, scattered ingredients, stacked props, garnish drama, steam, black slate, marble, dark moody boards, extreme macro, dramatic low angle, shallow bokeh, flash, rim light, hard highlights, hyper-glossy AI sheen, watermark, text or numerals";

export interface Clarification {
  question: string;
  missing: Missing;
  original: string;
  answers: Partial<Record<Missing, string>>;
}

export interface DishTarget {
  entityId: string;
  kind: ImageEntityType;
  name: string;
  /** Catalogue kind for reading the item back. */
  contentKind: "recipes" | "fast-hacks";
}

/** `data:` URIs go as base64, hosted https links as a URL. Anything else isn't sent. */
function referenceOf(uri: string): Partial<PreviewRequest> {
  if (uri.startsWith("data:image/")) return { referenceImageBase64: uri };
  if (/^https:\/\/\S+$/.test(uri)) return { referenceImageUrl: uri };
  return {};
}

const imageOf = (u: { hero?: string; feed?: string } | undefined) => u?.hero ?? u?.feed;

/**
 * All of the Image Studio's conversation state and the calls it makes to the image service
 * (`/api/admin/images/*`): brief → photo → pick → refine → approve.
 */
export function useImageStudio({
  open,
  seed,
  onUsePhoto,
  onClose,
}: {
  open: boolean;
  seed?: StudioSeed;
  onUsePhoto?: (photo: { imageUrl: string; filename?: string }) => void;
  onClose: () => void;
}) {
  const { config, error: configError } = useStudioConfig();
  const cat = useCatalogue();
  const presets = useMemo(() => presetsOf(config), [config]);

  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);
  const [turns, setTurns] = useState<StudioTurn[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [clarification, setClarification] = useState<Clarification | null>(null);
  const [briefing, setBriefing] = useState<BriefMessage[]>([]);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingText, setPendingText] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [approving, setApproving] = useState(false);
  const [branchFrom, setBranchFrom] = useState<number | null>(null);

  const run = useRef(0);
  const chatSession = useRef<{ id: string; entityId: string } | null>(null);
  /** How to ask again for one option: attempt n gives a different composition. */
  const requests = useRef(new Map<string, { turnId: string; make: (attempt: number) => PreviewRequest; attempts: number }>());
  const seedKey = useRef<string | null>(null);

  const set = useCallback(<K extends keyof StudioSettings>(k: K, v: StudioSettings[K]) => setSettings((s) => ({ ...s, [k]: v })), []);

  /* ---------- the dish the photo is for ---------- */

  const dishes = useMemo(() => (cat.data ? entries(cat.data, ["recipes", "fast-hacks"]) : []), [cat.data]);

  const dish: DishTarget | null = useMemo(() => {
    if (seed?.entityId) {
      const entry = dishes.find((e) => e.item.id === seed.entityId);
      return { entityId: seed.entityId, kind: seed.kind, name: entry?.name || seed.title, contentKind: seed.kind === "fast_hack" ? "fast-hacks" : "recipes" };
    }
    const chosen = dishes.find((e) => `${e.kind}:${e.item.id}` === settings.dishKey);
    if (!chosen) return null;
    return {
      entityId: chosen.item.id,
      kind: chosen.kind === "fast-hacks" ? "fast_hack" : "recipe",
      name: chosen.name,
      contentKind: chosen.kind === "fast-hacks" ? "fast-hacks" : "recipes",
    };
  }, [seed, dishes, settings.dishKey]);

  const dishEntry = dish ? dishes.find((e) => e.item.id === dish.entityId) : undefined;
  const kind: BriefKind = dish?.kind ?? settings.kind;
  // The restaurant the dish named (via the seed) stands in until the operator picks one.
  // A restaurant added in this browser has no server preset: it gives its name, and no key is sent.
  const local = customRestaurants().find((r) => `local:${r.id}` === settings.restaurantKey);
  const restaurantKey = local ? "" : settings.restaurantKey || (seed?.chain ? (matchPreset(presets, seed.chain)?.key ?? "") : "");
  const restaurant = presets.find((p) => p.key === restaurantKey);
  const restaurantName = local?.name ?? restaurant?.displayName?.replace(/\s+Style$/i, "") ?? seed?.chain;

  const modelKey = settings.modelKey ?? openAiModelKey(config);

  /* ---------- opening with a seed ---------- */

  const reset = useCallback(() => {
    run.current += 1;
    requests.current.clear();
    chatSession.current = null;
    setTurns([]);
    setSelectedId(null);
    setEditing(false);
    setText("");
    setClarification(null);
    setBriefing([]);
    setStarted(false);
    setError(null);
    setPendingText("");
    setBranchFrom(null);
  }, []);

  useEffect(() => {
    if (!open) return;
    const key = JSON.stringify(seed ?? null);
    if (seedKey.current === key) return;
    seedKey.current = key;
    /* eslint-disable react-hooks/set-state-in-effect -- a newly opened studio starts from its seed */
    reset();
    setSettings({
      ...DEFAULT_SETTINGS,
      kind: seed?.kind === "recipe" ? "recipe" : "fast_hack",
      useSeedImage: !!seed?.imageUrl,
    });
    setText(seed?.preload ? "" : (seed?.title ?? ""));
    if (seed?.preload) {
      const option: StudioOption = {
        id: newId("opt"),
        label: "Generated image",
        slot: 0,
        state: "ready",
        src: seed.preload.src,
        keys: seed.preload.keys,
        qa: seed.preload.qa,
        qaProof: seed.preload.qaProof,
        model: seed.preload.model,
        needsWhiteEdge: true,
      };
      setTurns([{ id: newId("turn"), kind: "brief", prompt: seed.title, briefing: [], title: seed.title, options: [option] }]);
      setStarted(true);
      setSelectedId(option.id);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, seed, reset]);

  /* ---------- selection ---------- */

  const options = useMemo(() => allOptions(turns), [turns]);
  const selected = options.find((o) => o.id === selectedId) ?? null;
  const selectedTurn = turns.find((t) => t.options.some((o) => o.id === selectedId));
  const generating = turns.some((t) => t.options.some((o) => o.state === "pending")) || chatBusy;

  const patchOption = useCallback((turnId: string, optionId: string, patch: Partial<StudioOption>) => {
    setTurns((prev) =>
      prev.map((t) => (t.id !== turnId ? t : { ...t, options: t.options.map((o) => (o.id === optionId ? { ...o, ...patch } : o)) })),
    );
  }, []);

  const select = useCallback((id: string | null, edit = false) => {
    setSelectedId(id);
    setEditing(edit && !!id);
    if (edit) {
      setClarification(null);
      setBriefing([]);
      setText("");
      setError(null);
    }
  }, []);

  /* ---------- generation ---------- */

  const whiteEdgeRequired = !(settings.mode === "studio" && settings.style.surfaceStyle && settings.style.surfaceStyle !== "pure_ffffff_white");

  const seedImage = seed?.imageUrl;
  const referenceFor = useCallback((): Partial<PreviewRequest> => {
    if (settings.refData) return { referenceImageBase64: settings.refData.uri };
    if (settings.refUrl.trim()) return { referenceImageUrl: settings.refUrl.trim() };
    if (settings.useSeedImage && seedImage) return referenceOf(seedImage);
    return {};
  }, [settings.refData, settings.refUrl, settings.useSeedImage, seedImage]);

  /** Runs one option's request and writes the outcome into its slot, so a failure stays in its own tile. */
  const fill = useCallback(
    async (turnId: string, optionId: string): Promise<boolean> => {
      const entry = requests.current.get(optionId);
      if (!entry) return false;
      const token = run.current;
      patchOption(turnId, optionId, { state: "pending", error: undefined });
      try {
        const res = await adminImagesApi.preview(entry.make(entry.attempts));
        if (token !== run.current) return false;
        const src = imageOf(res.urls);
        if (!src || !res.stagingKeys) throw new Error("The image service returned no image. Try again.");
        patchOption(turnId, optionId, { state: "ready", src, keys: res.stagingKeys, qaProof: res.urls?.qa_proof, qa: res.qaMetrics, model: res.usedModelKey, error: undefined });
        return true;
      } catch (e) {
        if (token !== run.current) return false;
        patchOption(turnId, optionId, { state: "failed", error: optionError(e) });
        return false;
      }
    },
    [patchOption],
  );

  const retry = useCallback(
    (optionId: string) => {
      const entry = requests.current.get(optionId);
      if (!entry || generating) return;
      entry.attempts += 1;
      void fill(entry.turnId, optionId);
    },
    [fill, generating],
  );

  const stopWaiting = useCallback(() => {
    run.current += 1;
    setChatBusy(false);
    setTurns((prev) =>
      prev.map((t) => ({
        ...t,
        options: t.options.map((o) => (o.state === "pending" ? { ...o, state: "failed" as const, error: "Stopped waiting. Retry this option to ask again." } : o)),
      })),
    );
  }, []);

  const startTurn = useCallback(
    (turn: StudioTurn, make: (slot: number, attempt: number) => PreviewRequest, onSettled?: (results: boolean[]) => void) => {
      setTurns((prev) => [...prev, turn]);
      setStarted(true);
      for (const o of turn.options) {
        requests.current.set(o.id, { turnId: turn.id, make: (attempt) => make(o.slot, attempt), attempts: 0 });
      }
      setEditing(false);
      // Defer so the turn is in state before slots report back.
      queueMicrotask(() => void Promise.all(turn.options.map((o) => fill(turn.id, o.id))).then((r) => onSettled?.(r)));
    },
    [fill],
  );

  const targetFor = useCallback(
    (title: string): Pick<PreviewRequest, "entityId" | "entityType" | "assetType" | "title"> => ({
      ...(dish && { entityId: dish.entityId }),
      entityType: kind,
      assetType: assetTypeOf(kind),
      ...(!dish && { title }),
    }),
    [dish, kind],
  );

  const catalogueContext = useCallback(() => {
    if (!dishEntry) return undefined;
    return {
      title: dishEntry.name,
      description: typeof dishEntry.item.description === "string" ? dishEntry.item.description : undefined,
      category: typeof dishEntry.item.category === "string" ? dishEntry.item.category : undefined,
      ingredients: listOf(dishEntry.item.ingredients),
    };
  }, [dishEntry]);

  const runBrief = useCallback(
    (brief: VisualBrief, original: string, briefMessages: BriefMessage[]) => {
      const camera = brief.cameraAngle;
      const style = cleanStyle(settings.style);
      const turn: StudioTurn = {
        id: newId("turn"),
        kind: "brief",
        prompt: briefMessages.length ? "" : original,
        briefing: briefMessages,
        title: brief.dish,
        brief,
        options: pendingOptions(settings.count, true),
        promptUsed: compileStudioPrompt(brief, 0),
      };
      setSelectedId(null);
      startTurn(turn, (slot, attempt) => ({
        ...targetFor(brief.dish),
        ...style,
        cameraAngle: camera,
        customPrompt: compileStudioPrompt(brief, slot + turn.options.length * attempt),
        customNegativePrompt: STUDIO_NEGATIVE_PROMPT,
        ...(brief.kind === "fast_hack" && restaurantKey && { restaurantKey }),
        ...(modelKey && { modelKey }),
        ...referenceFor(),
      }));
    },
    [settings.style, settings.count, restaurantKey, modelKey, startTurn, targetFor, referenceFor],
  );

  const runStudioRules = useCallback(() => {
    if (!dish) return;
    const style = cleanStyle(settings.style);
    const turn: StudioTurn = {
      id: newId("turn"),
      kind: "studio",
      prompt: "",
      briefing: [],
      title: dish.name,
      options: pendingOptions(settings.count, whiteEdgeRequired),
      promptUsed: "Built by the image service from this dish’s saved details and the studio rules.",
    };
    setSelectedId(null);
    startTurn(turn, () => ({
      ...targetFor(dish.name),
      ...style,
      ...(dish.kind === "fast_hack" && restaurantKey && !style.restaurantKey && { restaurantKey }),
      ...(modelKey && { modelKey }),
      ...referenceFor(),
    }));
  }, [dish, settings.style, settings.count, restaurantKey, modelKey, whiteEdgeRequired, startTurn, targetFor, referenceFor]);

  const runCustom = useCallback(
    (prompt: string) => {
      const ctx = catalogueContext();
      const full = ctx ? withRecipeContext(prompt, ctx) : prompt.trim();
      const title = dish?.name ?? prompt.trim().slice(0, 80);
      const turn: StudioTurn = {
        id: newId("turn"),
        kind: "custom",
        prompt: prompt.trim(),
        briefing: [],
        title,
        options: pendingOptions(settings.count, true),
        promptUsed: full,
      };
      setSelectedId(null);
      startTurn(turn, () => ({
        ...targetFor(title),
        ...cleanStyle(settings.style),
        customPrompt: full,
        customNegativePrompt: CUSTOM_AVOID,
        ...(modelKey && { modelKey }),
        ...referenceFor(),
      }));
    },
    [catalogueContext, dish, startTurn, targetFor, settings.style, settings.count, modelKey, referenceFor],
  );

  const runEdit = useCallback(
    (instruction: string) => {
      if (!selected || !selectedTurn) return;
      const key = stagingKeyOf(selected);
      const sourceTitle = selectedTurn.title;
      const turn: StudioTurn = {
        id: newId("turn"),
        kind: "edit",
        prompt: instruction,
        briefing: [],
        title: sourceTitle,
        brief: selectedTurn.brief,
        options: pendingOptions(1, selected.needsWhiteEdge).map((o) => ({ ...o, label: "Edited image" })),
        sourceOptionId: selected.id,
      };
      const optionId = turn.options[0].id;
      startTurn(
        turn,
        () => ({
          ...targetFor(sourceTitle),
          ...(key ? { sourceStagingKey: key } : referenceOf(selected.src ?? "")),
          customPrompt: instruction,
          editStrength: settings.style.editStrength ?? 0.65,
          ...(selectedTurn.brief && { cameraAngle: selectedTurn.brief.cameraAngle }),
          ...(modelKey && { modelKey }),
        }),
        ([ok]) => {
          // Show the edited image as soon as it lands.
          if (ok) setSelectedId(optionId);
        },
      );
    },
    [selected, selectedTurn, startTurn, targetFor, settings.style.editStrength, modelKey],
  );

  const runChat = useCallback(
    async (message: string, base: number | null = branchFrom, source?: { key?: string; optionId: string }) => {
      if (!dish) return;
      const token = run.current;
      setChatBusy(true);
      setPendingText(message);
      setError(null);
      setStarted(true);
      try {
        const session = chatSession.current?.entityId === dish.entityId ? chatSession.current : null;
        // The current photo only opens a conversation; a picked reference goes with the turn it was added to.
        const reference = settings.refData || settings.refUrl.trim() || !session ? referenceFor() : {};
        const { surfaceStyle, cameraAngle, editStrength, guidanceScale, numInferenceSteps, seed: styleSeed } = cleanStyle(settings.style);
        const forRestaurant = dish.kind === "fast_hack" && restaurantKey;
        const body: ChatRequest = {
          message,
          ...(session
            ? { sessionId: session.id, ...(base !== null && { baseTurnIndex: base }) }
            : { entityType: dish.kind, entityId: dish.entityId }),
          assetType: assetTypeOf(dish.kind),
          ...(modelKey && { modelKey }),
          ...(settings.chatMode !== "auto" && { mode: settings.chatMode }),
          ...(settings.aspectRatio && { aspectRatio: settings.aspectRatio }),
          ...cleanStyle({ surfaceStyle, cameraAngle, editStrength, guidanceScale, numInferenceSteps, seed: styleSeed }),
          ...(forRestaurant && { restaurantKey }),
          ...(forRestaurant && settings.saveRestaurant && { saveToRestaurantLibrary: true }),
          ...reference,
          ...(source?.key && { sourceStagingKey: source.key }),
        };
        const res: ChatResult = await adminImagesApi.chat(body);
        if (token !== run.current) return;
        chatSession.current = { id: res.sessionId, entityId: dish.entityId };
        const src = imageOf(res.urls);
        const reply = typeof res.assistantReply === "string" ? res.assistantReply : undefined;
        const option: StudioOption = {
          id: newId("opt"),
          label: `Turn ${res.turnIndex + 1}`,
          slot: 0,
          state: src ? "ready" : "failed",
          src,
          keys: res.stagingKeys,
          qaProof: res.urls?.qa_proof,
          qa: res.qaMetrics,
          model: res.usedModelKey,
          error: src ? undefined : "No image came back for this turn.",
          needsWhiteEdge: true,
        };
        const turn: StudioTurn = {
          id: newId("turn"),
          kind: "chat",
          prompt: message,
          briefing: [],
          title: dish.name,
          reply,
          // A reply with no image is the studio asking something back, not a failure.
          options: !src && reply ? [] : [option],
          chat: { sessionId: res.sessionId, turnIndex: res.turnIndex },
          ...(source && { sourceOptionId: source.optionId }),
        };
        setTurns((prev) => [...prev, turn]);
        if (src) setSelectedId(option.id);
        setEditing(false);
        setBranchFrom(null);
        setText("");
        setSettings((s) => ({ ...s, refData: null, refUrl: "", saveRestaurant: false }));
      } catch (e) {
        if (token === run.current) setError(getErrorMessage(e));
      } finally {
        if (token === run.current) {
          setChatBusy(false);
          setPendingText("");
        }
      }
    },
    [dish, branchFrom, settings, modelKey, restaurantKey, referenceFor],
  );

  /* ---------- changing the selected image ---------- */

  /** True when the change was sent; false leaves the words where they are, with the reason in `error`. */
  const refine = useCallback(
    (instruction: string): boolean => {
      if (!selected || generating) return false;
      setError(null);
      if (selectedTurn?.kind === "chat" || settings.mode === "chat") {
        if (!dish) {
          setError("Conversation mode edits a saved dish’s image. Choose the dish first.");
          return false;
        }
        // The server only knows images from the live conversation; anything else has to be named.
        const known = !!selectedTurn?.chat && chatSession.current?.entityId === dish.entityId;
        void runChat(instruction, selectedTurn?.chat?.turnIndex ?? null, { optionId: selected.id, ...(!known && { key: stagingKeyOf(selected) }) });
        return true;
      }
      const constraint = selected.needsWhiteEdge ? editConstraintMessage(instruction) : undefined;
      if (constraint) {
        setError(constraint);
        return false;
      }
      runEdit(instruction);
      return true;
    },
    [selected, selectedTurn, generating, settings.mode, dish, runChat, runEdit],
  );

  /** The ready option right before the selected one's turn, for "Restore previous image". */
  const previousOption = useMemo(() => {
    if (!selectedTurn) return null;
    const turnIndex = turns.findIndex((t) => t.id === selectedTurn.id);
    for (let i = turnIndex - 1; i >= 0; i--) {
      const ready = turns[i].options.find((o) => o.state === "ready" && o.src);
      if (ready) return ready;
    }
    return null;
  }, [turns, selectedTurn]);

  /** Selects the photo from just before the current edit, so a change can be undone without retyping it. */
  const restorePrevious = useCallback(() => {
    if (!previousOption || generating) return;
    select(previousOption.id, true);
  }, [previousOption, generating, select]);

  /* ---------- the composer's submit ---------- */

  const submit = useCallback(() => {
    const answer = text.trim();
    if (generating) return;
    setError(null);

    if (editing && selected) {
      if (answer && refine(answer)) setText("");
      return;
    }

    if (settings.mode === "studio") {
      if (!dish) return setError("Choose the dish to shoot first.");
      setText("");
      runStudioRules();
      return;
    }
    if (settings.mode === "chat") {
      if (!dish) return setError("Conversation mode edits a saved dish’s image. Choose the dish first.");
      if (!answer) return;
      setText("");
      void runChat(answer);
      return;
    }
    if (!answer) return;
    if (settings.mode === "custom") {
      setText("");
      runCustom(answer);
      return;
    }

    // Brief mode.
    if (!clarification) {
      const constraint = editConstraintMessage(answer);
      if (constraint && /background|backdrop|packaging/i.test(answer)) return setError(constraint);
    }
    const original = clarification?.original || answer;
    const answers = clarification ? { ...clarification.answers, [clarification.missing]: answer } : {};
    const resolved = resolveBrief({
      kind,
      text: original,
      restaurant: restaurantName,
      presetAngle: angleFromPreset(restaurant?.defaultCameraAngle),
      answers,
    });
    const userMessage: BriefMessage = { author: "user", text: answer };
    setStarted(true);
    if ("question" in resolved) {
      setClarification({ question: resolved.question, missing: resolved.missing, original, answers });
      setBriefing((prev) => [...prev, userMessage, { author: "studio", text: resolved.question }]);
      setText("");
      return;
    }
    const messages = clarification ? [...briefing, userMessage] : [];
    setClarification(null);
    setBriefing([]);
    setText("");
    runBrief(resolved.brief, original, messages);
  }, [text, generating, editing, selected, settings.mode, dish, kind, restaurantName, restaurant, clarification, briefing, refine, runChat, runStudioRules, runCustom, runBrief]);

  /* ---------- keeping and using an image ---------- */

  const saveOption = useCallback(async (option: StudioOption, title: string) => {
    if (!option.src) return;
    try {
      await saveToLibrary(option.src, title || "Generated image");
      toast.success("Saved to the media library.", { body: "The library is kept in this browser only." });
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  }, []);

  /** Approves an image for a dish (copies the staged crops to permanent storage and sets the record's image). */
  const approveOption = useCallback(
    async (option: StudioOption, target: DishTarget): Promise<boolean> => {
      const keys = option.keys;
      if (!keys || approving) return false;
      setApproving(true);
      setError(null);
      try {
        await adminImagesApi.approve([{ entityType: target.kind, entityId: target.entityId, stagingKeys: keys }]);
        setTurns((prev) => prev.map((t) => ({ ...t, options: t.options.map((o) => (o.id === option.id ? { ...o, approvedFor: target.name } : o)) })));
        toast.success(`Image saved to ${target.name}.`, { body: "The item’s image was updated. Its publication status didn’t change." });
        if (onUsePhoto) {
          // Hand back the permanent link the record now holds; fall back to the staged one.
          const fresh = await adminApi.get(target.contentKind, target.entityId).catch(() => null);
          const url = typeof fresh?.imageUrl === "string" && fresh.imageUrl ? fresh.imageUrl : (option.src ?? "");
          if (url) onUsePhoto({ imageUrl: url, filename: `${target.name}.jpg` });
          onClose();
        }
        return true;
      } catch (e) {
        setError(getErrorMessage(e));
        return false;
      } finally {
        setApproving(false);
      }
    },
    [approving, onUsePhoto, onClose],
  );

  /** Hands an image straight back to whoever opened the studio, without approving it (a temporary link). */
  const useTemporary = useCallback(
    (option: StudioOption) => {
      if (!option.src || !onUsePhoto) return;
      onUsePhoto({ imageUrl: option.src, filename: `${selectedTurn?.title || "photo"}.jpg` });
      onClose();
    },
    [onUsePhoto, onClose, selectedTurn?.title],
  );

  /** Reopen a saved conversation. Requests that were still running are marked interrupted. */
  const restore = useCallback((saved: { turns: StudioTurn[]; selectedId: string | null }) => {
    run.current += 1;
    requests.current.clear();
    chatSession.current = null;
    setTurns(
      saved.turns.map((t) => ({
        ...t,
        options: t.options.map((o) =>
          o.state === "pending"
            ? { ...o, state: "failed" as const, error: "This request was interrupted. Ask again to retry." }
            : o,
        ),
      })),
    );
    setSelectedId(saved.selectedId);
    setEditing(false);
    setText("");
    setClarification(null);
    setBriefing([]);
    setStarted(true);
    setError(null);
    setPendingText("");
  }, []);

  return {
    config,
    modelKey,
    configError,
    presets,
    catalogue: { loading: !cat.data && !cat.error, error: cat.error, dishes },
    settings,
    set,
    dish,
    dishLocked: !!seed?.entityId,
    kind,
    restaurantName,
    restaurantKey,
    /** What the restaurant field shows, including one added in this browser. */
    restaurantChoice: local ? settings.restaurantKey : restaurantKey,
    turns,
    options,
    selected,
    selectedTurn,
    select,
    editing,
    text,
    setText,
    clarification,
    briefing,
    started,
    error,
    setError,
    pendingText,
    generating,
    approving,
    branchFrom,
    setBranchFrom,
    submit,
    refine,
    previousOption,
    restorePrevious,
    retry,
    stopWaiting,
    reset,
    restore,
    selectedId,
    saveOption,
    approveOption,
    useTemporary,
    canUse: !!onUsePhoto,
  };
}

export type ImageStudio = ReturnType<typeof useImageStudio>;
