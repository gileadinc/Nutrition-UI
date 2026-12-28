"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ROUTES } from "@/lib/constants/routes";
import { lockBodyScroll } from "@/lib/hooks/scrollLock";
import { useNavigate } from "@/lib/nav";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { Button, Notice } from "../primitives";
import { RestaurantPrompts } from "./RestaurantPrompts";
import { StudioComposer } from "./StudioComposer";
import { StudioInspector } from "./StudioInspector";
import { StudioHistorySidebar, newConversationId, useStudioHistory } from "./StudioHistory";
import { StudioStream } from "./StudioStream";
import { matchPreset } from "./studioSession";
import { BACKDROP, BACKDROP_NAME } from "./promptSystem/buildPrompt";
import { useImageStudio, type StudioSeed } from "./useImageStudio";
import type { StudioOption } from "./studioSession";

/** Ready-made starting points, from the handoff's quick presets. They only fill the composer. */
const QUICK_STARTS: {
  label: string;
  sub: string;
  tag: string;
  img: string;
  kind: "fast_hack" | "recipe";
  chain?: string;
  text: string;
}[] = [
  {
    label: "Chipotle Carnitas Bowl",
    sub: "Fibre Bowl · No Logos",
    tag: "90° Overhead",
    img: "/img/dishes-white/chipotle-chicken-bowl",
    kind: "fast_hack",
    chain: "Chipotle",
    text: "High-protein double carnitas burrito bowl — cilantro-lime rice, black beans, braised pork carnitas, roasted chili-corn salsa, diced tomato salsa, guacamole",
  },
  {
    label: "Chick-fil-A Deluxe",
    sub: "Wax Pouch · Brioche",
    tag: "0° Side View",
    img: "/img/dishes-2026-11/spicy-chicken-sandwich",
    kind: "fast_hack",
    chain: "Chick-fil-A",
    text: "Crispy chicken deluxe sandwich — pressure-cooked chicken breast on a toasted brioche bun, Colby-Jack cheese, two dill pickle slices, lettuce, tomato",
  },
  {
    label: "Lemon-Herb Salmon Plate",
    sub: "Ceramic Plate · Quinoa",
    tag: "90° Overhead",
    img: "/img/dishes-white/lemon-herb-salmon",
    kind: "recipe",
    text: "Pan-seared lemon-herb salmon with quinoa — crispy-skin salmon fillet with dill and lemon zest, tri-color quinoa, blistered cherry tomatoes, charred asparagus",
  },
];

/**
 * The Image Studio: a conversation that turns a brief into a photo on pure white, lets the operator
 * refine it in plain language, and approve it for a dish. Everything runs against the image service
 * (`/api/admin/images/*`); nothing is stored but the browser library the operator chooses to save into.
 */
export function ImageStudioDrawer({
  open,
  onClose,
  seed,
  onUsePhoto,
}: {
  open: boolean;
  onClose: () => void;
  seed?: StudioSeed;
  onUsePhoto?: (photo: { imageUrl: string; filename?: string }) => void;
}) {
  const studio = useImageStudio({ open, seed, onUsePhoto, onClose });
  const [prompts, setPrompts] = useState<"fast_hack" | "add" | null>(null);
  const [building, setBuilding] = useState<string | null>(null);
  const navigate = useNavigate();
  const [showHistory, setShowHistory] = useState(false);
  const [conversationId, setConversationId] = useState(newConversationId);
  const history = useStudioHistory(conversationId, studio.turns, studio.selectedId);
  const scroller = useRef<HTMLDivElement>(null);
  const { turns, generating, started, selected } = studio;

  // Keep the newest request in view as results arrive.
  useEffect(() => {
    const el = scroller.current;
    if (el && typeof el.scrollTo === "function") el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [turns.length, studio.briefing.length, generating]);

  if (!open) return null;

  // The review and approval panel opens from "Build card".
  const inspecting = !!selected && selected.state === "ready" && building === selected.id;

  /** A saved dish gets its approval panel; anything else starts a new card, with the photo kept in the library. */
  async function buildCard(option: StudioOption, title: string) {
    studio.select(option.id);
    if (studio.dish || studio.canUse) return setBuilding(option.id);
    await studio.saveOption(option, title);
    navigate(`${ROUTES.adminCatalogueNew(studio.kind === "recipe" ? "recipes" : "fast-hacks")}?title=${encodeURIComponent(title)}`);
  }
  const pendingCount = turns.flatMap((t) => t.options).filter((o) => o.state === "pending").length;

  return (
    <>
      <StudioScreen
        onClose={onClose}
        closeLabel={onUsePhoto ? "Back to the dish" : "Back to Content"}
        history={
          <StudioHistorySidebar
            open={showHistory}
            onClose={() => setShowHistory(false)}
            conversations={history.conversations}
            storageError={history.storageError}
            activeId={conversationId}
            busy={generating}
            onNew={() => {
              studio.reset();
              setConversationId(newConversationId());
              setShowHistory(false);
            }}
            onOpen={(saved) => {
              studio.restore({ turns: saved.turns, selectedId: saved.selectedId });
              setConversationId(saved.id);
              setShowHistory(false);
            }}
          />
        }
        actions={
          <details className="relative text-xs font-semibold text-brand-navy">
            <summary className="cursor-pointer select-none rounded-full px-3 py-1.5 hover:bg-slate-50">Options</summary>
            <div className="absolute right-0 top-full z-30 mt-1 flex w-48 flex-col rounded-xl border border-border-default bg-white p-1 shadow-lg">
              {[
                { label: "Chat history", run: () => setShowHistory(true) },
                { label: "Restaurant prompts", run: () => setPrompts("fast_hack") },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.closest("details")?.removeAttribute("open");
                    item.run();
                  }}
                  className="rounded-lg px-3 py-2 text-left hover:bg-navy-soft"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </details>
        }
      >
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 pb-3 pt-6 sm:px-8">
              <div className="mx-auto max-w-[56rem] space-y-7">
                {studio.configError && (
                  <Notice tone="warning" title="Studio options unavailable">
                    {studio.configError} You can still make images; model, restaurant and style choices use the defaults.
                  </Notice>
                )}
                {studio.error && (
                  <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-error-red/30 bg-error-red/5 p-3.5">
                    <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-error-ink" />
                    <div className="flex-1 text-xs">
                      <p className="font-bold text-error-ink">Image Studio needs your attention</p>
                      <p className="mt-0.5 text-error-ink">{studio.error}</p>
                    </div>
                    <button type="button" aria-label="Dismiss image error" onClick={() => studio.setError(null)} className="text-error-ink">
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                )}

                {!started ? <Welcome studio={studio} seed={seed} /> : <StudioStream studio={studio} onBuildCard={(option, title) => void buildCard(option, title)} />}

                {generating && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                    <p role="status">
                      {pendingCount > 1 ? `Generating ${pendingCount} options. This can take up to a minute.` : "Generating. This can take up to a minute."}
                    </p>
                    <Button variant="secondary" size="sm" onClick={studio.stopWaiting}>
                      Stop waiting
                    </Button>
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-border-divider bg-white/95 px-3 pb-3 pt-3 sm:px-6 sm:pb-4">
              <div className="mx-auto w-full max-w-[52rem]">
                <StudioComposer studio={studio} hasSeedDish={studio.dishLocked} seedImage={seed?.imageUrl} onAddRestaurant={() => setPrompts("add")} />
              </div>
            </div>
          </div>
          {inspecting && <StudioInspector studio={studio} />}
        </div>
      </StudioScreen>
      {prompts && (
        <RestaurantPrompts
          presets={studio.presets}
          initialView={prompts}
          onClose={() => setPrompts(null)}
          onUse={(key, dish) => {
            studio.set("kind", "fast_hack");
            studio.set("mode", "brief");
            if (key) studio.set("restaurantKey", key);
            if (dish) studio.setText(dish);
          }}
        />
      )}
    </>
  );
}

/**
 * The full-screen Image Studio frame (the admin handoff, 2026-12-22): history on the left, the
 * studio on the right. A dialog for assistive tech, with Escape and a scroll lock.
 */
function StudioScreen({
  onClose,
  closeLabel,
  history,
  actions,
  children,
}: {
  onClose: () => void;
  closeLabel: string;
  history: ReactNode;
  actions: ReactNode;
  children: ReactNode;
}) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const unlock = lockBodyScroll();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // A dialog opened over the studio handles its own Escape.
      if (document.querySelector("dialog[open]")) return;
      close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlock();
      opener?.focus();
    };
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label="Image Studio" className="fixed inset-0 z-40 flex h-dvh w-screen overflow-hidden bg-white">
      {history}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-white">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border-default bg-white px-5 py-3">
          <div className="flex items-center gap-2">
            <Icon name="camera" size={18} className="text-accent-ink" />
            <h2 className="text-sm font-bold text-brand-navy">Image Studio</h2>
          </div>
          <div className="flex items-center gap-2">
            {actions}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-default px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-50"
            >
              <Icon name="close" size={14} /> {closeLabel}
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

function Welcome({ studio, seed }: { studio: ReturnType<typeof useImageStudio>; seed?: StudioSeed }) {
  const { presets, settings, set } = studio;
  const chips = presets.slice(0, 4);
  return (
    <div className="mt-2 space-y-7 sm:mt-6">
      <div className="space-y-2.5 text-center">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-white px-3 py-1 text-[11px] font-semibold text-brand-navy shadow-sm">
          <Icon name="sparkles" size={13} className="text-accent-ink" />
          {BACKDROP_NAME === "white" ? "Pure" : "Grey"} {BACKDROP} studio photography
        </p>
        <h3 className="text-2xl font-bold tracking-tight text-brand-navy sm:text-[26px]">{seed?.title ? `Shooting ${seed.title}` : "What are we shooting today?"}</h3>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-text-secondary">
          Click any dish below to load its studio setup, or describe your own in the bar below.
        </p>
      </div>

      {seed?.imageUrl && (
        <div className="mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border-default bg-white p-3">
          <AppImage src={seed.imageUrl} alt="The dish’s current photo" className="size-16 shrink-0 rounded-xl border border-border-default bg-white object-contain" />
          <div className="min-w-0 text-xs text-text-secondary">
            <p className="font-semibold text-text-primary">Current photo</p>
            <label className="mt-1 flex items-start gap-2">
              <input type="checkbox" checked={settings.useSeedImage} onChange={(e) => set("useSeedImage", e.target.checked)} className="mt-0.5 size-4 accent-[var(--admin-control-on)]" />
              <span>Start from it: the options are variations of this photo.</span>
            </label>
          </div>
        </div>
      )}

      <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-3" aria-label="Quick starts">
        {QUICK_STARTS.map((q) => (
          <li key={q.label}>
            <button
              type="button"
              onClick={() => {
                if (!studio.dishLocked) set("kind", q.kind);
                set("mode", "brief");
                const match = q.chain ? matchPreset(presets, q.chain) : undefined;
                if (match) set("restaurantKey", match.key);
                studio.setText(q.text);
              }}
              className={cn(
                "group relative flex h-full w-full flex-col rounded-2xl border border-border-default bg-white p-3 text-left transition-all",
                "hover:-translate-y-0.5 hover:border-brand-navy hover:shadow-[var(--admin-shadow-raised)] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
              )}
            >
              <span className="relative mb-3 flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-[#f4f6f7]">
                <span aria-hidden className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400">
                  <Icon name="camera" size={25} />
                  <span className="text-xs">Preview unavailable</span>
                </span>
                <AppImage src={q.img} alt="" sizes="280px" className="relative size-full object-contain transition-transform duration-300 group-hover:scale-105" />
                <span className="absolute left-2 top-2 rounded-md border border-border-default bg-[#F8FAFC]/95 px-2 py-0.5 font-mono text-[10px] font-medium text-brand-navy">
                  {q.tag}
                </span>
              </span>
              <span className="text-sm font-bold text-text-primary">{q.label}</span>
              <span className="text-[11px] text-text-secondary">{q.sub}</span>
            </button>
          </li>
        ))}
      </ul>

      {chips.length > 0 && !studio.dishLocked && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 text-[11px] font-medium text-text-secondary">Or start with:</span>
          {chips.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={studio.restaurantKey === p.key}
              onClick={() => {
                set("kind", "fast_hack");
                set("restaurantKey", p.key);
              }}
              className="rounded-full border border-border-default bg-white px-3 py-1 text-xs font-medium text-text-primary hover:bg-navy-soft aria-pressed:border-[var(--admin-selected)] aria-pressed:bg-[var(--admin-selected)] aria-pressed:text-white"
            >
              {(p.displayName ?? p.key).replace(/\s+Style$/i, "")}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
