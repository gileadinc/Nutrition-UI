"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon, type IconName } from "@/components/Icon";
import { cn } from "@/lib/utils";
import type { StudioOption, StudioTurn } from "./studioSession";
import type { ImageStudio } from "./useImageStudio";

const SUGGESTIONS = ["Brighter lighting", "More space around the food", "Softer colors"];
const ROUND = "grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white";
const PILL = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3.5 text-xs font-semibold text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white disabled:opacity-40";

const turnOf = (turns: StudioTurn[], optionId: string) => turns.find((t) => t.options.some((o) => o.id === optionId));

/** The changes that led to this image, oldest first. */
function editsBehind(turns: StudioTurn[], options: StudioOption[], optionId: string) {
  const out: { id: string; instruction: string; image?: string }[] = [];
  let id = optionId;
  for (let turn = turnOf(turns, id); turn?.sourceOptionId; turn = turnOf(turns, id)) {
    out.unshift({ id: turn.id, instruction: turn.prompt, image: options.find((o) => o.id === id)?.src });
    id = turn.sourceOptionId;
  }
  return out;
}

function Action({ icon, children, onClick, disabled }: { icon: IconName; children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={PILL}>
      <Icon name={icon} size={14} /> {children}
    </button>
  );
}

/**
 * An image opened full screen (the admin handoff's preview): look through a request's options, confirm one, then
 * refine it in a chat under the picture. Each change builds on the image shown.
 */
export function PhotoViewer({ studio, startId, onClose }: { studio: ImageStudio; startId: string; onClose: () => void }) {
  const { turns, options, selected, generating, pendingText } = studio;
  const [browsing, setBrowsing] = useState(startId);
  const [confirmed, setConfirmed] = useState(studio.selectedId === startId);
  const [refining, setRefining] = useState(false);
  const [text, setText] = useState("");
  const composer = useRef<HTMLTextAreaElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Once confirmed the view follows the selection, so a finished edit shows up by itself.
  const current = (confirmed ? selected : null) ?? options.find((o) => o.id === browsing);
  const turn = current ? turnOf(turns, current.id) : undefined;
  const batch = confirmed ? [] : (turn?.options.filter((o) => o.state === "ready" && o.src) ?? []);
  const at = batch.findIndex((o) => o.id === current?.id);
  const history = current ? editsBehind(turns, options, current.id) : [];
  // A conversation reports its wait as `pendingText`; a one-off edit is its own turn holding a pending or failed image.
  const attempt = current ? turns.findLast((t) => t.sourceOptionId === current.id && t.options.some((o) => o.state !== "ready")) : undefined;
  const waiting = pendingText || (attempt?.options[0]?.state === "pending" ? attempt.prompt : "");
  const failure = studio.error ?? (attempt?.options[0]?.state === "failed" ? (attempt.options[0].error ?? "This edit could not be completed.") : null);
  const reply = turns.at(-1)?.kind === "chat" && !turns.at(-1)?.options.length ? turns.at(-1) : undefined;

  const step = (by: number) => {
    if (batch.length > 1) setBrowsing(batch[(at + by + batch.length) % batch.length].id);
  };

  const keys = useRef({ step, onClose });
  useEffect(() => {
    keys.current = { step, onClose };
  });
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Ours to handle: the studio behind stays open.
        e.preventDefault();
        keys.current.onClose();
      } else if (e.key === "Tab") {
        const items = [...(panel.current?.querySelectorAll<HTMLElement>("button:not([disabled]),textarea:not([disabled]),a[href]") ?? [])];
        const first = items[0];
        const last = items.at(-1);
        const outside = !panel.current?.contains(document.activeElement);
        if (outside || document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
      } else if (!(e.target instanceof HTMLTextAreaElement)) {
        if (e.key === "ArrowRight") keys.current.step(1);
        if (e.key === "ArrowLeft") keys.current.step(-1);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    if (refining) composer.current?.focus();
  }, [refining]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [history.length, waiting, failure, reply]);

  if (!current?.src) return null;

  const confirm = () => {
    studio.select(current.id);
    setConfirmed(true);
  };
  const send = () => {
    const instruction = text.trim();
    if (instruction && !generating && studio.refine(instruction)) setText("");
  };
  const source = turn?.sourceOptionId;

  return (
    <div ref={panel} role="dialog" aria-modal="true" aria-label={`${turn?.title ?? "Image"}, ${current.label}`} className="fixed inset-0 z-50 flex h-dvh w-screen flex-col gap-3 bg-zinc-950/90 p-4 text-white backdrop-blur-xl sm:p-6">
      <div className="mx-auto flex w-full max-w-[920px] items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {turn?.title ?? "Image"} · {current.label}
          </p>
          <p className="text-xs text-zinc-400">
            {batch.length > 1 && `${at + 1} / ${batch.length}`}
            {batch.length > 1 && current.model ? " · " : ""}
            {current.model}
          </p>
        </div>
        <button ref={closeButton} type="button" aria-label="Close image preview" onClick={onClose} className={ROUND}>
          <Icon name="close" size={16} />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {batch.length > 1 && (
          <button type="button" aria-label="Previous image" onClick={() => step(-1)} className={cn(ROUND, "absolute left-0 z-10")}>
            <Icon name="chevronLeft" size={18} />
          </button>
        )}
        <AppImage src={current.src} alt={`${turn?.title ?? "Image"}, ${current.label}`} className="max-h-full min-h-0 w-auto max-w-[min(86vw,860px)] rounded-2xl bg-white object-contain" />
        {batch.length > 1 && (
          <button type="button" aria-label="Next image" onClick={() => step(1)} className={cn(ROUND, "absolute right-0 z-10")}>
            <Icon name="chevronRight" size={18} />
          </button>
        )}
      </div>

      {refining && (
        <section aria-label="Photo edit chat" className="mx-auto w-full max-w-[920px] shrink-0 rounded-2xl border border-white/15 bg-zinc-900/95 p-3 shadow-xl sm:p-4">
          <h2 className="text-sm font-semibold">Refine your image</h2>
          <p className="mt-0.5 text-xs text-zinc-400">Tell me what to change. Each edit builds on the image above.</p>
          <div ref={log} role="log" aria-live="polite" aria-label="Edit conversation" className="my-3 max-h-[21dvh] space-y-3 overflow-y-auto break-words text-sm">
            {!history.length && !waiting && !reply && <p className="text-xs text-zinc-400">Try a suggestion or describe your own edit below.</p>}
            {history.map((entry) => (
              <div key={entry.id} className="space-y-2">
                <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-white/10 px-3 py-2">{entry.instruction}</p>
                <p className="flex items-center gap-2 text-xs text-zinc-300">
                  <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-white/10">
                    <Icon name="sparkles" size={13} />
                  </span>
                  Here’s the updated image
                  {entry.image && <AppImage src={entry.image} alt="" className="size-10 rounded-lg bg-white object-cover" />}
                </p>
              </div>
            ))}
            {reply && (
              <div className="space-y-2">
                <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-white/10 px-3 py-2">{reply.prompt}</p>
                <p className="text-xs text-zinc-300">{reply.reply}</p>
              </div>
            )}
            {waiting && (
              <div className="space-y-2">
                <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-white/10 px-3 py-2">{waiting}</p>
                <p className="text-xs text-zinc-300">Preparing your edit…</p>
              </div>
            )}
          </div>
          {failure && !waiting && (
            <p role="alert" className="mb-2 text-sm text-red-200">
              {failure}
            </p>
          )}
          {!history.length && (
            <div className="mb-2 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setText(s);
                    composer.current?.focus();
                  }}
                  className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <form
            className="flex items-start gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <div className="min-w-0 flex-1">
              <textarea
                ref={composer}
                aria-label="Refine photo"
                placeholder="Describe what you’d like to change…"
                rows={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  send();
                }}
                className="w-full resize-none rounded-xl border border-white/20 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus-visible:outline-2 focus-visible:outline-white/70"
              />
              <p className="text-[11px] text-zinc-400">Press Enter to send · Shift + Enter for a new line</p>
            </div>
            <button type="submit" disabled={generating || !text.trim()} className="min-h-10 rounded-full bg-white px-4 text-sm font-semibold text-zinc-900 disabled:opacity-40">
              Send
            </button>
          </form>
        </section>
      )}

      <div className="mx-auto flex w-full max-w-[920px] shrink-0 flex-wrap items-center justify-between gap-2">
        {!confirmed ? (
          <button type="button" disabled={generating} onClick={confirm} className="min-h-10 rounded-full bg-white px-4 text-sm font-semibold text-zinc-900 disabled:opacity-40">
            Confirm selection
          </button>
        ) : (
          <div role="group" aria-label="Selected image actions" className="flex flex-wrap items-center gap-2">
            {source && (
              <Action icon="refresh" disabled={generating} onClick={() => studio.select(source)}>
                Revert edit
              </Action>
            )}
            <button type="button" onClick={onClose} disabled={generating} className="min-h-10 rounded-full bg-primary px-3.5 text-xs font-semibold text-white hover:bg-primary-hover disabled:opacity-40">
              Use image
            </button>
            {!refining && (
              <Action icon="pencilEdit" disabled={generating} onClick={() => setRefining(true)}>
                Edit image
              </Action>
            )}
            <Action icon="bookmark" onClick={() => void studio.saveOption(current, turn?.title ?? "Generated image")}>
              Save
            </Action>
            <a href={current.src} target="_blank" rel="noreferrer" download className={PILL}>
              Download
            </a>
          </div>
        )}
        {batch.length > 1 && (
          <div className="flex items-center gap-2 rounded-2xl bg-white/[0.07] p-1.5">
            {batch.map((o, i) => (
              <button key={o.id} type="button" aria-label={`View image ${i + 1}`} aria-current={o.id === current.id} onClick={() => setBrowsing(o.id)} className={cn("h-9 w-12 overflow-hidden rounded-xl", o.id === current.id ? "ring-1 ring-white/85" : "opacity-45 hover:opacity-80")}>
                <AppImage src={o.src} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
