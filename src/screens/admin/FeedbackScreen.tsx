"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { feedbackApi, getErrorMessage, type Feedback, type FeedbackCategory, type FeedbackStatus } from "@/lib/api";
import { useApiResource } from "@/lib/hooks";
import { toast } from "@/lib/store/toast";
import { cn } from "@/lib/utils";
import { PageHeader, FIELD, Loading } from "./ui";
import { Button, EmptyState, Field, Input, Select } from "./primitives";

const CATEGORY: Record<FeedbackCategory, { label: string; bar: string }> = {
  bug: { label: "Problem", bar: "bg-accent" },
  idea: { label: "Idea", bar: "bg-primary" },
  content: { label: "Content", bar: "bg-brand-navy" },
  praise: { label: "Praise", bar: "bg-positive-ink" },
  other: { label: "General", bar: "bg-text-secondary" },
};
const CATEGORIES = Object.keys(CATEGORY) as FeedbackCategory[];
const STATUS: Record<FeedbackStatus, string> = { new: "New", reviewed: "Reviewed", followed_up: "Followed up", closed: "Closed" };
const STATUSES = Object.keys(STATUS) as FeedbackStatus[];
const STATUS_TONE: Record<FeedbackStatus, string> = {
  new: "bg-primary-soft text-primary",
  reviewed: "bg-accent-soft text-accent-ink",
  followed_up: "bg-positive text-positive-ink",
  closed: "bg-background-warm text-text-secondary",
};
const CATEGORY_TONE: Record<FeedbackCategory, string> = {
  bug: "bg-accent-soft text-accent-ink",
  idea: "bg-primary-soft text-primary",
  content: "bg-navy-soft text-brand-navy",
  praise: "bg-positive text-positive-ink",
  other: "bg-positive text-positive-ink",
};
const PLATFORMS = ["Mobile (Flutter)", "Web"] as const;
type Platform = (typeof PLATFORMS)[number];
const platformOf = (item: Feedback): Platform => (item.platform === "web" ? "Web" : "Mobile (Flutter)");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

const PANEL = "rounded-2xl border border-border-default bg-white";

function StatusPill({ status }: { status: FeedbackStatus }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold", STATUS_TONE[status])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {STATUS[status]}
    </span>
  );
}

function CategoryPill({ category }: { category: FeedbackCategory }) {
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold", CATEGORY_TONE[category])}>{CATEGORY[category]?.label}</span>;
}

function MetricCard({
  icon,
  label,
  value,
  detail,
  tone = "navy",
}: {
  icon: IconName;
  label: string;
  value: number;
  detail: string;
  tone?: "navy" | "orange" | "teal";
}) {
  return (
    <div className={cn(PANEL, "min-w-0 p-4")}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-text-secondary">{label}</span>
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-xl",
            tone === "orange"
              ? "bg-accent-soft text-accent-ink"
              : tone === "teal"
                ? "bg-positive text-positive-ink"
                : "bg-primary-soft text-primary",
          )}
        >
          <Icon name={icon} size={18} />
        </span>
      </div>
      <div className="mt-2 text-[30px] font-semibold leading-none tabular-nums tracking-[-0.04em] text-brand-navy">
        {value}
      </div>
      <p className="mt-2 text-[12px] text-text-secondary">{detail}</p>
    </div>
  );
}

function Detail({ item, onChanged }: { item: Feedback; onChanged: () => void }) {
  const [notes, setNotes] = useState(item.adminNotes ?? "");
  const [busy, setBusy] = useState(false);

  async function update(body: Parameters<typeof feedbackApi.adminUpdate>[1], done: string) {
    setBusy(true);
    try {
      await feedbackApi.adminUpdate(item.feedbackId, body);
      toast.success(done);
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setBusy(false);
  }

  const facts = [
    `Received ${day(item.createdAt)}`,
    item.rating ? `${item.rating} of 5` : null,
    item.screen ? `Screen: ${item.screen}` : null,
    item.appVersion ? `Version ${item.appVersion}` : null,
  ].filter(Boolean);
  const { consent, contactEmail, contactPhone } = item.followUp;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-accent-ink">{facts.join(" · ")}</span>
        <StatusPill status={item.status} />
      </div>
      <h2 className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-brand-navy">{CATEGORY[item.category]?.label} feedback</h2>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <CategoryPill category={item.category} />
        <span className="rounded-md border border-border-default px-2 py-0.5 text-[11px] font-medium text-text-secondary">{platformOf(item)}</span>
      </div>
      <h3 className="mt-5 text-[13px] font-semibold text-text-primary">Message</h3>
      <p className="mt-2 whitespace-pre-wrap break-words rounded-xl border border-border-default p-4 text-[13px] leading-relaxed text-text-primary">{item.message}</p>
      <p className="mt-3 break-words text-[12px] text-text-secondary">
        {consent ? `May be contacted: ${[contactEmail, contactPhone].filter(Boolean).join(", ")}` : "Did not agree to be contacted."}
      </p>
      <div className="mt-5 border-t border-border-divider pt-4">
        <h3 className="mb-2 text-[13px] font-semibold text-text-primary">Status</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Set status">
          {STATUSES.map((value) => (
            <Button
              key={value}
              size="sm"
              variant={value === item.status ? "primary" : "secondary"}
              aria-pressed={value === item.status}
              // The server refuses a follow-up the person didn't agree to.
              disabled={busy || (value === "followed_up" && !consent)}
              onClick={() => value !== item.status && void update({ status: value }, `Marked ${STATUS[value].toLowerCase()}`)}
            >
              {STATUS[value]}
            </Button>
          ))}
        </div>
        <label className="mt-4 block text-xs font-semibold text-text-primary">
          Internal notes
          <textarea rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className={cn(FIELD, "mt-1")} />
        </label>
        <Button
          variant="secondary"
          size="sm"
          className="mt-2"
          disabled={busy || notes === (item.adminNotes ?? "")}
          onClick={() => void update({ adminNotes: notes.trim() || null }, "Notes saved")}
        >
          Save notes
        </Button>
      </div>
    </>
  );
}

/** Feedback (the admin handoff's inbox): everything sent through the app's Give feedback page, newest first. */
export function FeedbackScreen() {
  const res = useApiResource(() => feedbackApi.adminList(), []);
  const items = res.data ?? [];
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FeedbackCategory | "All">("All");
  const [platform, setPlatform] = useState<Platform | "All">("All");
  const [status, setStatus] = useState<FeedbackStatus | "All">("All");
  const [contactOnly, setContactOnly] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const needle = query.trim().toLowerCase();
  const filtered = items.filter(
    (i) =>
      (category === "All" || i.category === category) &&
      (platform === "All" || platformOf(i) === platform) &&
      (status === "All" || i.status === status) &&
      (!contactOnly || i.followUp.consent) &&
      (!needle || i.message.toLowerCase().includes(needle)),
  );
  // The detail always belongs to the visible list.
  const selected = filtered.find((i) => i.feedbackId === selectedId) ?? filtered[0];
  const clearFilters = () => {
    setQuery("");
    setCategory("All");
    setPlatform("All");
    setStatus("All");
    setContactOnly(false);
  };
  const count = (s: FeedbackStatus) => items.filter((i) => i.status === s).length;

  const header = (
    <PageHeader
      title="Feedback"
      subtitle="Find patterns in product feedback, review incoming items, and track what the team has addressed."
    />
  );

  // Until a list has arrived there is nothing to count, so no zeros or "no feedback" here.
  if (!res.data) {
    return (
      <div className="min-w-0">
        {header}
        {res.error ? (
          <div role="alert" className={cn(PANEL, "mt-4")}>
            <EmptyState
              kind="error"
              icon="alert"
              title="Feedback didn’t load"
              description={res.error}
              actions={
                <Button variant="secondary" onClick={res.refetch}>
                  Try again
                </Button>
              }
            />
          </div>
        ) : (
          <Loading label="Loading feedback" />
        )}
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {header}
      {res.error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 text-sm text-error-ink">
          <p>Couldn’t refresh the list, so it may be out of date. {res.error}</p>
          <Button variant="secondary" size="sm" onClick={res.refetch}>
            Try again
          </Button>
        </div>
      )}

      <section className="mb-5 mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Feedback metrics">
        <MetricCard label="All items" value={items.length} detail="Across both platforms" icon="shareEmail" />
        <MetricCard label="New" value={count("new")} detail="Awaiting review" icon="task" tone="orange" />
        <MetricCard label="Reviewed" value={count("reviewed")} detail="Read by the team" icon="history" />
        <MetricCard label="Followed up" value={count("followed_up")} detail="Person contacted" icon="checkCircle" tone="teal" />
      </section>

      <section className="mb-6 grid gap-3 lg:grid-cols-[1.3fr_1fr]" aria-label="Breakdown">
        <div className={cn(PANEL, "p-5")}>
          <h2 className="text-[15px] font-semibold text-brand-navy">Feedback by category</h2>
          <p className="mb-3 mt-0.5 text-[12px] text-text-secondary">Distribution of items</p>
          <div className="grid gap-2.5">
            {CATEGORIES.map((value) => {
              const total = items.filter((i) => i.category === value).length;
              return (
                <div key={value} className="grid grid-cols-[5.25rem_1fr_1.75rem] items-center gap-3">
                  <span className="text-[12px] font-medium text-text-primary">{CATEGORY[value].label}</span>
                  <div aria-hidden className="h-2 rounded-full bg-background-warm">
                    <div className={cn("h-full rounded-full", CATEGORY[value].bar)} style={{ width: `${items.length ? (total / items.length) * 100 : 0}%` }} />
                  </div>
                  <span className="text-right text-[12px] font-semibold tabular-nums text-primary">{total}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className={cn(PANEL, "p-5")}>
          <h2 className="text-[15px] font-semibold text-brand-navy">Feedback by platform</h2>
          <p className="mb-3 mt-0.5 text-[12px] text-text-secondary">Mobile and web items</p>
          <div className="grid gap-2">
            {PLATFORMS.map((value) => (
              <div key={value} className="flex items-center justify-between rounded-xl border border-border-default px-3 py-2.5">
                <span className="text-[13px] font-medium text-text-primary">{value}</span>
                <span className="font-semibold tabular-nums text-primary">{items.filter((i) => platformOf(i) === value).length}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(310px,1fr)]" aria-label="Review feedback">
        <div className={cn(PANEL, "overflow-hidden")}>
          <div className="border-b border-border-divider p-4">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-brand-navy">Inbox</h2>
              <span className="text-[12px] text-text-secondary" aria-live="polite">
                {filtered.length} of {items.length} items
              </span>
            </div>
            <Field label="Search feedback">
              <Input type="search" placeholder="Search text" value={query} onChange={(e) => setQuery(e.target.value)} />
            </Field>
            <label className="mt-3 flex min-h-8 cursor-pointer items-center gap-2 text-[12px] text-text-primary">
              <input type="checkbox" checked={contactOnly} onChange={(e) => setContactOnly(e.target.checked)} className="size-4 accent-brand-navy" />
              Only people we can contact
            </label>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Field label="Category filter">
                <Select value={category} onChange={(e) => setCategory(e.target.value as FeedbackCategory | "All")}>
                  <option value="All">All categories</option>
                  {CATEGORIES.map((v) => (
                    <option key={v} value={v}>
                      {CATEGORY[v].label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Platform filter">
                <Select value={platform} onChange={(e) => setPlatform(e.target.value as Platform | "All")}>
                  <option value="All">All platforms</option>
                  {PLATFORMS.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Status filter">
                <Select value={status} onChange={(e) => setStatus(e.target.value as FeedbackStatus | "All")}>
                  <option value="All">All statuses</option>
                  {STATUSES.map((v) => (
                    <option key={v} value={v}>
                      {STATUS[v]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState
              icon="shareEmail"
              title={items.length ? "No matching items" : "No feedback here yet"}
              description={items.length ? "Try a different search or clear your filters." : "Feedback sent from the app will appear here."}
              actions={
                items.length ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="divide-y divide-border-divider" aria-label="Feedback list">
              {filtered.map((item) => (
                <li key={item.feedbackId}>
                  <button
                    type="button"
                    aria-pressed={item === selected}
                    onClick={() => setSelectedId(item.feedbackId)}
                    className={cn(
                      "relative flex w-full min-w-0 items-start gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus",
                      item === selected && "bg-background-warm",
                    )}
                  >
                    {item === selected && <span aria-hidden className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-primary" />}
                    <span className="min-w-0 flex-1">
                      <span className="mb-1 flex flex-wrap items-center gap-1.5">
                        <CategoryPill category={item.category} />
                        <span className="text-[11px] text-text-secondary">{platformOf(item)}</span>
                      </span>
                      <span className="block truncate text-[13px] font-semibold leading-snug text-text-primary">{item.message}</span>
                      <span className="mt-0.5 block text-[12px] text-text-secondary">
                        {day(item.createdAt)}
                        {item.rating ? ` · ${item.rating} of 5` : ""}
                        {item.followUp.consent ? " · Can contact" : ""}
                      </span>
                    </span>
                    <StatusPill status={item.status} />
                    <Icon name="chevronRight" size={15} className="mt-1 hidden shrink-0 text-text-secondary sm:block" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={cn(PANEL, "min-w-0 p-5 xl:sticky xl:top-24")} aria-label="Feedback detail">
          {selected ? (
            <Detail key={`${selected.feedbackId}-${selected.status}`} item={selected} onChanged={res.refetch} />
          ) : (
            <EmptyState icon="shareEmail" title="Select an item" description="Choose an item from the inbox to see its details." />
          )}
        </div>
      </section>
    </div>
  );
}
