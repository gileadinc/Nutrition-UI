"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { PageHeader } from "./ui";
import { EmptyState, Field, Input, Notice, Select } from "./primitives";

const CATEGORIES = ["Problem", "Idea", "General"] as const;
const PLATFORMS = ["Mobile (Flutter)", "Web"] as const;
const STATUSES = ["New", "In review", "Resolved"] as const;
type Category = (typeof CATEGORIES)[number];
type Platform = (typeof PLATFORMS)[number];
type Status = (typeof STATUSES)[number];

/** One piece of product feedback. There is no feedback API yet, so the inbox is empty. */
interface FeedbackItem {
  id: string;
  title: string;
  message: string;
  category: Category;
  platform: Platform;
  status: Status;
}

const SUPPORT_EMAIL = "support@forkthis.app";

const CATEGORY_BAR: Record<Category, string> = {
  Problem: "bg-accent",
  Idea: "bg-primary",
  General: "bg-positive-ink",
};

const PANEL = "rounded-2xl border border-border-default bg-white";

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

/**
 * Feedback (the admin handoff's inbox, 2026-12-24). The app's Give feedback page sends by email, and
 * there is no API to collect it here yet, so every count is a true zero and the inbox says where
 * feedback goes in the meantime. The layout is ready for a feed.
 */
export function FeedbackScreen() {
  const items: FeedbackItem[] = [];
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "All">("All");
  const [platform, setPlatform] = useState<Platform | "All">("All");
  const [status, setStatus] = useState<Status | "All">("All");
  const count = (s: Status) => items.filter((i) => i.status === s).length;

  return (
    <div className="min-w-0">
      <PageHeader
        title="Feedback"
        subtitle="Find patterns in product feedback, review incoming items, and track what the team has addressed."
      />
      <Notice tone="info" title="Live inbox not connected" className="mb-6 mt-4">
        Feedback sent from the app&apos;s Give feedback page arrives by email at{" "}
        <span className="font-medium text-primary">{SUPPORT_EMAIL}</span>. It will appear here once a
        feedback service is connected.
      </Notice>

      <section className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Feedback metrics">
        <MetricCard label="All items" value={items.length} detail="Across both platforms" icon="shareEmail" />
        <MetricCard label="New" value={count("New")} detail="Awaiting review" icon="task" tone="orange" />
        <MetricCard label="In review" value={count("In review")} detail="Being assessed" icon="history" />
        <MetricCard label="Resolved" value={count("Resolved")} detail="Marked addressed" icon="checkCircle" tone="teal" />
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
                  <span className="text-[12px] font-medium text-text-primary">{value}</span>
                  <div aria-hidden className="h-2 rounded-full bg-background-warm">
                    <div
                      className={cn("h-full rounded-full", CATEGORY_BAR[value])}
                      style={{ width: `${items.length ? (total / items.length) * 100 : 0}%` }}
                    />
                  </div>
                  <span className="text-right text-[12px] font-semibold tabular-nums text-primary">
                    {total}
                  </span>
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
              <div
                key={value}
                className="flex items-center justify-between rounded-xl border border-border-default px-3 py-2.5"
              >
                <span className="text-[13px] font-medium text-text-primary">{value}</span>
                <span className="font-semibold tabular-nums text-primary">
                  {items.filter((i) => i.platform === value).length}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(310px,1fr)]"
        aria-label="Review feedback"
      >
        <div className={cn(PANEL, "overflow-hidden")}>
          <div className="border-b border-border-divider p-4">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-brand-navy">Inbox</h2>
              <span className="text-[12px] text-text-secondary">0 items</span>
            </div>
            <Field label="Search feedback">
              <Input
                type="search"
                placeholder="Search title or text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </Field>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Field label="Category filter">
                <Select value={category} onChange={(e) => setCategory(e.target.value as Category | "All")}>
                  <option value="All">All categories</option>
                  {CATEGORIES.map((v) => (
                    <option key={v}>{v}</option>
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
                <Select value={status} onChange={(e) => setStatus(e.target.value as Status | "All")}>
                  <option value="All">All statuses</option>
                  {STATUSES.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>
          <EmptyState
            icon="shareEmail"
            title="No feedback here yet"
            description="Messages from the app go to the support inbox by email until a feedback service is connected."
          />
        </div>
        <div className={cn(PANEL, "min-w-0 p-5 xl:sticky xl:top-24")} aria-label="Feedback detail">
          <EmptyState
            icon="shareEmail"
            title="Select an item"
            description="Choose an item from the inbox to see its details."
          />
          <div className="mt-5 rounded-xl border border-border-default p-3 text-[12px] leading-relaxed text-text-secondary">
            <span className="font-semibold text-text-primary">Live collection is not connected.</span>{" "}
            Feedback reaches <span className="break-words font-medium text-primary">{SUPPORT_EMAIL}</span>{" "}
            by email.
          </div>
        </div>
      </section>
    </div>
  );
}
