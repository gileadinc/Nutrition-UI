"use client";

import { useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { PhotoViewer } from "./PhotoViewer";
import { failsWhiteEdge, type BriefMessage, type StudioOption, type StudioTurn } from "./studioSession";
import type { ImageStudio } from "./useImageStudio";

export function BriefMessages({ messages, live = false }: { messages: BriefMessage[]; live?: boolean }) {
  return (
    <div className="space-y-3" role={live ? "log" : undefined} aria-live={live ? "polite" : undefined} aria-label="Brief conversation">
      {messages.map(({ author, text }, i) => (
        <div key={i} className={cn("flex", author === "user" ? "justify-end" : "justify-start")}>
          <p
            className={cn(
              "max-w-[88%] whitespace-pre-wrap rounded-2xl border px-4 py-2.5 text-sm leading-relaxed",
              author === "user" ? "border-border-default bg-[var(--color-background-warm)] text-text-primary" : "border-border-default bg-white text-brand-navy",
            )}
          >
            <span className="sr-only">{author === "user" ? "You: " : "Image Studio: "}</span>
            {text}
          </p>
        </div>
      ))}
    </div>
  );
}

/** A square of white artwork on the cool proofing surround, so a not-quite-white edge shows. */
export function ProofTile({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  return (
    <div className={cn("grid aspect-square place-items-center overflow-hidden rounded-xl border border-border-default bg-white", className)}>
      <AppImage src={src} alt={alt} className="size-full object-contain" />
    </div>
  );
}

function Tile({
  option,
  title,
  selected,
  disabled,
  onSelect,
  onRetry,
  onEdit,
  onOpen,
}: {
  option: StudioOption;
  title: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
  onRetry: () => void;
  onEdit: () => void;
  onOpen: () => void;
}) {
  const alt = `${title}, ${option.label}${option.qa?.whiteEdgeVerified === false ? ", outer edge not pure white" : ""}`;
  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      {option.state === "ready" && option.src ? (
        <div
          className={cn(
            "group relative overflow-hidden rounded-xl border bg-white",
            selected ? "border-[var(--admin-selected)] ring-2 ring-[var(--admin-selected)]" : "border-border-default hover:border-brand-navy",
          )}
        >
          <button type="button" aria-label={`Expand ${option.label}`} onClick={onOpen} className="block w-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
            <AppImage src={option.src} alt={alt} className="aspect-square w-full object-contain" />
          </button>
          <button
            type="button"
            aria-pressed={selected}
            aria-label={`${selected ? "Selected: " : "Select "}${option.label}`}
            onClick={onSelect}
            className={cn(
              "absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold shadow-md focus-visible:outline-2 focus-visible:outline-focus",
              selected ? "bg-[var(--admin-selected)] text-white" : "bg-white text-brand-navy",
            )}
          >
            {selected && <Icon name="tick" size={11} />}
            {selected ? "Selected" : "Select"}
          </button>
          {failsWhiteEdge(option) && (
            <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-error-red px-2 py-0.5 text-[10px] font-bold text-white">
              <Icon name="alert" size={11} /> Edge not white
            </span>
          )}
        </div>
      ) : option.state === "pending" ? (
        <div role="img" aria-label={`${option.label}: generating`} className="relative grid aspect-square place-items-center overflow-hidden rounded-xl border border-border-default bg-[var(--color-background-warm)]">
          <span aria-hidden className="absolute inset-0 motion-safe:animate-pulse bg-gradient-to-br from-white/70 to-transparent" />
          <span className="relative flex flex-col items-center gap-2 text-[11px] font-medium text-text-secondary">
            <span aria-hidden className="size-5 animate-spin rounded-full border-2 border-current/25 border-t-current motion-reduce:animate-none" />
            Generating
          </span>
        </div>
      ) : (
        <div className="grid aspect-square place-items-center rounded-xl border border-error-red/40 bg-error-red/5 p-3 text-center">
          <div className="flex flex-col items-center gap-2 text-xs text-error-ink">
            <Icon name="alert" size={18} />
            <p className="line-clamp-4">{option.error ?? "This option failed."}</p>
            <button
              type="button"
              disabled={disabled}
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-full border border-border-default bg-white px-3 py-1 text-[11px] font-semibold text-brand-navy hover:bg-navy-soft disabled:opacity-40"
            >
              <Icon name="refresh" size={12} /> Retry {option.label.toLowerCase()}
            </button>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between gap-1 px-0.5 text-[11px] text-text-secondary">
        <span className="font-semibold text-text-primary">{option.label}</span>
        {option.state === "ready" && (
          <span className="flex items-center gap-2">
            <button type="button" disabled={disabled} onClick={onEdit} className="font-semibold text-brand-navy underline-offset-2 hover:underline disabled:opacity-40">
              Edit
            </button>
            <button type="button" disabled={disabled} onClick={onRetry} aria-label={`Regenerate ${option.label.toLowerCase()}`} title="Regenerate this option" className="grid size-6 place-items-center rounded-full text-text-secondary hover:bg-navy-soft disabled:opacity-40">
              <Icon name="refresh" size={12} />
            </button>
          </span>
        )}
      </div>
    </li>
  );
}

function TurnView({ turn, index, studio }: { turn: StudioTurn; index: number; studio: ImageStudio }) {
  const { selected, select, generating, retry, config } = studio;
  const [viewing, setViewing] = useState<string | null>(null);
  const source = turn.sourceOptionId ? studio.options.find((o) => o.id === turn.sourceOptionId) : undefined;
  const sheet = turn.options.length > 1;
  return (
    <section aria-label={`Request ${index + 1}: ${turn.title}`} className="space-y-4">
      {turn.briefing.length > 0 && <BriefMessages messages={turn.briefing} />}
      {turn.prompt && (
        <div className="flex justify-end">
          <p className="max-w-[82%] whitespace-pre-wrap rounded-2xl border border-border-default bg-[var(--color-background-warm)] px-4 py-2.5 text-sm font-medium leading-relaxed text-text-primary">
            <span className="sr-only">You: </span>
            {turn.prompt}
          </p>
        </div>
      )}
      <div className="space-y-2.5">
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-text-secondary">
          <span className="font-semibold text-brand-navy">
            {turn.kind === "edit" ? `Edit of ${source?.label ?? "an image"}` : turn.kind === "chat" ? "Conversation" : turn.kind === "custom" ? "Custom prompt" : turn.kind === "studio" ? "Studio rules" : "Studio brief"}
            {" · "}
            {turn.title}
          </span>
          {turn.brief && (
            <span>
              {turn.brief.cameraAngle === "eye_level_0deg" ? "0° eye level" : "90° overhead"} · {turn.brief.vessel === "plain_dishware" ? "white dishware" : "clear unbranded packaging"} · pure #FFFFFF
            </span>
          )}
        </p>
        {turn.reply && (
          <p className="rounded-2xl border border-border-default bg-white px-4 py-2.5 text-sm text-brand-navy">
            <span className="sr-only">Image Studio: </span>
            {turn.reply}
          </p>
        )}
        {turn.options.length > 0 && <ul className={cn("grid gap-3", sheet ? "grid-cols-2 xl:grid-cols-4" : "max-w-xs grid-cols-1")} aria-label={sheet ? "Four options" : "Result"}>
          {turn.options.map((o) => (
            <Tile
              key={o.id}
              option={o}
              title={turn.title}
              selected={selected?.id === o.id}
              disabled={generating}
              onSelect={() => select(o.id)}
              onRetry={() => retry(o.id)}
              onEdit={() => select(o.id, true)}
              onOpen={() => setViewing(o.id)}
            />
          ))}
        </ul>}
        {turn.chat && turn.options[0]?.state === "ready" && (
          <p className="text-[11px] text-text-secondary">
            Turn {turn.chat.turnIndex + 1}
            {turn.options[0].model ? ` · ${turn.options[0].model}` : ""}
            <button
              type="button"
              onClick={() => {
                studio.setBranchFrom(turn.chat!.turnIndex);
                select(turn.options[0].id, true);
              }}
              className="ml-2 font-semibold text-brand-navy underline-offset-2 hover:underline"
            >
              Branch from here
            </button>
          </p>
        )}
        {viewing && <PhotoViewer studio={studio} startId={viewing} onClose={() => setViewing(null)} />}
        {turn.promptUsed && (
          <details className="text-xs text-text-secondary">
            <summary className="cursor-pointer font-semibold text-brand-navy">Prompt used</summary>
            <pre className="mt-1.5 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border-default bg-[var(--color-background-warm)] p-3 text-[11px] leading-relaxed text-text-primary">{turn.promptUsed}</pre>
            {config?.lockedGuardrails && config.lockedGuardrails.length > 0 && (
              <p className="mt-1.5">
                Locked studio rules: {config.lockedGuardrails.join(" · ")}
              </p>
            )}
          </details>
        )}
      </div>
    </section>
  );
}

export function StudioStream({ studio }: { studio: ImageStudio }) {
  const { turns, pendingText, generating, briefing } = studio;
  return (
    <div className="space-y-8">
      {turns.map((t, i) => (
        <TurnView key={t.id} turn={t} index={i} studio={studio} />
      ))}
      {briefing.length > 0 && <BriefMessages messages={briefing} live />}
      {pendingText && generating && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <p className="max-w-[82%] rounded-2xl border border-border-default bg-[var(--color-background-warm)] px-4 py-2.5 text-sm font-medium text-text-primary">{pendingText}</p>
          </div>
          <p role="status" className="flex items-center gap-2 text-sm text-text-secondary">
            <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current motion-reduce:animate-none" />
            Making your image. This can take up to a minute.
          </p>
        </div>
      )}
    </div>
  );
}
