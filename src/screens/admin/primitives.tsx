"use client";

/**
 * Real, stateful shared controls for the admin console — ported from
 * forkthis-admin-developer-handoff's src/components/ui/{Button,Field,Badge,Feedback}.tsx,
 * adapted to this app's tokens, Icon set and cn() helper. These replace the plain
 * Tailwind className constants (BTN_DARK/BTN_LIGHT/BTN_DANGER/FIELD in ./ui) with
 * components that carry real state: a loading button blocks re-submission and
 * exposes aria-busy, a Field wires its label/hint/error together, etc.
 */

import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Icon, type IconName } from "@/components/Icon";
import { cn } from "@/lib/utils";

/* ---------------- Button ---------------- */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white hover:bg-primary-hover",
  secondary: "border border-border-default bg-white text-brand-navy hover:bg-navy-soft",
  ghost: "text-text-secondary hover:bg-navy-soft hover:text-text-primary",
  danger: "bg-error-red text-white hover:brightness-95",
};
const BUTTON_SIZE: Record<ButtonSize, string> = {
  sm: "min-h-8 gap-1.5 px-2.5 text-[12px]",
  md: "min-h-9 gap-2 px-3.5 text-[13px]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  loading?: boolean;
  /** Replaces children while loading; omit to keep the children visible. */
  loadingLabel?: string;
}

/** Primary/secondary/ghost/danger button. Loading blocks activation and exposes aria-busy. */
export function Button({
  variant = "primary",
  size = "md",
  icon,
  className,
  children,
  type = "button",
  loading = false,
  loadingLabel,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      data-variant={variant}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold type-button outline-none transition-colors active:scale-[0.97] motion-reduce:transform-none",
        "focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-50",
        BUTTON_VARIANT[variant],
        BUTTON_SIZE[size],
        className,
      )}
    >
      {loading ? (
        <span
          aria-hidden
          className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current"
        />
      ) : (
        icon && <Icon name={icon} size={size === "sm" ? 14 : 16} />
      )}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  ...props
}: Omit<ButtonProps, "aria-label"> & { label: string }) {
  return (
    <Button
      {...props}
      aria-label={label}
      title={props.title ?? label}
      className={cn("aspect-square !px-0", className)}
    />
  );
}

/* ---------------- Field / Input / Textarea / Select / Switch ---------------- */

export const inputClass = cn(
  "w-full rounded-lg border border-border-default bg-white px-3.5 text-[14px] leading-6 text-text-primary outline-none transition-[border-color,box-shadow]",
  "placeholder:text-text-neutral-400 focus:border-focus focus:ring-[3px] focus:ring-focus/15",
  "aria-[invalid=true]:border-error-red disabled:bg-navy-soft disabled:text-text-neutral-500",
);

interface FieldChildProps {
  id?: string;
  required?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
}

/** Wires a label, hint/error text and the child control's id/aria-describedby/aria-invalid together. */
export function Field({
  label,
  hint,
  error,
  htmlFor,
  required,
  children,
}: {
  label: ReactNode;
  hint?: string;
  error?: string;
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
}) {
  const generatedId = useId();
  const element = isValidElement<FieldChildProps>(children) ? children : undefined;
  const resolvedFor = htmlFor ?? element?.props.id ?? (element ? generatedId : undefined);
  const messageId = resolvedFor ? `${resolvedFor}-msg` : undefined;
  const message = error || hint;
  const overrides: FieldChildProps = {};
  if (element && element.props.id !== resolvedFor && resolvedFor) overrides.id = resolvedFor;
  if (message) overrides["aria-describedby"] = [element?.props["aria-describedby"], messageId].filter(Boolean).join(" ");
  if (error) overrides["aria-invalid"] = true;
  if (required !== undefined) overrides.required = required;
  return (
    <div data-state={error ? "invalid" : undefined}>
      <label htmlFor={resolvedFor} className="mb-1.5 block text-[13px] font-semibold text-text-primary">
        {label}
      </label>
      {element ? cloneElement(element as ReactElement<FieldChildProps>, overrides) : children}
      {message && (
        <p id={messageId} className={cn("mt-1.5 text-[12px] leading-snug", error ? "font-semibold text-error-ink" : "text-text-secondary")}>
          {message}
        </p>
      )}
    </div>
  );
}

interface ControlOptions {
  invalid?: boolean;
  unstyled?: boolean;
}

export function Input({ invalid, unstyled, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & ControlOptions) {
  return (
    <input
      {...rest}
      aria-invalid={invalid || rest["aria-invalid"] || undefined}
      className={unstyled ? className : cn(inputClass, "min-h-10", className)}
    />
  );
}

export function Textarea({ invalid, unstyled, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & ControlOptions) {
  return (
    <textarea
      {...rest}
      aria-invalid={invalid || rest["aria-invalid"] || undefined}
      className={unstyled ? className : cn(inputClass, "min-h-24 py-2.5", className)}
    />
  );
}

export function Select({ invalid, unstyled, className, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & ControlOptions) {
  return (
    <select
      {...rest}
      aria-invalid={invalid || rest["aria-invalid"] || undefined}
      className={unstyled ? className : cn(inputClass, "min-h-10 pr-9", className)}
    />
  );
}

export function Checkbox({
  indeterminate = false,
  ref: externalRef,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { indeterminate?: boolean; ref?: Ref<HTMLInputElement> }) {
  const ref = useRef<HTMLInputElement>(null);
  useImperativeHandle(externalRef, () => ref.current!, []);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      {...props}
      ref={ref}
      type="checkbox"
      aria-checked={indeterminate ? "mixed" : props["aria-checked"]}
      className={cn("size-4 accent-[var(--admin-control-on)]", className)}
    />
  );
}

/** Native checkbox styled as a track/thumb switch; role=switch for assistive tech. */
export function Switch({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={cn("inline-flex items-center gap-2 text-[13px] text-text-primary", disabled && "opacity-50")}>
      <span className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-navy-200 transition-colors has-[:checked]:bg-[var(--admin-control-on)]">
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed"
        />
        <span className="pointer-events-none ml-0.5 size-4 translate-x-0 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
      </span>
      {label}
    </label>
  );
}

/* ---------------- Badge ---------------- */

const BADGE_VARIANT = {
  neutral: "h-6 rounded-full bg-navy-soft px-2 text-[12px] font-semibold text-text-secondary",
  count: "h-5 min-w-5 justify-center rounded-full bg-navy-soft px-1.5 text-[11px] font-bold tabular-nums text-text-primary",
  source: "h-6 rounded-md border border-border-default bg-white px-1.5 text-[11px] font-bold uppercase tracking-wide text-text-secondary",
} as const;

export function Badge({ variant = "neutral", children }: { variant?: keyof typeof BADGE_VARIANT; children: ReactNode }) {
  return <span className={cn("inline-flex items-center", BADGE_VARIANT[variant])}>{children}</span>;
}

/* ---------------- Notice / EmptyState / Skeleton / LoadingState / Progress / LiveMessage ---------------- */

export type NoticeTone = "info" | "success" | "warning" | "error";
const NOTICE_ICON: Record<NoticeTone, IconName> = { info: "info", success: "tick", warning: "alert", error: "alert" };
const NOTICE_TONE: Record<NoticeTone, string> = {
  info: "bg-navy-soft text-text-primary",
  success: "bg-brand-teal-soft text-positive-ink",
  warning: "bg-accent-soft text-accent-ink",
  error: "bg-error-red/10 text-error-ink",
};

/** Banner feedback. Error uses role=alert; info/success/warning use a polite status. */
export function Notice({
  tone = "info",
  title,
  children,
  actions,
  className,
  ...props
}: Omit<HTMLAttributes<HTMLDivElement>, "title"> & { tone?: NoticeTone; title?: ReactNode; actions?: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      {...props}
      className={cn("flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-xs", NOTICE_TONE[tone], className)}
    >
      <Icon name={NOTICE_ICON[tone]} size={16} className="mt-px shrink-0" />
      <div className="flex-1">
        {title && <strong className="block text-[13px] font-semibold">{title}</strong>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export type EmptyStateKind = "empty" | "filtered" | "success" | "permission" | "error";

/**
 * A full named state for a whole panel or page: distinguishes no-items-yet from
 * no-matches-for-filters, a success/caught-up state, a permission wall and an error,
 * so each gets its own icon, wording and recovery action instead of one blank card.
 */
export function EmptyState({
  title,
  description,
  icon = "search",
  actions,
  kind = "empty",
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: IconName;
  actions?: ReactNode;
  kind?: EmptyStateKind;
  className?: string;
}) {
  return (
    <section data-kind={kind} className={cn("flex flex-col items-center gap-2 px-6 py-10 text-center", className)}>
      <span className="grid size-11 place-items-center rounded-full bg-navy-soft text-brand-navy">
        <Icon name={icon} size={20} />
      </span>
      <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
      {description && <div className="max-w-sm text-xs text-text-secondary">{description}</div>}
      {actions && <div className="mt-2 flex items-center gap-2">{actions}</div>}
    </section>
  );
}

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} aria-hidden="true" className={cn("animate-pulse rounded-lg bg-navy-soft", className)} />;
}

/** Named busy state with skeleton placeholder geometry, for lazy routes/imports/generation. */
export function LoadingState({
  label = "Loading this section…",
  children,
  compact = false,
}: {
  label?: string;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div aria-busy="true" className={cn("flex flex-col gap-2", compact ? "py-2" : "py-4")}>
      <p role="status" className="sr-only">
        {label}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-2">
        {children ?? (
          <>
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </>
        )}
      </div>
    </div>
  );
}

/** Determinate when a real value is supplied, otherwise indeterminate. Value is clamped to [0, max]. */
export function Progress({ label, value, max = 100 }: { label: string; value?: number; max?: number }) {
  const limit = Number.isFinite(max) && max > 0 ? max : 100;
  const validValue = value !== undefined && Number.isFinite(value) ? Math.min(limit, Math.max(0, value)) : undefined;
  return (
    <label className="flex flex-col gap-1 text-xs text-text-secondary">
      <span className="flex items-center justify-between">
        {label}
        {validValue !== undefined && <span className="tabular-nums">{Math.round((validValue / limit) * 100)}%</span>}
      </span>
      <progress aria-label={label} max={limit} value={validValue} className="h-1.5 w-full accent-primary" />
    </label>
  );
}

/** Compact inline status/error announcement, for a counter, toolbar or dense workbench where a banner would disrupt layout. */
export function LiveMessage({
  as: Tag = "p",
  role = "status",
  className,
  ...props
}: HTMLAttributes<HTMLElement> & { as?: "div" | "p" | "span" }) {
  const Component = Tag as "p";
  return <Component {...props} role={role} className={cn("text-xs text-text-secondary", className)} />;
}
