"use client";

import type { ReactNode } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { Icon, type IconName } from "@/components/Icon";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";

/** Shared look for the admin console (cards, pills, badges, charts). */

export const CARD =
  "rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05),0_4px_16px_rgba(16,24,40,0.05)]";
export const PILL =
  "inline-flex h-7 items-center gap-1.5 rounded-full border border-border-default bg-white px-3 text-xs text-text-primary disabled:opacity-50";
export const BTN_DARK =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 text-[13px] type-button text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_LIGHT =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border-default bg-white px-3.5 text-[13px] type-button text-brand-navy hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-50";
export const BTN_DANGER =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-error-red px-3.5 text-[13px] type-button text-white disabled:opacity-50";
export const FIELD =
  "w-full rounded-lg border border-border-default bg-white px-3 py-2 text-sm text-text-primary outline-none placeholder:text-text-neutral-400 focus:border-focus focus:ring-[3px] focus:ring-focus/15";

/** Categorical chart palette (warm brand colours, distinguishable in order). */
export const CHART_COLORS = ["#c2410c", "#2f5fa7", "#6b7f3a", "#8b5cf6", "#f08a4b", "#7c2d12", "#0e9f9a", "#a16207"];

export function SampleTag({ label = "Sample data" }: { label?: string }) {
  return (
    <span className="shrink-0 whitespace-nowrap rounded-full bg-navy-soft px-2 py-0.5 text-[10px] text-text-secondary">
      {label}
    </span>
  );
}

export function PageHeader({
  title,
  sample,
  subtitle,
  actions,
  children,
}: {
  title: string;
  sample?: boolean;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl type-display text-brand-navy">{title}</h1>
          {sample && <SampleTag />}
        </div>
        {subtitle && <p className="mt-1 max-w-xl text-xs text-text-secondary">{subtitle}</p>}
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
          ? "border-teal-action bg-teal-action font-semibold text-white"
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
  options: { value: T; label: string }[];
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
            "rounded-md px-2.5 py-1",
            value === o.value ? "bg-white font-semibold text-text-primary shadow-sm" : "text-text-secondary",
          )}
        >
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
  const total = data.reduce((n, d) => n + d.value, 0);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative size-32 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="label"
                innerRadius="62%"
                outerRadius="100%"
                stroke="#fff"
                strokeWidth={2}
                isAnimationActive={false}
              >
                {data.map((d, i) => (
                  <Cell key={d.label} fill={CHART_COLORS[i % CHART_COLORS.length]} />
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
          {data.map((d, i) => (
            <li key={d.label} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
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

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <p role="status" className="text-sm text-text-secondary">
      {label}
    </p>
  );
}
