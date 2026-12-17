"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { adminImagesApi, getErrorMessage } from "@/lib/api";
import type { ChatResult, ChatTurn, ImageEntityType, StyleOptions } from "@/lib/api/endpoints/adminImages";
import { useSearchParams } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { entries, useCatalogue } from "../catalogue";
import { Button } from "../primitives";
import { FIELD } from "../ui";
import { QaChecks } from "./QaChecks";
import { StyleOptionsPanel } from "./StyleOptionsPanel";
import { instructionFor, choicesFor, SELECTORS, useStudioConfig, type SelectorField } from "./styleOptions";
import { ProductionNav } from "./ProductionNav";
import { saveToLibrary } from "./useShoot";

/** One round of the conversation: what was asked, what the studio said, and the image it made. */
interface Round {
  index: number;
  asked?: string;
  reply?: string;
  turn: ChatTurn;
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** The turn's own record of what was asked; the field name isn't documented, so a few are tried. */
function askedIn(t: ChatTurn): string | undefined {
  for (const k of ["message", "userMessage", "instruction", "userInstruction", "userText", "prompt"]) {
    const v = text(t[k]);
    if (v) return v;
  }
  return undefined;
}

const imageOf = (t: ChatTurn) => t.urls?.hero ?? t.urls?.feed;

function roundsFrom(turns: ChatTurn[], asked: Record<number, string>): Round[] {
  return turns
    .map((t) => ({ index: t.turnIndex, asked: askedIn(t) ?? asked[t.turnIndex], reply: text(t.assistantReply), turn: t }))
    .sort((a, b) => a.index - b.index);
}

const ENTITY_LABEL: Record<ImageEntityType, string> = { recipe: "Recipe", fast_hack: "Fast hack" };

const STARTERS = [
  "Make it look golden brown and freshly made",
  "Add a few fresh herbs on top",
  "Show it on a pure white background from directly overhead",
];

export function Chat() {
  const [params, setParams] = useSearchParams();
  const sessionParam = params.get("session") ?? "";
  const { config } = useStudioConfig();
  const cat = useCatalogue();

  const [sessionId, setSessionId] = useState(sessionParam);
  const [entity, setEntity] = useState<{ type: ImageEntityType; id: string } | null>(null);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [branchFrom, setBranchFrom] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [styleDraft, setStyleDraft] = useState<StyleOptions>({});
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(!!sessionParam);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const asked = useRef<Record<number, string>>({});
  const bottom = useRef<HTMLDivElement>(null);

  // Start form
  const [type, setType] = useState<ImageEntityType>("recipe");
  const [dishId, setDishId] = useState("");

  const dishes = useMemo(() => (cat.data ? entries(cat.data, [type === "recipe" ? "recipes" : "fast-hacks"]) : []), [cat.data, type]);
  const dishName = useMemo(() => {
    if (!entity || !cat.data) return "";
    return entries(cat.data, [entity.type === "recipe" ? "recipes" : "fast-hacks"]).find((e) => e.item.id === entity.id)?.name ?? "";
  }, [entity, cat.data]);

  // Reload the thread after a refresh or from a shared link.
  useEffect(() => {
    if (!sessionParam) return;
    let off = false;
    adminImagesApi
      .getChatSession(sessionParam)
      .then((s) => {
        if (off) return;
        const turns = s.turns ?? [];
        setSessionId(s.sessionId ?? sessionParam);
        if (s.entityType && s.entityId) setEntity({ type: s.entityType, id: s.entityId });
        const next = roundsFrom(turns, asked.current);
        setRounds(next);
        setSelected(next.at(-1)?.index ?? null);
      })
      .catch((e) => !off && setError(`Couldn’t reload that conversation. ${getErrorMessage(e)}`))
      .finally(() => !off && setLoading(false));
    return () => {
      off = true;
    };
    // Only on first load: later turns update the thread directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [rounds.length, pending]);

  const current = rounds.find((r) => r.index === selected) ?? rounds.at(-1);
  const started = !!sessionId || rounds.length > 0;

  async function send(message: string) {
    const msg = message.trim();
    if (!msg || pending) return;
    if (!started && !(dishId && !!dishes.find((d) => d.item.id === dishId))) return;
    setPending(true);
    setError(null);
    try {
      const body = started
        ? { sessionId, message: msg, ...(branchFrom !== null && { baseTurnIndex: branchFrom }) }
        : { entityType: type, entityId: dishId, message: msg };
      const res: ChatResult = await adminImagesApi.chat(body);
      asked.current[res.turnIndex] = msg;
      const turns = res.turns?.length ? res.turns : [...rounds.map((r) => r.turn), res];
      // A result carries its own reply and images even when `turns` doesn't repeat them.
      const merged = turns.map((t) => (t.turnIndex === res.turnIndex ? { ...t, ...res, turns: undefined } : t));
      setRounds(roundsFrom(merged as ChatTurn[], asked.current));
      setSelected(res.turnIndex);
      setBranchFrom(null);
      setDraft("");
      setStyleDraft({});
      if (!started) setEntity({ type, id: dishId });
      if (res.sessionId && res.sessionId !== sessionId) {
        setSessionId(res.sessionId);
        setParams({ tab: "chat", session: res.sessionId }, { replace: true });
      }
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setPending(false);
    }
  }

  function addStyleToMessage() {
    const lines = SELECTORS.flatMap(({ field }) => {
      const key = styleDraft[field as SelectorField];
      const choice = key ? choicesFor(config, field).find((c) => c.key === key) : undefined;
      return choice ? [instructionFor(field, choice)] : [];
    });
    if (lines.length === 0) return;
    setDraft((d) => [d.trim().replace(/[.]+$/, ""), ...lines].filter(Boolean).join(". "));
    setStyleDraft({});
  }

  const keys = current?.turn.stagingKeys;
  const canPublish = !!entity && !!(keys?.hero || keys?.feed);

  async function publish() {
    if (!entity || !keys || busy) return;
    if (!window.confirm(`Use this image for ${dishName || "this dish"}? It shows straight away if the dish is published.`)) return;
    setBusy(true);
    setError(null);
    try {
      await adminImagesApi.approve([{ entityType: entity.type, entityId: entity.id, stagingKeys: keys }]);
      toast.success(`Saved to ${dishName || "the dish"}.`);
    } catch (e) {
      setError(getErrorMessage(e));
    }
    setBusy(false);
  }

  async function keep() {
    const src = current && imageOf(current.turn);
    if (!src || busy) return;
    setBusy(true);
    try {
      await saveToLibrary(src, dishName || "Generated image");
      toast.success("Saved to the media library.");
    } catch (e) {
      setError(getErrorMessage(e));
    }
    setBusy(false);
  }

  function startOver() {
    if (rounds.length && !window.confirm("Start a new conversation? This one stays available from its link.")) return;
    setSessionId("");
    setEntity(null);
    setRounds([]);
    setSelected(null);
    setBranchFrom(null);
    setDraft("");
    setError(null);
    asked.current = {};
    setParams({ tab: "chat" }, { replace: true });
  }

  return (
    <div className="flex flex-col gap-5">
      <ProductionNav active="chat" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-brand-navy">Image chat</h1>
          <p className="text-sm text-text-secondary">
            Start from a dish, then ask for changes in plain English. The studio keeps its framing rules and edits the current image, or makes a fresh variant when you change the angle or backdrop.
          </p>
        </div>
        {started && (
          <Button variant="secondary" size="sm" onClick={startOver}>
            New conversation
          </Button>
        )}
      </div>

      {loading ? (
        <p role="status" className="text-sm text-text-secondary">
          Loading the conversation…
        </p>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <section aria-label="Conversation" className="flex min-w-0 flex-col gap-4">
            {!started && (
              <div className="flex flex-col gap-4 rounded-2xl border border-border-default bg-white p-5">
                <h2 className="text-lg font-bold text-brand-navy">Choose a dish</h2>
                <div role="group" aria-label="Type" className="flex w-fit gap-1 rounded-lg bg-[var(--admin-icon-well)] p-1">
                  {(["recipe", "fast_hack"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={type === t}
                      onClick={() => {
                        setType(t);
                        setDishId("");
                      }}
                      className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", type === t ? "bg-[var(--admin-selected)] text-[var(--admin-on-selected)]" : "text-brand-navy")}
                    >
                      {type === t && "✓ "}
                      {ENTITY_LABEL[t]}
                    </button>
                  ))}
                </div>
                <label className="block text-xs font-semibold text-text-primary">
                  Dish
                  <select value={dishId} onChange={(e) => setDishId(e.target.value)} className={cn(FIELD, "mt-1")}>
                    <option value="">{cat.data ? "Choose a dish" : "Loading…"}</option>
                    {dishes.map((d) => (
                      <option key={d.item.id} value={d.item.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
                {cat.error && (
                  <p role="alert" className="text-xs text-error-ink">
                    {cat.error}
                  </p>
                )}
                <div>
                  <p className="text-xs font-semibold text-text-primary">Try one of these, or write your own below</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {STARTERS.map((s) => (
                      <button key={s} type="button" onClick={() => setDraft(s)} className="rounded-full border border-border-default px-2.5 py-1 text-[11px] font-semibold text-brand-navy hover:bg-navy-soft">
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {rounds.length > 0 && (
              <ol aria-label="Turns" className="flex flex-col gap-4">
                {rounds.map((r) => {
                  const src = imageOf(r.turn);
                  const on = current?.index === r.index;
                  return (
                    <li key={r.index} className="flex flex-col gap-2">
                      {r.asked && (
                        <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-brand-navy px-3.5 py-2 text-sm text-white">
                          <span className="sr-only">You: </span>
                          {r.asked}
                        </p>
                      )}
                      <div className={cn("max-w-[95%] rounded-2xl rounded-bl-sm border bg-white p-3", on ? "border-brand-navy" : "border-border-default")}>
                        {r.reply && (
                          <p className="text-sm text-text-primary">
                            <span className="sr-only">Studio: </span>
                            {r.reply}
                          </p>
                        )}
                        {src ? (
                          <button type="button" aria-pressed={on} aria-label={`Select the image from turn ${r.index + 1}`} onClick={() => setSelected(r.index)} className="mt-2 block w-full max-w-md">
                            <AppImage src={src} alt={`${dishName || "Dish"}, turn ${r.index + 1}${r.asked ? `: ${r.asked}` : ""}`} className="aspect-[4/3] w-full rounded-xl object-cover" />
                          </button>
                        ) : (
                          <p className="mt-2 text-xs text-text-secondary">No image came back for this turn.</p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-text-secondary">
                          <span>Turn {r.index + 1}</span>
                          {r.turn.usedModelKey && <span>· {r.turn.usedModelKey}</span>}
                          <button
                            type="button"
                            onClick={() => {
                              setBranchFrom(r.index);
                              setSelected(r.index);
                            }}
                            className="font-semibold text-brand-navy underline-offset-2 hover:underline"
                          >
                            Branch from here
                          </button>
                          {src && (
                            <a href={src} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline-offset-2 hover:underline">
                              Open full size
                            </a>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {pending && (
              <p role="status" className="flex items-center gap-2 text-sm text-text-secondary">
                <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                Making your image. This can take up to a minute.
              </p>
            )}
            {error && (
              <p role="alert" className="text-xs text-error-ink">
                {error}
              </p>
            )}
            <div ref={bottom} />

            <form
              className="flex flex-col gap-2 rounded-2xl border border-border-default bg-white p-4"
              onSubmit={(e) => {
                e.preventDefault();
                void send(draft);
              }}
            >
              {branchFrom !== null && (
                <p className="flex flex-wrap items-center gap-2 rounded-lg bg-navy-soft px-3 py-1.5 text-xs text-brand-navy">
                  <Icon name="sparkles" size={14} /> Making a new variant from turn {branchFrom + 1}, not the latest image.
                  <button type="button" onClick={() => setBranchFrom(null)} className="font-semibold underline-offset-2 hover:underline">
                    Cancel
                  </button>
                </p>
              )}
              <label className="block text-xs font-semibold text-text-primary">
                {started ? "Ask for a change" : "What should the image look like?"}
                <textarea
                  rows={3}
                  value={draft}
                  disabled={pending}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      void send(draft);
                    }
                  }}
                  placeholder={started ? "e.g. Add a light drizzle of maple syrup on top" : "e.g. Make the pancakes golden brown with a few fresh blueberries"}
                  className={cn(FIELD, "mt-1 font-normal")}
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-text-secondary">Each turn is a paid generation. Ctrl or ⌘ + Enter to send.</span>
                <Button type="submit" icon="sparkles" loading={pending} disabled={!draft.trim() || (!started && !dishId)}>
                  {started ? "Send" : "Start"}
                </Button>
              </div>
            </form>
          </section>

          <aside aria-label="Selected image and options" className="flex flex-col gap-4 xl:sticky xl:top-4">
            {current && imageOf(current.turn) && (
              <div className="flex flex-col gap-3 rounded-2xl border border-border-default bg-white p-4">
                <h2 className="text-sm font-bold text-brand-navy">Turn {current.index + 1}{dishName ? ` · ${dishName}` : ""}</h2>
                <AppImage src={imageOf(current.turn)!} alt={`Selected image, turn ${current.index + 1}`} className="aspect-[4/3] w-full rounded-xl object-cover" />
                <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                  {([["Hero", current.turn.urls?.hero], ["Feed card", current.turn.urls?.feed], ["Cook banner", current.turn.urls?.cook_banner], ["QA proof", current.turn.urls?.qa_proof]] as const).map(
                    ([label, href]) =>
                      href && (
                        <li key={label}>
                          <a href={href} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline-offset-2 hover:underline">
                            {label}
                          </a>
                        </li>
                      ),
                  )}
                </ul>
                <QaChecks qa={current.turn.qaMetrics} />
                <p className="text-[11px] text-text-secondary">Image links expire after an hour. Use or save the image before then.</p>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="secondary" size="sm" loading={busy} onClick={() => void keep()}>
                    Save to library
                  </Button>
                  <Button size="sm" loading={busy} disabled={!canPublish} onClick={() => void publish()}>
                    Use for this dish
                  </Button>
                </div>
                {!entity && <p className="text-[11px] text-text-secondary">This conversation didn’t say which dish it was for, so it can’t be published from here.</p>}
              </div>
            )}

            <details className="rounded-2xl border border-border-default bg-white p-4" open={!started}>
              <summary className="cursor-pointer text-sm font-bold text-brand-navy">Quick style changes</summary>
              <p className="mt-1 text-xs text-text-secondary">Pick what to change and it’s added to your message as plain English. Layout changes make a fresh variant.</p>
              <div className="mt-3">
                <StyleOptionsPanel
                  config={config}
                  value={styleDraft}
                  onChange={setStyleDraft}
                  disabled={pending}
                  show={["surfaceStyle", "cameraAngle", "plateStyle", "packagingStyle", "lightingMood", "shadowStyle", "garnishLevel"]}
                  restaurant={false}
                  advanced={false}
                />
              </div>
              <div className="mt-3 flex justify-end">
                <Button variant="secondary" size="sm" disabled={pending || !Object.values(styleDraft).some(Boolean)} onClick={addStyleToMessage}>
                  Add to message
                </Button>
              </div>
            </details>

            {config?.lockedGuardrails && config.lockedGuardrails.length > 0 && (
              <details className="rounded-2xl border border-border-default bg-white p-4">
                <summary className="cursor-pointer text-sm font-bold text-brand-navy">Studio rules (locked)</summary>
                <ul className="mt-2 list-disc pl-5 text-xs text-text-secondary">
                  {config.lockedGuardrails.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </details>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
