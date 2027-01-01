"use client";

import { useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Dialog } from "@/components/Collections";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { failsWhiteEdge, type BriefMessage, type StudioOption, type StudioTurn } from "./studioSession";
import type { ImageStudio } from "./useImageStudio";

type BuildCard = (option: StudioOption, title: string) => void;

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

/** A temporary link may refuse a cross-origin fetch; then the photo opens in a new tab to be saved there. */
async function download(src: string, title: string) {
  try {
    const url = URL.createObjectURL(await (await fetch(src)).blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "photo"}.jpg`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    window.open(src, "_blank", "noopener");
  }
}

const ACTION = "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-brand-navy hover:bg-navy-soft disabled:opacity-40";

function Tile({
  option,
  name,
  title,
  selected,
  disabled,
  onRetry,
  onEdit,
  onSave,
  onView,
  onBuild,
}: {
  option: StudioOption;
  name: string;
  title: string;
  selected: boolean;
  disabled: boolean;
  onRetry: () => void;
  onEdit: () => void;
  onSave: () => void;
  onView: () => void;
  onBuild: () => void;
}) {
  const alt = `${title}, ${name}${option.qa?.whiteEdgeVerified === false ? ", outer edge not pure white" : ""}`;
  if (option.state === "pending") {
    return (
      <li>
        <div role="img" aria-label={`${name}: generating`} className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-2xl border border-border-default bg-[var(--color-background-warm)]">
          <span aria-hidden className="absolute inset-0 bg-gradient-to-br from-white/70 to-transparent motion-safe:animate-pulse" />
          <span className="relative flex flex-col items-center gap-2 text-[11px] font-medium text-text-secondary">
            <span aria-hidden className="size-5 animate-spin rounded-full border-2 border-current/25 border-t-current motion-reduce:animate-none" />
            Generating
          </span>
        </div>
      </li>
    );
  }
  if (option.state !== "ready" || !option.src) {
    return (
      <li className="grid aspect-[4/3] place-items-center rounded-2xl border border-error-red/40 bg-error-red/5 p-3 text-center">
        <div className="flex flex-col items-center gap-2 text-xs text-error-ink">
          <Icon name="alert" size={18} />
          <p className="line-clamp-4">{option.error ?? "This photo failed."}</p>
          <button type="button" disabled={disabled} onClick={onRetry} className="inline-flex items-center gap-1 rounded-full border border-border-default bg-white px-3 py-1 text-[11px] font-semibold text-brand-navy hover:bg-navy-soft disabled:opacity-40">
            <Icon name="refresh" size={12} /> Retry {name.toLowerCase()}
          </button>
        </div>
      </li>
    );
  }
  return (
    <li className={cn("min-w-0 overflow-hidden rounded-2xl border bg-white", selected ? "border-[var(--admin-selected)]" : "border-border-default")}>
      <div className="relative grid place-items-center bg-[#f6f7f8]">
        <AppImage src={option.src} alt={alt} className="aspect-[4/3] w-full object-contain" />
        <button type="button" aria-label={`Expand ${name}`} onClick={onView} className="absolute right-3 top-3 grid size-8 place-items-center rounded-lg border border-border-default bg-white text-brand-navy shadow-sm hover:bg-navy-soft">
          <Icon name="eye" size={15} />
        </button>
        {failsWhiteEdge(option) && (
          <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-error-red px-2 py-0.5 text-[10px] font-bold text-white">
            <Icon name="alert" size={11} /> Edge not white
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 px-3 pt-3 text-[11px]">
        <span className="font-semibold text-text-primary">{name}</span>
        {selected && <span className="text-text-secondary">Selected</span>}
      </div>
      <div className="flex flex-wrap items-center gap-1 p-2">
        <button type="button" disabled={disabled} onClick={onEdit} className={ACTION}>
          <Icon name="wand" size={14} /> Edit
        </button>
        <button type="button" onClick={() => void download(option.src!, title)} className={ACTION}>
          <Icon name="download" size={14} /> Download
        </button>
        <button type="button" onClick={onSave} className={ACTION}>
          <Icon name="bookmark" size={14} /> Save
        </button>
        <button type="button" onClick={onView} className={ACTION}>
          <Icon name="eye" size={14} /> View
        </button>
        <button type="button" disabled={disabled} onClick={onBuild} className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-white hover:bg-primary-hover disabled:opacity-40">
          <Icon name="tick" size={12} /> Build card
        </button>
      </div>
    </li>
  );
}

function TurnView({ turn, index, studio, onBuildCard }: { turn: StudioTurn; index: number; studio: ImageStudio; onBuildCard: BuildCard }) {
  const { selected, select, generating, retry, config } = studio;
  const [viewing, setViewing] = useState<string | null>(null);
  const sheet = turn.options.length > 1;
  const viewed = turn.options.find((o) => o.id === viewing);
  const ready = turn.options.some((o) => o.state === "ready");
  const nameOf = (o: StudioOption) => (sheet ? o.label : "Photo");
  return (
    <section aria-label={`Request ${index + 1}: ${turn.title}`} className="space-y-4">
      {turn.briefing.length > 0 && <BriefMessages messages={turn.briefing} />}
      {turn.prompt && (
        <div className="flex justify-end">
          <p className="max-w-[88%] whitespace-pre-wrap rounded-2xl border border-border-default bg-[#f8f9fb] px-4 py-3 text-sm leading-relaxed text-text-primary">
            <span className="sr-only">You: </span>
            {turn.prompt}
          </p>
        </div>
      )}
      <div className="flex gap-3">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-ink">
          <Icon name="sparkles" size={15} />
        </span>
        <div className="min-w-0 flex-1 space-y-2.5">
          <p className="text-xs font-semibold text-brand-navy">Image Studio</p>
          {turn.reply ? (
            <p className="text-sm text-text-secondary">{turn.reply}</p>
          ) : (
            ready && <p className="text-sm text-text-secondary">Your {sheet ? "photos are" : "photo is"} ready. Refine it, save it to your library, or build a card.</p>
          )}
          {turn.options.length > 0 && (
            <ul className={cn("grid gap-3", sheet ? "sm:grid-cols-2" : "max-w-md")} aria-label={sheet ? "Photos" : "Result"}>
              {turn.options.map((o) => (
                <Tile
                  key={o.id}
                  option={o}
                  name={nameOf(o)}
                  title={turn.title}
                  selected={selected?.id === o.id}
                  disabled={generating}
                  onRetry={() => retry(o.id)}
                  onEdit={() => select(o.id, true)}
                  onSave={() => void studio.saveOption(o, turn.title)}
                  onView={() => {
                    select(o.id);
                    setViewing(o.id);
                  }}
                  onBuild={() => onBuildCard(o, turn.title)}
                />
              ))}
            </ul>
          )}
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
          {turn.promptUsed && (
            <details className="text-xs text-text-secondary">
              <summary className="cursor-pointer font-semibold text-brand-navy">Prompt used</summary>
              <pre className="mt-1.5 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border-default bg-[var(--color-background-warm)] p-3 text-[11px] leading-relaxed text-text-primary">{turn.promptUsed}</pre>
              {config?.lockedGuardrails && config.lockedGuardrails.length > 0 && <p className="mt-1.5">Locked studio rules: {config.lockedGuardrails.join(" · ")}</p>}
            </details>
          )}
        </div>
      </div>
      {viewed?.src && (
        <Dialog title={turn.title} className="md:max-w-xl" onClose={() => setViewing(null)}>
          <AppImage src={viewed.src} alt={`${turn.title}, full size`} className="aspect-square w-full object-contain" />
        </Dialog>
      )}
    </section>
  );
}

export function StudioStream({ studio, onBuildCard }: { studio: ImageStudio; onBuildCard: BuildCard }) {
  const { turns, pendingText, generating, briefing } = studio;
  return (
    <div className="space-y-8">
      {turns.map((t, i) => (
        <TurnView key={t.id} turn={t} index={i} studio={studio} onBuildCard={onBuildCard} />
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
