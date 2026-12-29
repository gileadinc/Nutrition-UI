"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";

export interface AppTextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "password" | "tel" | "number";
  placeholder?: string;
  error?: string | null;
  hint?: string;
  autoComplete?: string;
  autoCapitalize?: "off" | "none" | "on" | "sentences" | "words" | "characters";
  className?: string;
  /** `next` is what takes focus when this field loses it. */
  onFocusChange?: (focused: boolean, next: EventTarget | null) => void;
  /** A label above a ruled line, for long forms such as the recipe editor. */
  underline?: boolean;
  /** The label stays above a plain box. */
  labelAbove?: boolean;
}

/** Floating-label text field with error/hint text and a password reveal toggle. */
export function AppTextField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  error,
  hint,
  autoComplete,
  autoCapitalize,
  className,
  onFocusChange,
  underline,
  labelAbove,
}: AppTextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);
  const isPassword = type === "password";
  const inputType = isPassword && revealed ? "text" : type;
  const inputMode = type === "number" ? "decimal" : undefined;
  const raised = focused || value.length > 0;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  if (underline)
    return (
      <div className={cn("flex flex-col", className)}>
        <label
          htmlFor={id}
          className={cn("text-xs type-meta", error ? "text-error-red" : "text-text-secondary")}
        >
          {label}
        </label>
        <input
          id={id}
          type={type}
          inputMode={inputMode}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize={autoCapitalize}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "h-10 w-full border-b bg-transparent text-[15px] text-text-primary outline-none placeholder:text-text-neutral-400 focus:border-b-2",
            error ? "border-error-red" : "border-border-default focus:border-focus",
          )}
        />
        {error ? (
          <p id={errorId} role="alert" className="mt-1 text-xs type-meta text-error-red">
            {error}
          </p>
        ) : (
          hint && (
            <p id={hintId} className="mt-1 text-xs type-meta text-text-secondary">
              {hint}
            </p>
          )
        )}
      </div>
    );

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {labelAbove && (
        <label
          htmlFor={id}
          className={cn("text-sm type-item-title leading-5", error ? "text-error-red" : "text-text-primary")}
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          "relative rounded-2xl border bg-white",
          labelAbove ? "h-[52px]" : "h-14",
          "motion-safe:transition motion-safe:duration-150",
          error
            ? "border-error-red focus-within:ring-[3px] focus-within:ring-error-red/15"
            : "border-border-default hover:border-text-neutral-400 focus-within:border-focus focus-within:ring-[3px] focus-within:ring-focus/15 focus-within:hover:border-focus",
        )}
      >
        <input
          id={id}
          type={inputType === "number" ? "text" : inputType}
          inputMode={inputMode}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize={autoCapitalize}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onFocus={() => {
            setFocused(true);
            onFocusChange?.(true, null);
          }}
          onBlur={(e) => {
            setFocused(false);
            onFocusChange?.(false, e.relatedTarget);
          }}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "peer absolute inset-0 size-full rounded-2xl bg-transparent px-4 text-sm leading-5 text-text-primary",
            "outline-none placeholder:type-meta",
            labelAbove
              ? "placeholder:text-text-neutral-400"
              : "pb-1.5 pt-[22px] placeholder:text-transparent focus:placeholder:text-text-neutral-400",
            isPassword && "pr-12",
          )}
        />
        {!labelAbove && (
        <label
          htmlFor={id}
          data-raised={raised || undefined}
          className={cn(
            "pointer-events-none absolute left-4 top-[18px] origin-top-left truncate text-sm type-item-title leading-5",
            "motion-safe:transition-[translate,scale,color] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.34,1.4,0.64,1)]",
            "peer-autofill:-translate-y-[10px] peer-autofill:scale-[0.8]",
            raised && "-translate-y-[10px] scale-[0.8]",
            isPassword ? "max-w-[calc(100%-4.5rem)]" : "max-w-[calc(100%-2rem)]",
            error ? "text-error-red" : focused ? "text-primary" : "text-text-secondary",
          )}
        >
          {label}
        </label>
        )}
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? "Hide password" : "Show password"}
            className="absolute right-1.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon
              name={revealed ? "eyeOff" : "eye"}
              size={20}
              color="var(--color-text-secondary)"
            />
          </button>
        )}
      </div>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-center gap-1.5 px-1 text-xs type-meta text-error-red"
        >
          <Icon name="alert" size={14} color="currentColor" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className="px-1 type-meta text-xs text-text-secondary">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
