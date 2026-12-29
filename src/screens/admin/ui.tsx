"use client";

import { useState, type ReactNode } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { Icon, type IconName } from "@/components/Icon";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";

/** Shared look for the admin console (cards, pills, badges, charts). */

export const CARD =
  "rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05),0_4px_16px_rgba(16,24,40,0.05)]";
/** Settings' bordered card and its heading (the handoff's Settings panels). */
export const SETTINGS_PANEL = "rounded-2xl border border-border-default bg-white p-5 sm:p-6 scroll-mt-4";
export const SETTINGS_TITLE = "text-lg font-bold tracking-tight text-text-primary";
export const PILL =
  "inline-flex h-7 items-center gap-1.5 rounded-full border border-border-default bg-white px-3 text-xs text-text-primary disabled:opacity-50";
export const BTN_DARK =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-primary px-3.5 text-[13px] type-button text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_LIGHT =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-border-default bg-white px-3.5 text-[13px] type-button text-brand-navy hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_DANGER =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-error-red px-3.5 text-[13px] type-button text-white disabled:opacity-50";
export const FIELD =
  "w-full rounded-lg border border-border-default bg-white px-3 py-2 text-sm text-text-primary outline-none placeholder:text-text-neutral-400 focus:border-focus focus:ring-[3px] focus:ring-focus/15";

/**
 * Categorical chart palette: four identity hues, validated for all-pairs contrast and
 * colour-vision-deficiency separation (a fifth slot fails that check — see CHART_OTHER).
 * Matches forkthis-admin-developer-handoff's src/theme/tokens.ts CHART_PALETTE.
 */
export const CHART_COLORS = ["#b94708", "#131f38", "#6c9ad6", "#f0a468"];
/** Residual bucket for anything past the four identity hues: neutral, always labelled "Other". */
export const CHART_OTHER = "#8a8f98";

/** Keeps the top (CHART_COLORS.length - 1) slices and folds the rest into one "Other" slice, flagged `isOther`. */
function topWithOther(data: Slice[], otherLabel = "Other"): (Slice & { isOther?: boolean })[] {
  const max = CHART_COLORS.length - 1;
  if (data.length <= CHART_COLORS.length) return data;
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const kept = sorted.slice(0, max);
  const rest = sorted.slice(max).reduce((n, d) => n + d.value, 0);
  return rest > 0 ? [...kept, { label: otherLabel, value: rest, isOther: true }] : kept;
}

const sliceColor = (i: number, isOther?: boolean) => (isOther ? CHART_OTHER : CHART_COLORS[i % CHART_COLORS.length]);

export function PageHeader({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[28px] font-medium leading-tight tracking-[-0.045em] text-brand-navy">{title}</h1>
        {subtitle && <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-text-secondary">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[15px] type-display text-brand-navy">{children}</h2>
      {aside}
    </div>
  );
}

/** Toggle chip: teal with a tick when on. */
export function Chip({
  on,
  onClick,
  children,
  count,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  count?: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs",
        on
          ? "border-[var(--admin-selected)] bg-[var(--admin-selected)] font-semibold text-[var(--admin-on-selected)]"
          : "border-border-default bg-white text-text-primary hover:bg-navy-soft",
      )}
    >
      {on && <Icon name="tick" size={12} />}
      {children}
      {count !== undefined && <span className={on ? "text-white/90" : "text-text-secondary"}>{count}</span>}
    </button>
  );
}

/** Two-to-four option segmented control. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string; icon?: IconName }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-navy-soft p-0.5 text-xs">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex items-center gap-1 rounded-md px-2.5 py-1",
            value === o.value ? "bg-white font-semibold text-text-primary shadow-sm" : "text-text-secondary",
          )}
        >
          {o.icon && <Icon name={o.icon} size={13} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-navy-soft text-text-primary",
  IN_REVIEW: "bg-accent-soft text-accent-ink",
  APPROVED: "bg-brand-teal-soft text-positive-ink",
  PUBLISHED: "bg-navy-100 text-brand-navy",
  REJECTED: "bg-error-red/10 text-error-ink",
  UNPUBLISHED: "border border-border-default bg-white text-text-secondary",
};

export const statusLabel = (s?: string | null) => {
  const v = (s ?? "").toUpperCase();
  return v === "IN_REVIEW" ? "In review" : v ? v[0] + v.slice(1).toLowerCase() : "Unknown";
};

export function StatusBadge({ status }: { status?: string | null }) {
  const v = (status ?? "").toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold",
        STATUS_STYLE[v] ?? "bg-navy-soft text-text-secondary",
      )}
    >
      <span aria-hidden className="text-[8px]">
        {v === "UNPUBLISHED" ? "○" : "●"}
      </span>
      {statusLabel(status)}
    </span>
  );
}

export function WarnBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-ink">
      <Icon name="alert" size={11} />
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  caption,
  change,
}: {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  change?: number;
}) {
  return (
    <div className={CARD}>
      <p className="text-xs text-text-secondary">{label}</p>
      <p className="mt-1 text-3xl type-numeral text-brand-navy">{value}</p>
      {change !== undefined && (
        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-text-secondary">
          <span
            className={cn(
              "rounded px-1 py-0.5 font-semibold",
              change >= 0 ? "bg-accent-soft text-accent-ink" : "bg-navy-soft text-text-primary",
            )}
          >
            {change >= 0 ? "▲" : "▼"} {Math.abs(change)}%
          </span>
          vs previous period
        </p>
      )}
      {caption && <p className="mt-1 text-[11px] text-text-secondary">{caption}</p>}
    </div>
  );
}

export interface Slice {
  label: string;
  value: number;
}

/** Donut with a centre total and a legend table (share and count). */
export function DonutWithLegend({
  data,
  centerLabel,
  footnote,
}: {
  data: Slice[];
  centerLabel: string;
  footnote?: ReactNode;
}) {
  const slices = topWithOther(data);
  const total = slices.reduce((n, d) => n + d.value, 0);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative size-32 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="label"
                innerRadius="62%"
                outerRadius="100%"
                stroke="#fff"
                strokeWidth={2}
                isAnimationActive={false}
              >
                {slices.map((d, i) => (
                  <Cell key={d.label} fill={sliceColor(i, d.isOther)} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="text-xl type-numeral text-brand-navy">{total.toLocaleString()}</p>
              <p className="text-[10px] text-text-secondary">{centerLabel}</p>
            </div>
          </div>
        </div>
        <ul className="min-w-44 flex-1 space-y-1.5 text-xs">
          {slices.map((d, i) => (
            <li key={d.label} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: sliceColor(i, d.isOther) }}
              />
              <span className="flex-1 truncate text-text-primary">{d.label}</span>
              <span className="w-12 text-right font-semibold tabular-nums text-text-primary">
                {total ? ((d.value / total) * 100).toFixed(1) : "0"}%
              </span>
              <span className="w-10 text-right tabular-nums text-text-secondary">{d.value}</span>
            </li>
          ))}
        </ul>
      </div>
      {footnote && (
        <p className="mt-4 border-t border-border-divider pt-3 text-[11px] text-text-secondary">{footnote}</p>
      )}
    </div>
  );
}

export function EmptyNote({ icon = "info", children }: { icon?: IconName; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-navy-soft px-3 py-2 text-xs text-text-secondary">
      <Icon name={icon} size={14} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-xs type-button text-brand-navy">
      <Icon name="chevronLeft" size={14} />
      {label}
    </Link>
  );
}

/** Ring spinner in the brand navy. Respects reduced motion (shows a static partial ring). */
export function Spinner({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, borderWidth: Math.max(2, Math.round(size / 10)) }}
      className={cn(
        "inline-block rounded-full border-navy-100 border-t-primary motion-safe:animate-spin",
        className,
      )}
    />
  );
}

/**
 * Centred loading state. Fills the content area by default; `compact` is for small spots such as a
 * card or a dialog list, and `screen` for the whole viewport (before the console chrome exists).
 */
export function Loading({
  label = "Loading",
  compact = false,
  screen = false,
}: {
  label?: string;
  compact?: boolean;
  screen?: boolean;
}) {
  return (
    <div
      role="status"
      className={cn(
        "grid w-full place-items-center",
        screen ? "min-h-dvh" : compact ? "min-h-24 py-4" : "min-h-[60vh]",
      )}
    >
      <Spinner size={compact ? 24 : 36} />
      <span className="sr-only">{label}…</span>
    </div>
  );
}

/* ---------------- Pagination ---------------- */

export const PAGE_SIZES = [10, 25, 50] as const;

/**
 * Client-side paging over a list that is already loaded. The page snaps back to 1 whenever
 * `resetKey` changes (filters, search, sort).
 */
export function usePagination<T>(items: T[], resetKey: string, initialSize: number = PAGE_SIZES[0]) {
  const [state, setState] = useState({ page: 1, size: initialSize, key: resetKey });
  // When the filters change, drop the remembered page right away (React re-renders before painting)
  // so it can't resurface if the filters change back.
  if (state.key !== resetKey) setState({ page: 1, size: state.size, key: resetKey });
  const size = state.size;
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(state.key === resetKey ? state.page : 1, pageCount);
  const start = (page - 1) * size;
  return {
    pageItems: items.slice(start, start + size),
    page,
    pageCount,
    size,
    total: items.length,
    from: items.length ? start + 1 : 0,
    to: Math.min(start + size, items.length),
    setPage: (p: number) => setState({ page: Math.min(Math.max(1, p), pageCount), size, key: resetKey }),
    setSize: (s: number) => setState({ page: 1, size: s, key: resetKey }),
  };
}

type PageState = ReturnType<typeof usePagination>;

/** Page numbers with ellipses: 1 … 4 5 [6] 7 8 … 20. */
function pageList(page: number, count: number): (number | "…")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const lo = Math.max(2, page - 1);
  const hi = Math.min(count - 1, page + 1);
  if (lo > 2) out.push("…");
  for (let i = lo; i <= hi; i++) out.push(i);
  if (hi < count - 1) out.push("…");
  out.push(count);
  return out;
}

export function Pagination({
  p,
  label = "items",
  sizes = PAGE_SIZES,
  className,
}: {
  p: Pick<PageState, "page" | "pageCount" | "size" | "total" | "from" | "to" | "setPage" | "setSize">;
  label?: string;
  sizes?: readonly number[];
  className?: string;
}) {
  if (p.total <= Math.min(...sizes)) {
    return p.total ? (
      <p className={cn("text-xs text-text-secondary", className)}>
        Showing all {p.total} {label}
      </p>
    ) : null;
  }
  const btn =
    "grid h-8 min-w-8 place-items-center rounded-lg px-2 text-xs tabular-nums text-text-primary hover:bg-navy-soft disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav
      aria-label="Pagination"
      className={cn("flex flex-wrap items-center justify-between gap-3 text-xs text-text-secondary", className)}
    >
      <p>
        Showing <b className="font-semibold text-text-primary">{p.from}–{p.to}</b> of{" "}
        <b className="font-semibold text-text-primary">{p.total}</b> {label}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1.5">
          Per page
          <select
            value={p.size}
            onChange={(e) => p.setSize(Number(e.target.value))}
            className="h-8 rounded-lg border border-border-default bg-white px-2 text-xs text-text-primary"
          >
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-0.5">
          <button type="button" className={btn} disabled={p.page === 1} onClick={() => p.setPage(p.page - 1)} aria-label="Previous page">
            <Icon name="chevronLeft" size={14} />
          </button>
          {pageList(p.page, p.pageCount).map((n, i) =>
            n === "…" ? (
              <span key={`gap${i}`} aria-hidden className="px-1">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                aria-current={n === p.page ? "page" : undefined}
                aria-label={`Page ${n}`}
                onClick={() => p.setPage(n)}
                className={cn(btn, n === p.page && "bg-primary font-semibold text-white hover:bg-primary")}
              >
                {n}
              </button>
            ),
          )}
          <button type="button" className={btn} disabled={p.page === p.pageCount} onClick={() => p.setPage(p.page + 1)} aria-label="Next page">
            <Icon name="chevronRight" size={14} />
          </button>
        </div>
      </div>
    </nav>
  );
}
