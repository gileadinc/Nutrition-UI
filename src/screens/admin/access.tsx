"use client";

import { useId, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { cn } from "@/lib/utils";

/** The two-column page the console's signed-out screens share. */
export function AccessFrame({ title, body, aside, children }: { title: string; body: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <main id="main-content" className="flex min-h-dvh items-center bg-background-base px-4 py-10 md:px-8">
      <div className="mx-auto grid w-full max-w-4xl items-center gap-10 md:grid-cols-[1fr_minmax(0,400px)] md:gap-16">
        <section>
          <div className="flex items-center gap-2">
            <span className="text-[17px] font-bold tracking-[-0.4px] text-text-primary">ForkThis</span>
            <span className="rounded-full bg-navy-soft px-2 py-0.5 text-[11px] type-button text-text-secondary">Admin</span>
          </div>
          <h1 className="mt-6 text-3xl type-display text-brand-navy md:text-[34px]" style={{ letterSpacing: "-1px", lineHeight: 1.15 }}>
            {title}
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-text-secondary">{body}</p>
          {aside}
        </section>
        {children}
      </div>
    </main>
  );
}

export function AccessCard({ icon, title, intro, onSubmit, children }: { icon: IconName; title: string; intro: string; onSubmit: () => void; children: ReactNode }) {
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="rounded-2xl bg-white p-6 shadow-[0_1px_3px_rgba(16,24,40,0.06),0_8px_24px_rgba(16,24,40,0.06)]"
    >
      <span className="grid size-10 place-items-center rounded-xl bg-icon-well text-icon-well-ink">
        <Icon name={icon} size={18} />
      </span>
      <h2 className="mt-4 text-lg type-display text-brand-navy">{title}</h2>
      <p className="mt-1 text-xs text-text-secondary">{intro}</p>
      {children}
    </form>
  );
}

export function SubmitButton({ busy, children, busyLabel }: { busy: boolean; children: ReactNode; busyLabel: string }) {
  return (
    <button type="submit" disabled={busy} className="mt-5 min-h-11 w-full rounded-full bg-primary text-sm type-button text-white transition-colors enabled:hover:bg-primary-hover disabled:opacity-60">
      {busy ? busyLabel : children}
    </button>
  );
}

interface FieldProps {
  label: string;
  icon: IconName;
  type: "email" | "password" | "text";
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
  error?: string;
  aside?: ReactNode;
}

export function Field({ label, icon, type, value, onChange, autoComplete, placeholder, error, aside }: FieldProps) {
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-xs type-button text-text-primary">
          {label}
        </label>
        {aside}
      </div>
      <div
        className={cn(
          "flex h-11 items-center gap-2 rounded-xl border bg-background-base px-3 text-text-secondary",
          "focus-within:ring-[3px]",
          error
            ? "border-error-red focus-within:ring-error-red/15"
            : "border-border-default focus-within:border-focus focus-within:ring-focus/15",
        )}
      >
        <Icon name={icon} size={16} />
        <input
          id={id}
          type={isPassword && revealed ? "text" : type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-secondary"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            aria-label={revealed ? "Hide password" : "Show password"}
            className="text-text-secondary hover:text-text-primary"
          >
            <Icon name={revealed ? "eyeOff" : "eye"} size={16} />
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-error-red">
          {error}
        </p>
      )}
    </div>
  );
}
