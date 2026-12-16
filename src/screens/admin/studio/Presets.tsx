"use client";

import { useEffect, useState } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { ROUTES } from "@/lib/constants/routes";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { UploadDialog } from "../ImageDialogs";
import { Button } from "../primitives";
import { FIELD } from "../ui";
import { ProductionNav } from "./ProductionNav";
import {
  BASE_NEGATIVES,
  LOCKED_RULES,
  markReview,
  presetsWith,
  savePresetEdits,
  usePresetEdits,
  useReviews,
  type Preset,
  type PresetEdits,
} from "./studioData";

const lines = (v: string) => [...new Set(v.split("\n").map((l) => l.trim()).filter(Boolean))];
const usableLink = (link: string) => link.startsWith("data:image/") || /^https:\/\/[^\s@]+$/.test(link);
const CARD = "rounded-2xl border border-border-default bg-white p-5";

export function Presets() {
  const edits = usePresetEdits();
  // Remounts once the browser's saved rules are read, so the form starts from them.
  return <PresetForm key={JSON.stringify(edits)} edits={edits} />;
}

function PresetForm({ edits }: { edits: PresetEdits }) {
  const reviews = useReviews();
  const [drafts, setDrafts] = useState<Preset[]>(() => presetsWith(edits));
  const [name, setName] = useState(drafts[0].name);
  const [search, setSearch] = useState("");
  const [global, setGlobal] = useState(edits.global ?? "");
  const [globalDirty, setGlobalDirty] = useState(false);
  const [dirty, setDirty] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const [view, setView] = useState<"open" | "resolved">("open");
  const selected = drafts.find((p) => p.name === name) ?? drafts[0];
  const unsaved = dirty.length > 0 || globalDirty;
  const matches = drafts.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  const open = Object.values(reviews).filter((r) => r.flagged && r.flag).length;
  const flags = Object.entries(reviews).filter(([, r]) => r.flag && (view === "open" ? r.flagged : !r.flagged && r.flag.resolvedAt));

  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const patch = <K extends keyof Preset>(k: K, v: Preset[K]) => {
    setDrafts((all) => all.map((p) => (p.name === name ? { ...p, [k]: v } : p)));
    setDirty((d) => (d.includes(name) ? d : [...d, name]));
    setStatus("");
  };

  function save(e: React.FormEvent) {
    e.preventDefault();
    const byName = { ...edits.byName };
    for (const p of drafts.filter((d) => dirty.includes(d.name))) {
      const references = lines((p.references ?? []).join("\n"));
      if (!p.packaging.trim()) {
        setName(p.name);
        return setStatus("Enter a packaging rule before saving.");
      }
      if (references.length > 3 || !references.every(usableLink)) {
        setName(p.name);
        return setStatus("Use at most three https links or uploaded images as references.");
      }
      byName[p.name] = { packaging: p.packaging.trim(), structure: p.structure.trim(), exclusions: lines(p.exclusions.join("\n")), references };
    }
    savePresetEdits({ global: global.trim(), byName });
    setDirty([]);
    setGlobalDirty(false);
    setStatus("Preset rules saved.");
  }

  const area = (label: string, value: string, onChange: (v: string) => void, hint?: string, rows = 2) => (
    <label className="block text-xs font-semibold text-text-primary">
      {label}
      <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className={cn(FIELD, "mt-1")} />
      {hint && <span className="mt-1 block font-normal text-text-secondary">{hint}</span>}
    </label>
  );

  const links = (selected.references ?? []).filter((r) => !r.startsWith("data:"));
  const uploads = (selected.references ?? []).filter((r) => r.startsWith("data:"));

  return (
    <div className="flex flex-col gap-4">
      <ProductionNav active="presets" />
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-navy px-6 py-6 text-white">
        <div>
          <p className="text-[11px] text-white/70">Studio / Brand controls</p>
          <h1 className="text-[28px] font-bold tracking-tight">Presets &amp; flags</h1>
          <p className="text-sm text-white/80">Consistent packaging. Fewer corrections. The same house style on every dish.</p>
        </div>
        <a href="#studio-flags" className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-brand-navy">
          {open} open {open === 1 ? "issue" : "issues"}
        </a>
      </header>

      <section aria-label="Locked guardrails" className="flex flex-wrap items-center gap-4 rounded-2xl border border-border-default bg-[var(--admin-icon-well)] px-5 py-3">
        <span className="flex items-center gap-2 text-brand-navy">
          <Icon name="lock" size={18} />
          <span>
            <b className="block text-sm">House style is locked</b>
            <span className="text-[11px] text-text-secondary">Preset edits add detail; core rules always apply.</span>
          </span>
        </span>
        <ul className="ml-auto flex flex-wrap gap-2">
          {LOCKED_RULES.map((r) => (
            <li key={r} className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-brand-navy">
              <Icon name="tick" size={12} /> {r}
            </li>
          ))}
        </ul>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside aria-label="Restaurant presets" className={cn(CARD, "p-3")}>
          <h2 className="mb-2 flex justify-between text-sm font-bold text-brand-navy">
            Restaurant presets <span className="text-text-secondary">{drafts.length}</span>
          </h2>
          <input type="search" aria-label="Search presets" placeholder="Find a restaurant…" value={search} onChange={(e) => setSearch(e.target.value)} className={cn(FIELD, "h-9")} />
          <ul className="mt-2 flex max-h-[520px] flex-col gap-0.5 overflow-y-auto">
            {matches.map((p) => (
              <li key={p.name}>
                <button type="button" aria-pressed={name === p.name} onClick={() => { setName(p.name); setStatus(""); }} className={cn("flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs", name === p.name ? "bg-[var(--admin-icon-well)] font-semibold text-brand-navy" : "text-text-primary hover:bg-navy-soft")}>
                  {p.name}
                  <Icon name="chevronRight" size={13} />
                </button>
              </li>
            ))}
          </ul>
          {!matches.length && <p className="py-3 text-center text-xs text-text-secondary">No matching restaurants.</p>}
        </aside>

        <form onSubmit={save} className={cn(CARD, "flex flex-col gap-4")}>
          <div>
            <p className="text-[11px] text-text-secondary">Restaurant rules</p>
            <h2 className="text-lg font-bold text-brand-navy">{selected.name}</h2>
            <p className="text-xs text-text-secondary">Packaging, structure and references for Fast Hacks.</p>
          </div>
          {area("Packaging rule", selected.packaging, (v) => patch("packaging", v), "Always use unbranded packaging. Fast hacks never sit on dinnerware.")}
          {area("Structural rule", selected.structure, (v) => patch("structure", v), "Describe the layers, arrangement and primary protein.")}
          {area("Preset exclusions (one per line)", selected.exclusions.join("\n"), (v) => patch("exclusions", v.split("\n")), undefined, 3)}

          <section className="rounded-xl border border-border-default p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-brand-navy">Reference photos</h3>
                <p className="text-[11px] text-text-secondary">Up to three photos to guide packaging and composition.</p>
              </div>
              <Button variant="secondary" size="sm" type="button" disabled={(selected.references?.length ?? 0) >= 3} onClick={() => setUploading(true)}>
                Upload reference
              </Button>
            </div>
            {selected.references?.length ? (
              <ul className="mt-3 flex flex-wrap gap-3">
                {selected.references.map((ref, i) => (
                  <li key={i} className="relative w-28">
                    <AppImage src={ref} alt={`${selected.name} reference ${i + 1}`} className="h-20 w-28 rounded-lg object-cover" />
                    <button type="button" aria-label={`Remove reference ${i + 1}`} onClick={() => patch("references", selected.references!.filter((_, n) => n !== i))} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white shadow">
                      <Icon name="close" size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-center text-xs text-text-secondary">
                No reference photos yet. Upload a real menu photo you have permission to use.
              </p>
            )}
            <div className="mt-3">
              {area("Reference links (https, one per line)", links.join("\n"), (v) => patch("references", [...uploads, ...v.split("\n")].filter((l, i, a) => l || i === a.length - 1)))}
            </div>
          </section>

          <section className="rounded-xl border border-border-default p-3">
            <h3 className="flex items-center justify-between text-sm font-bold text-brand-navy">
              Global negative prompt <Icon name="lock" size={14} />
            </h3>
            <p className="text-[11px] text-text-secondary">Applies to every restaurant and homemade recipe.</p>
            <ul className="my-2 flex flex-wrap gap-1.5">
              {BASE_NEGATIVES.map((n) => (
                <li key={n} className="rounded-full bg-[var(--admin-icon-well)] px-2 py-0.5 text-[11px] text-brand-navy">{n}</li>
              ))}
            </ul>
            {area("Additional exclusions (one per line)", global, (v) => { setGlobal(v); setGlobalDirty(true); setStatus(""); }, undefined, 3)}
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-divider pt-3">
            <p role="status" className="text-xs text-text-secondary">
              {status || (unsaved ? `Unsaved changes${dirty.length ? `: ${dirty.join(", ")}` : ""}` : "Changes apply to future generations.")}
            </p>
            <Button type="submit">Save preset rules</Button>
          </footer>
        </form>
      </div>

      <section id="studio-flags" aria-labelledby="studio-flags-title" className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="studio-flags-title" className="text-base font-bold text-brand-navy">Recurring issues</h2>
            <p className="text-xs text-text-secondary">Review what was captured, tune the rules, then resolve the issue.</p>
          </div>
          <div role="group" aria-label="Flag status" className="flex gap-1 rounded-lg bg-[var(--admin-icon-well)] p-1">
            {(["open", "resolved"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("rounded-md px-3 py-1 text-xs font-semibold text-brand-navy", view === v && "bg-white shadow-sm")}>
                {v === "open" ? `Open ${open}` : "Resolved"}
              </button>
            ))}
          </div>
        </div>
        {!flags.length ? (
          <div className="py-8 text-center">
            <h3 className="text-sm font-semibold text-text-primary">{view === "open" ? "No recurring issues to review" : "No resolved issues yet"}</h3>
            <p className="text-xs text-text-secondary">Issues flagged in the image workspace appear here with their prompt.</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-border-divider">
            {flags.map(([id, r]) => {
              const flag = r.flag!;
              return (
                <li key={id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-text-secondary">{flag.scope === "preset" ? flag.preset || "Restaurant preset" : "Every dish"}</p>
                      <Link to={`${ROUTES.adminStudio}?for=${id}`} className="text-sm font-semibold text-brand-navy hover:underline">{r.title}</Link>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      type="button"
                      onClick={() => markReview(id, { title: r.title, flagged: view !== "open", flag: { ...flag, resolvedAt: view === "open" ? new Date().toISOString() : undefined } })}
                    >
                      {view === "open" ? "Resolve issue" : "Reopen issue"}
                    </Button>
                  </div>
                  <p className="text-xs text-text-primary">{flag.categories.join(" · ")}</p>
                  {flag.notes && <p className="text-xs text-text-secondary">{flag.notes}</p>}
                  {flag.prompt && (
                    <details className="mt-1 text-[11px] text-text-secondary">
                      <summary className="cursor-pointer font-semibold">Captured prompt</summary>
                      <p className="mt-1 break-words">{flag.prompt}</p>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="text-xs text-text-secondary">Preset rules and flags are kept in this browser and apply to photos generated from it.</p>

      {uploading && (
        <UploadDialog
          onClose={() => setUploading(false)}
          onSaved={(img) => {
            patch("references", [...(selected.references ?? []).filter(Boolean), img.src].slice(0, 3));
            setUploading(false);
          }}
        />
      )}
    </div>
  );
}
