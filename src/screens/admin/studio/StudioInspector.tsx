"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { Button, Notice, Select, Textarea } from "../primitives";
import { QaChecks } from "./QaChecks";
import { ProofTile } from "./StudioStream";
import { StudioModal } from "./StudioModal";
import { approvalBlockers, failsWhiteEdge, readyOptions, type StudioOption } from "./studioSession";
import type { ImageStudio } from "./useImageStudio";

/** The five-check sign-off from the handoff. The sixth, the outer white edge, is read from the image service. */
const CHECKS: { id: string; label: string; hint: (fast: boolean) => string }[] = [
  { id: "white", label: "Pure white background", hint: () => "No grey seams; a soft shadow may sit beneath the dish." },
  { id: "logo", label: "No logos or text", hint: () => "Packaging and surfaces are clean." },
  { id: "vessel", label: "Correct vessel", hint: (fast) => (fast ? "The food sits in plain, unbranded packaging." : "Plain white ceramic dinnerware.") },
  { id: "angle", label: "Correct angle", hint: () => "Matches the camera lock: 90° overhead, or 0° eye level for sandwiches and burgers." },
  { id: "protein", label: "Protein prominent", hint: () => "The main protein is visually prominent, not buried." },
];

/** The selected image: its automatic checks, what can be done with it, and the sign-off that approves it for a dish. */
export function StudioInspector({ studio }: { studio: ImageStudio }) {
  const { selected, selectedTurn } = studio;
  if (!selected || selected.state !== "ready" || !selected.src) return null;
  // Remount per image, so a tick for one image never counts for another.
  return <Inspector key={selected.id} studio={studio} option={selected} title={selectedTurn?.title ?? "Generated image"} />;
}

function Inspector({ studio, option, title }: { studio: ImageStudio; option: StudioOption; title: string }) {
  const { dish, settings, set, approving, generating } = studio;
  const fast = (dish?.kind ?? studio.kind) === "fast_hack";
  const [checked, setChecked] = useState<string[]>([]);
  const [alt, setAlt] = useState(title);
  const [comparing, setComparing] = useState(false);

  const blockers = approvalBlockers({ option, checked: checked.length, total: CHECKS.length, alt, hasDish: !!dish });
  const edgeFails = failsWhiteEdge(option);
  const canCompare = readyOptions(studio.turns).length > 1;
  const links = [
    { label: "Open full size", href: option.src },
    { label: "Open QA proof (safe zones)", href: option.qaProof },
  ].filter((l) => !!l.href);

  return (
    <aside aria-label="Selected image" className="flex max-h-[55dvh] min-h-0 flex-col gap-4 overflow-y-auto border-t border-border-default bg-white p-4 lg:max-h-none lg:w-[22rem] lg:shrink-0 lg:border-l lg:border-t-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-brand-navy">{title}</h3>
          <p className="text-[11px] text-text-secondary">
            {option.label}
            {option.model ? ` · ${option.model}` : ""}
          </p>
        </div>
        <button type="button" aria-label="Deselect image" onClick={() => studio.select(null)} className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-navy-soft">
          <Icon name="close" size={14} />
        </button>
      </div>

      <ProofTile src={option.src} alt={`${title}, ${option.label}, selected`} />

      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
        {links.map((l) => (
          <li key={l.label}>
            <a href={l.href} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline-offset-2 hover:underline">
              {l.label}
            </a>
          </li>
        ))}
      </ul>

      <QaChecks qa={option.qa} />
      {edgeFails ? (
        <Notice tone="error" title="Outer white edge failed">
          The edge of this image isn’t pure #FFFFFF, so it can’t be approved. Edit it, regenerate it, or try another option.
        </Notice>
      ) : option.needsWhiteEdge && option.qa?.whiteEdgeVerified === true ? (
        <p className="flex items-center gap-1.5 text-[11px] text-positive-ink">
          <Icon name="checkCircle" size={13} /> Outer white edge verified.
        </p>
      ) : option.needsWhiteEdge ? (
        <p className="text-[11px] text-text-secondary">The image service didn’t report an outer-edge check for this image. Look at all four edges yourself before approving.</p>
      ) : null}

      <div role="group" aria-label="Selected image actions" className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" icon="pencilEdit" disabled={generating} onClick={() => studio.select(option.id, true)}>
          Edit image
        </Button>
        <Button size="sm" variant="secondary" icon="bookmark" onClick={() => void studio.saveOption(option, title)}>
          Save to library
        </Button>
        {canCompare && (
          <Button size="sm" variant="secondary" icon="eye" onClick={() => setComparing(true)}>
            Compare
          </Button>
        )}
      </div>
      <p className="-mt-2 text-[11px] text-text-secondary">The library is kept in this browser only. Preview links from the image service expire after about an hour.</p>

      <section aria-label="Approve for a dish" className="flex flex-col gap-3 border-t border-border-divider pt-4">
        <div>
          <h4 className="text-sm font-bold text-brand-navy">Approve for a dish</h4>
          <p className="text-[11px] text-text-secondary">Approving copies this image to permanent storage and sets it as the dish’s image. It doesn’t publish the dish.</p>
        </div>

        {studio.dishLocked && dish ? (
          <p className="text-xs text-text-primary">
            For <b>{dish.name}</b>
          </p>
        ) : (
          <label className="block text-xs font-semibold text-text-primary">
            Dish
            <Select value={settings.dishKey} onChange={(e) => set("dishKey", e.target.value)} className="mt-1">
              <option value="">{studio.catalogue.loading ? "Loading dishes…" : "Choose a dish"}</option>
              {studio.catalogue.dishes.map((d) => (
                <option key={`${d.kind}:${d.item.id}`} value={`${d.kind}:${d.item.id}`}>
                  {d.name} · {d.kind === "fast-hacks" ? "Fast Hack" : "Recipe"}
                </option>
              ))}
            </Select>
          </label>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs font-semibold text-text-primary">
            Final photo checks <span className="font-normal text-text-secondary">({checked.length} of {CHECKS.length})</span>
          </legend>
          {CHECKS.map((c) => (
            <label key={c.id} className="flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                checked={checked.includes(c.id)}
                onChange={(e) => setChecked(e.target.checked ? [...checked, c.id] : checked.filter((x) => x !== c.id))}
                className="mt-0.5 size-4 accent-[var(--admin-control-on)]"
              />
              <span>
                <b className="text-text-primary">{c.label}</b>
                <span className="block text-text-secondary">{c.hint(fast)}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <label className="block text-xs font-semibold text-text-primary">
          Image alt text <span className="font-normal text-error-ink">(required)</span>
          <Textarea rows={2} value={alt} onChange={(e) => setAlt(e.target.value)} className="mt-1" />
        </label>

        {option.approvedFor && (
          <p role="status" className="rounded-lg border border-positive-ink/30 bg-brand-teal-soft px-3 py-2 text-xs text-positive-ink">
            Saved to {option.approvedFor}. The item’s image was updated; its publication status didn’t change.
          </p>
        )}
        {studio.error && (
          <p role="alert" className="text-xs text-error-ink">
            {studio.error}
          </p>
        )}
        {blockers.length > 0 && !option.approvedFor && (
          <ul className="list-disc pl-4 text-[11px] text-text-secondary" aria-label="Still needed before approval">
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        )}
        <Button
          loading={approving}
          loadingLabel="Saving…"
          disabled={blockers.length > 0 || !!option.approvedFor || !dish}
          onClick={() => dish && void studio.approveOption(option, dish)}
        >
          {studio.canUse ? "Approve & use this image" : "Approve & save to dish"}
        </Button>
        {studio.canUse && !dish && (
          <div className="flex flex-col gap-1">
            <Button variant="secondary" onClick={() => studio.useTemporary(option)}>
              Use image without approving
            </Button>
            <p className="text-[11px] text-text-secondary">Hands the temporary preview link back. It expires in about an hour and isn’t saved to the catalogue.</p>
          </div>
        )}
      </section>

      {comparing && <CompareDialog studio={studio} base={option} title={title} onClose={() => setComparing(false)} />}
    </aside>
  );
}

function CompareDialog({ studio, base, title, onClose }: { studio: ImageStudio; base: StudioOption; title: string; onClose: () => void }) {
  const others = readyOptions(studio.turns).filter((o) => o.id !== base.id);
  const source = studio.options.find((o) => o.id === studio.selectedTurn?.sourceOptionId && o.state === "ready");
  const [otherId, setOtherId] = useState(source?.id ?? others.at(-1)?.id ?? "");
  const other = others.find((o) => o.id === otherId) ?? others[0];
  const labelFor = (o: StudioOption) => `${studio.turns.find((t) => t.options.includes(o))?.title ?? "Image"} · ${o.label}`;
  return (
    <StudioModal title={`Compare: ${title}`} icon="image" size="lg" onClose={onClose} closeLabel="Done">
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <label className="mb-4 block max-w-sm text-xs font-semibold text-text-primary">
          Compare with
          <Select value={other?.id ?? ""} onChange={(e) => setOtherId(e.target.value)} className="mt-1">
            {others.map((o) => (
              <option key={o.id} value={o.id}>
                {labelFor(o)}
              </option>
            ))}
          </Select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          {[base, other].map((o, i) =>
            o ? (
              <figure key={o.id} className="space-y-1.5">
                <ProofTile src={o.src} alt={`${labelFor(o)}${i === 0 ? ", selected" : ""}`} />
                <figcaption className={cn("flex items-center justify-between gap-2 text-xs", failsWhiteEdge(o) ? "text-error-ink" : "text-text-secondary")}>
                  <span className="font-semibold text-text-primary">{i === 0 ? "Selected" : "Other"}: {labelFor(o)}</span>
                  {failsWhiteEdge(o) ? "Edge not white" : o.qa?.whiteEdgeVerified ? "Edge verified" : ""}
                </figcaption>
                {i === 1 && (
                  <Button size="sm" variant="secondary" onClick={() => { studio.select(o.id); onClose(); }}>
                    Select this one instead
                  </Button>
                )}
              </figure>
            ) : null,
          )}
        </div>
      </div>
    </StudioModal>
  );
}
