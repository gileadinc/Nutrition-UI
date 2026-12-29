"use client";

import { useState, type ReactNode, useEffect } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { adminApi, getErrorMessage, type AdminItem } from "@/lib/api";
import { ROUTES } from "@/lib/constants/routes";
import { useApiResource } from "@/lib/hooks";
import { Link, useNavigate } from "@/lib/nav";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { authorOf, daysSince, formatDate, listOf, num, updatedAt, useCatalogue } from "./catalogue";
import { IMAGE_CHECKS, macroCheck, requirements } from "./checks";
import { DIFFICULTIES, pickedTag } from "./creator/tags";
import { contentType, itemName, toFormValues, type ContentType } from "./contentTypes";
import { PreviewCard } from "./EditorScreen";
import { placeholderFor, useLibrary } from "./imageLibrary";
import { Button } from "./primitives";
import { RejectPanel } from "./RejectPanel";
import { useReviewQueue } from "./ReviewScreen";
import { useAdminSettings } from "./settingsStore";
import { CARD, Loading, StatusBadge } from "./ui";

export function ReviewItemScreen({ kind, id }: { kind: string; id: string }) {
  const type = contentType(kind);
  const res = useApiResource(() => adminApi.get(type.kind, id), [type.kind, id]);
  if (res.error)
    return (
      <div className={CARD}>
        <p role="alert" className="text-sm text-error-ink">{res.error}</p>
        <Button variant="secondary" onClick={res.refetch} className="mt-3">Try again</Button>
      </div>
    );
  if (!res.data) return <Loading />;
  return <ReviewItem key={id} type={type} item={res.data} />;
}

function Section({ id, title, intro, children }: { id: string; title: string; intro: string; children: ReactNode }) {
  return (
    <section id={id} className={cn(CARD, "scroll-mt-4")}>
      <h2 className="text-[15px] type-display text-brand-navy">{title}</h2>
      <p className="text-xs text-text-secondary">{intro}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-4 gap-y-2 text-[13px] max-sm:[&_dd]:mb-2 sm:grid-cols-[140px_minmax(0,1fr)]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-text-secondary">{k}</dt>
          <dd className="text-text-primary">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReviewItem({ type, item }: { type: ContentType; item: AdminItem }) {
  const navigate = useNavigate();
  const settings = useAdminSettings();
  const library = useLibrary();
  const cat = useCatalogue();
  const queue = useReviewQueue(cat.data);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  /** Phones show one of the two at a time. */
  const [view, setView] = useState<"details" | "preview">("details");

  const name = itemName(type, item);
  const placeholder = placeholderFor(library, type.kind, item.id);
  const missing = requirements(type.kind, toFormValues(type, item), settings, !!placeholder).filter((r) => !r.met);
  const macros = macroCheck(item);
  const pos = queue.findIndex((e) => e.kind === type.kind && e.item.id === item.id);
  const prev = pos > 0 ? queue[pos - 1] : null;
  const next = pos >= 0 && pos < queue.length - 1 ? queue[pos + 1] : null;
  const status = String(item.status ?? "").toUpperCase();
  const has = (k: string) => type.fields.some((f) => f.key === k);

  async function decide(decision: "APPROVED" | "REJECTED") {
    setBusy(true);
    try {
      await adminApi.publish(type.kind, item.id, { status: decision, reviewNotes: note.trim() || undefined });
      toast.success(decision === "APPROVED" ? `${name} approved` : `${name} sent back`);
      navigate(next ? ROUTES.adminReviewItem(next.kind, next.item.id) : ROUTES.adminReview);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  }

  async function publishNow() {
    setBusy(true);
    try {
      await adminApi.publish(type.kind, item.id, { status: "PUBLISHED" });
      toast.success(`${name} is live`);
      navigate(ROUTES.adminReview);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  }

  async function reopen() {
    setBusy(true);
    try {
      await adminApi.publish(type.kind, item.id, { status: "IN_REVIEW" });
      toast.success(`${name} reopened for review`);
      cat.refetch();
      setBusy(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  }

  const sections = [
    { id: "summary", label: "Summary", ok: true, note: "" },
    ...(has("calories") ? [{ id: "nutrition", label: "Nutrition", ok: !macros?.off, note: macros?.off ? "Macros off" : "" }] : []),
    ...(type.kind === "recipes" ? [{ id: "recipe", label: "Recipe", ok: true, note: "" }] : []),
    { id: "image", label: "Image", ok: !!item.imageUrl, note: item.imageUrl ? "" : placeholder ? "Placeholder" : "Missing" },
    { id: "checks", label: "Checks", ok: missing.length === 0, note: missing.length ? `${missing.length} missing` : "" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="-mx-4 -mt-6 flex flex-wrap items-center gap-3 border-b border-border-default bg-background-base px-4 py-3 md:-mx-6 md:px-6">
        <Link to={ROUTES.adminReview} className="inline-flex items-center gap-1 text-xs type-button text-brand-navy">
          <Icon name="chevronLeft" size={14} /> <span className="max-sm:sr-only">Back to queue</span>
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg type-display text-brand-navy">{name}</h1>
          <p className="text-[11px] text-text-secondary">
            {type.label} · by {authorOf(item)}
            {daysSince(updatedAt(item)) !== null && ` · waiting ${daysSince(updatedAt(item))} ${daysSince(updatedAt(item)) === 1 ? "day" : "days"}`}
          </p>
        </div>
        <Link to={ROUTES.adminCatalogueItem(type.kind, item.id)} className="inline-flex items-center gap-1 text-xs type-button text-brand-navy">
          <Icon name="pencilEdit" size={13} /> <span className="max-sm:sr-only">Edit</span>
        </Link>
        <span className="basis-full sm:hidden" />
        <StatusBadge status={item.status} />
        {pos >= 0 && (
          <span className="flex items-center gap-1 text-xs text-text-secondary">
            <button type="button" disabled={!prev} aria-label="Previous in queue" onClick={() => prev && navigate(ROUTES.adminReviewItem(prev.kind, prev.item.id))} className="grid size-7 place-items-center rounded disabled:opacity-30">
              <Icon name="chevronLeft" size={14} />
            </button>
            {pos + 1} of {queue.length}
            <button type="button" disabled={!next} aria-label="Next in queue" onClick={() => next && navigate(ROUTES.adminReviewItem(next.kind, next.item.id))} className="grid size-7 place-items-center rounded disabled:opacity-30">
              <Icon name="chevronRight" size={14} />
            </button>
          </span>
        )}
        {status === "APPROVED" ? (
          <>
            <Button size="sm" className="max-sm:ml-auto" disabled={missing.length > 0} loading={busy} onClick={() => void publishNow()}>
              Publish
            </Button>
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void reopen()}>
              Reopen for review
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" className="max-sm:ml-auto" disabled={status === "PUBLISHED"} loading={busy} onClick={() => void decide("APPROVED")}>
              Approve
            </Button>
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => setRejecting(true)}>
              Reject
            </Button>
          </>
        )}
      </div>

      <section aria-label="Content workflow" className="rounded-xl border border-border-default bg-white p-3 sm:p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Content workflow</p>
        <ol className="mt-2 grid grid-cols-3 gap-2 text-[12px] sm:text-[13px]">
          {[
            { label: "Create", done: status !== "DRAFT", current: status === "DRAFT" },
            { label: "Review", done: status === "APPROVED" || status === "PUBLISHED", current: status === "IN_REVIEW" },
            { label: "Publish", done: status === "PUBLISHED", current: status === "APPROVED" },
          ].map((step, index) => (
            <li
              key={step.label}
              aria-current={step.current ? "step" : undefined}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-lg px-2 py-2 font-semibold",
                step.current ? "bg-accent-soft text-accent-ink" : step.done ? "bg-background-warm text-brand-navy" : "text-text-secondary",
              )}
            >
              <span className="grid size-5 shrink-0 place-items-center rounded-full border border-current text-[11px]">
                {step.done ? "✓" : index + 1}
              </span>
              <span>{step.label}</span>
            </li>
          ))}
        </ol>
      </section>

      {rejecting && (
        <div className="relative z-20 -mt-3 md:-mt-5 md:h-0">
          <div className="md:absolute md:right-0 md:top-2 md:w-[420px]">
            <RejectPanel
              author={authorOf(item)}
              kind={type.kind}
              note={note}
              onNote={setNote}
              busy={busy}
              onSubmit={() => void decide("REJECTED")}
              onClose={() => setRejecting(false)}
            />
          </div>
        </div>
      )}

      <div role="group" aria-label="Show" className="flex w-fit gap-1 rounded-xl border border-border-default bg-white p-1 md:hidden">
        {(["details", "preview"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={cn("rounded-lg px-4 py-2 text-xs type-button capitalize", view === v ? "bg-brand-navy text-text-on-dark" : "text-text-secondary")}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[160px_minmax(0,1fr)] xl:grid-cols-[160px_minmax(0,1fr)_320px]">
        <SectionRail sections={sections} />

        <div className={cn("flex min-w-0 flex-col gap-4", view === "preview" && "max-md:hidden")}>
          <Section id="summary" title="Summary" intro="What it is, who sent it, and when.">
            <Rows
              rows={[
                ["Description", String(item.description ?? item.summary ?? "")],
                ...(has("category") ? ([["Category", String(item.category ?? "")]] as [string, ReactNode][]) : []),
                ...(has("outcome") ? ([["Outcome", String(item.outcome ?? "")]] as [string, ReactNode][]) : []),
                ...(item.restaurantName ? ([["Restaurant", String(item.restaurantName)]] as [string, ReactNode][]) : []),
                ["Author", authorOf(item)],
                ["Submitted", formatDate(updatedAt({ id: item.id, updatedAt: item.submittedAt ?? item.createdAt }))],
                ["Last updated", formatDate(updatedAt(item))],
              ]}
            />
          </Section>

          {has("calories") && (
            <Section id="nutrition" title="Nutrition" intro="Per serving, as shown on the card.">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  ["Calories", "calories", "kcal"],
                  ["Protein", "protein", "g"],
                  ["Carbs", "carbs", "g"],
                  ["Fat", "fat", "g"],
                  ...(num(item.sodium) !== null ? [["Sodium", "sodium", "mg"]] : []),
                  ...(num(item.sugar) !== null ? [["Sugar", "sugar", "g"]] : []),
                ].map(([label, k, unit]) => (
                  <div key={k}>
                    <dt className="text-[11px] text-text-secondary">{label}</dt>
                    <dd className="text-base font-semibold text-text-primary">
                      {num(item[k]) !== null ? `${num(item[k])} ${unit}` : "—"}
                    </dd>
                  </div>
                ))}
              </dl>
              {macros && (
                <p className={cn("mt-3 text-xs", macros.off ? "font-semibold text-accent-ink" : "text-text-secondary")}>
                  Macros add up to about {macros.implied} kcal{macros.off ? " — check the calories." : "."}
                </p>
              )}
            </Section>
          )}

          {type.kind === "recipes" && (
            <Section id="recipe" title="Recipe" intro="How long it takes and how to make it.">
              <Rows rows={[["Time", num(item.prepTimeMinutes) !== null ? `${num(item.prepTimeMinutes)} min` : ""], ["Difficulty", pickedTag(listOf(item.goalTags).join("\n"), DIFFICULTIES)], ["Servings", String(item.servings ?? "")]]} />
              <p className="mt-4 text-[13px] font-semibold text-text-primary">Ingredients ({listOf(item.ingredients).length})</p>
              <ul className="mt-1 list-disc pl-5 text-[13px] text-text-primary">
                {listOf(item.ingredients).map((x, i) => <li key={i}>{x}</li>)}
              </ul>
              <p className="mt-4 text-[13px] font-semibold text-text-primary">Steps ({listOf(item.steps).length})</p>
              <ol className="mt-1 list-decimal pl-5 text-[13px] text-text-primary">
                {listOf(item.steps).map((x, i) => <li key={i}>{x}</li>)}
              </ol>
            </Section>
          )}

          <Section id="image" title="Image" intro="The picture and where it came from.">
            {item.imageUrl || placeholder ? (
              <>
                <span className="rounded border border-border-default px-1.5 py-0.5 text-[10px] font-semibold uppercase text-text-secondary">
                  {item.imageUrl ? "Hosted" : placeholder?.source === "generated" ? "Simulated placeholder" : "Uploaded placeholder"}
                </span>
                <AppImage src={item.imageUrl || placeholder!.src} alt={placeholder?.alt ?? ""} className="mt-3 max-h-96 w-full max-w-lg rounded-xl object-contain" />
                <div className="mt-3">
                  <Rows
                    rows={[
                      ["Alt text", placeholder?.alt ?? ""],
                      ["Source", item.imageUrl ? String(item.imageUrl) : `${placeholder?.title} · stored in this browser only`],
                    ]}
                  />
                </div>
              </>
            ) : (
              <p className="text-sm text-text-secondary">No image yet.</p>
            )}
          </Section>

          <Section id="checks" title="Checks" intro="What to look for before approving. None of this blocks approval.">
            <p className="text-[13px] font-semibold text-text-primary">Image checks</p>
            <ul className="mt-1 space-y-1.5 text-[13px]">
              {IMAGE_CHECKS.map((c) => (
                <li key={c.title}>
                  <b className="text-text-primary">{c.title}</b> <span className="text-text-secondary">— {c.body}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] font-semibold text-text-primary">Still needed before publishing</p>
            {missing.length === 0 ? (
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-text-secondary">
                <Icon name="checkCircle" size={14} className="text-positive-ink" /> Nothing — this can be published once approved.
              </p>
            ) : (
              <ul className="mt-1 list-disc pl-5 text-[13px] text-accent-ink">
                {missing.map((m) => <li key={m.id}>{m.label}</li>)}
              </ul>
            )}
          </Section>
        </div>

        <aside className={cn("flex flex-col gap-4 lg:col-span-2 xl:sticky xl:top-4 xl:col-span-1", view === "details" && "max-md:hidden")}>
          <p className="text-xs font-semibold text-text-secondary">As people see it in the app</p>
          <PreviewCard type={type} values={item} placeholder={placeholder} />
          <div className={CARD}>
            <p className="text-[13px] font-semibold text-text-primary">Before you decide</p>
            <p className="mt-1 text-xs text-text-secondary">
              {missing.length
                ? `${missing.length} publishing field${missing.length === 1 ? " is" : "s are"} missing. You can still approve, but it can’t be published until they’re added.`
                : "Required publishing fields are present. Check the image and details before approving."}
            </p>
            <a href="#checks" className="mt-2 inline-block text-xs type-button text-brand-navy">
              See review checks →
            </a>
          </div>
        </aside>
      </div>

    </div>
  );
}

/** The section links, with the one being read highlighted. */
function SectionRail({ sections }: { sections: { id: string; label: string; note?: string | null }[] }) {
  const [active, setActive] = useState("summary");
  const ids = sections.map((s) => s.id).join();
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((e) => e.isIntersecting);
        if (seen) setActive(seen.target.id);
      },
      // A band near the top of the window: whichever section crosses it is the one being read.
      { rootMargin: "-20% 0px -70% 0px" },
    );
    for (const id of ids.split(",")) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [ids]);

  return (
    <nav aria-label="Sections" className="hidden flex-col gap-1 lg:sticky lg:top-4 lg:flex">
      {sections.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          aria-current={active === s.id ? "location" : undefined}
          onClick={() => setActive(s.id)}
          className={cn(
            "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] text-text-primary hover:bg-navy-soft",
            active === s.id && "bg-navy-soft font-semibold",
          )}
        >
          {s.label}
          {s.note ? (
            <span className="text-[10px] font-semibold text-accent-ink">{s.note}</span>
          ) : (
            <Icon name="checkCircle" size={14} className="text-positive-ink" />
          )}
        </a>
      ))}
    </nav>
  );
}
