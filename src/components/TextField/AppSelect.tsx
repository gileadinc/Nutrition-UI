"use client";

import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";

type SelectOption = { value: string; label: ReactNode; disabled?: boolean };
type OptionProps = { value?: string | number; children?: ReactNode; disabled?: boolean; label?: string };

function optionText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(optionText).join("");
  return isValidElement<{ children?: ReactNode }>(node) ? optionText(node.props.children) : "";
}

function selectOptions(children: ReactNode): SelectOption[] {
  return Children.toArray(children).flatMap((node) => {
    if (!isValidElement<OptionProps>(node)) return [];
    if (node.type === Fragment || node.type === "optgroup") return selectOptions(node.props.children);
    if (node.type !== "option") return [];
    const label = node.props.label ?? node.props.children;
    return [{ value: String(node.props.value ?? optionText(label)), label, disabled: node.props.disabled }];
  });
}

type SelectChange = { target: { value: string }; currentTarget: { value: string } };

export type AppSelectProps = Omit<
  ComponentPropsWithRef<"button">,
  "onChange" | "defaultValue" | "value" | "children" | "type"
> & {
  invalid?: boolean;
  className?: string;
  children?: ReactNode;
  required?: boolean;
  readOnly?: boolean;
  autoComplete?: string;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: SelectChange) => void;
  onValueChange?: (value: string) => void;
};

/**
 * Accessible custom listbox standing in for a native `<select>`, matching
 * forkthis-web's `AppSelect`. The actual choice is mirrored into a hidden
 * text input so it still participates in FormData/`required` validation,
 * while the visible trigger/list gets the app's own field styling.
 */
export function AppSelect({
  invalid,
  className,
  children,
  value,
  defaultValue,
  onChange,
  onValueChange,
  id,
  name,
  form,
  disabled,
  required,
  readOnly,
  autoComplete,
  ref: externalRef,
  ...rest
}: AppSelectProps) {
  const options = selectOptions(children);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  useImperativeHandle(externalRef, () => trigger.current!, []);
  const generated = useId();
  const triggerId = id ?? generated;
  const listId = triggerId + "-options";

  const explicitLabel = rest["aria-label"];
  const explicitLabelledBy = rest["aria-labelledby"];
  const [nativeLabelIds, setNativeLabelIds] = useState<string>();
  useLayoutEffect(() => {
    if (explicitLabel || explicitLabelledBy) return;
    const labels = Array.from(trigger.current?.labels ?? []);
    const ids = labels
      .map((label, index) => {
        if (!label.id) label.id = `${triggerId}-label-${index}`;
        return label.id;
      })
      .join(" ");
    setNativeLabelIds(ids || undefined);
  }, [triggerId, explicitLabel, explicitLabelledBy]);

  const first = options.findIndex((option) => !option.disabled);
  const initialValue = defaultValue !== undefined ? String(defaultValue) : (options[first]?.value ?? "");
  const [uncontrolled, setUncontrolled] = useState(initialValue);
  const selected = value !== undefined ? String(value) : uncontrolled;
  const selectionIndex = options.findIndex((option) => option.value === selected);
  const [openRequested, setOpen] = useState(false);
  const open = openRequested && !disabled && !readOnly;
  if (openRequested && (disabled || readOnly)) setOpen(false);
  const [active, setActive] = useState(-1);
  const [nativeInvalid, setNativeInvalid] = useState(false);
  const [portalStyle, setPortalStyle] = useState<CSSProperties>({});
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(null);
  const typeahead = useRef({ value: "", at: 0 });
  const bad = invalid || rest["aria-invalid"] || nativeInvalid || undefined;

  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled || disabled || readOnly) return;
    if (value === undefined) setUncontrolled(option.value);
    setNativeInvalid(false);
    if (option.value !== selected) {
      onValueChange?.(option.value);
      const target = { value: option.value };
      onChange?.({ target, currentTarget: target });
    }
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  const optionCount = options.length;
  const position = useCallback(() => {
    const node = trigger.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const pad = 12;
    const gap = 8;
    const width = Math.min(Math.max(rect.width, 160), viewportWidth - pad * 2);
    const below = viewportHeight - rect.bottom - gap - pad;
    const above = rect.top - gap - pad;
    const target = Math.min(352, optionCount * 50 + 16);
    const flip = below < target && above > below;
    setPortalStyle({
      position: "fixed",
      left: Math.max(pad, Math.min(rect.left, viewportWidth - pad - width)),
      width,
      maxHeight: Math.max(40, Math.min(352, flip ? above : below)),
      ...(flip ? { bottom: viewportHeight - rect.top + gap } : { top: rect.bottom + gap }),
    });
  }, [optionCount]);

  const start = () => {
    if (disabled || readOnly) return;
    setPortalContainer(trigger.current?.closest<HTMLElement>('[role="dialog"],dialog[open]') ?? document.body);
    setActive(selectionIndex >= 0 && !options[selectionIndex]?.disabled ? selectionIndex : first);
    typeahead.current = { value: "", at: 0 };
    position();
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open) return;
    position();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !trigger.current?.contains(event.target) && !list.current?.contains(event.target))
        setOpen(false);
    };
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    document.addEventListener("pointerdown", outside, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      document.removeEventListener("pointerdown", outside, true);
    };
  }, [open, position]);

  useLayoutEffect(() => {
    if (!open || active < 0) return;
    const scroll = list.current;
    const option = document.getElementById(listId + "-" + active);
    if (!scroll || !option) return;
    const lo = option.offsetTop;
    const hi = lo + option.offsetHeight;
    if (lo < scroll.scrollTop) scroll.scrollTop = lo;
    if (hi > scroll.scrollTop + scroll.clientHeight) scroll.scrollTop = hi - scroll.clientHeight;
  }, [open, active, listId]);

  useEffect(() => {
    const owner = hidden.current?.form;
    if (!owner) return;
    const reset = () => {
      if (value === undefined) setUncontrolled(initialValue);
      setNativeInvalid(false);
      setOpen(false);
    };
    owner.addEventListener("reset", reset);
    return () => owner.removeEventListener("reset", reset);
  }, [value, initialValue, form]);

  const move = (direction: number) => {
    if (!options.length) return;
    let i = active;
    for (let n = 0; n < options.length; n++) {
      i = (i + direction + options.length) % options.length;
      if (!options[i].disabled) {
        setActive(i);
        break;
      }
    }
  };

  const keydown = (event: KeyboardEvent<HTMLButtonElement>) => {
    rest.onKeyDown?.(event);
    if (event.defaultPrevented || disabled || readOnly) return;
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      if (!open) {
        start();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") move(event.key === "ArrowDown" ? 1 : -1);
      else if (event.key === "Home") setActive(first);
      else if (event.key === "End") setActive(options.reduce((last, option, index) => (option.disabled ? last : index), -1));
      else choose(active);
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      const now = Date.now();
      const next = (now - typeahead.current.at > 700 ? "" : typeahead.current.value) + event.key.toLowerCase();
      const repeated = next.length > 1 && next.split("").every((ch) => ch === next[0]);
      const prefix = repeated ? next[0] : next;
      const matching = options
        .map((option, i) => (!option.disabled && optionText(option.label).toLowerCase().startsWith(prefix) ? i : -1))
        .filter((i) => i >= 0);
      if (!open) start();
      typeahead.current = { value: next, at: now };
      const search = repeated ? (matching.find((i) => i > active) ?? matching[0]) : matching[0];
      if (search !== undefined) setActive(search);
    }
  };

  return (
    <>
      <button
        {...rest}
        type="button"
        ref={trigger}
        id={triggerId}
        data-field-name={name}
        role="combobox"
        aria-labelledby={explicitLabelledBy ?? (explicitLabel ? undefined : nativeLabelIds)}
        aria-controls={open ? listId : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-activedescendant={open && active >= 0 ? listId + "-" + active : undefined}
        aria-required={required || undefined}
        aria-readonly={readOnly || undefined}
        aria-invalid={bad}
        disabled={disabled}
        onClick={(event) => {
          rest.onClick?.(event);
          if (!event.defaultPrevented) {
            if (open) setOpen(false);
            else start();
          }
        }}
        onBlur={(event) => {
          rest.onBlur?.(event);
          if (event.relatedTarget && !list.current?.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={keydown}
        className={cn(
          "flex h-14 min-w-0 items-center justify-between gap-3 rounded-2xl border bg-white px-4 text-left text-sm font-medium text-text-primary outline-none transition motion-safe:duration-150",
          bad
            ? "border-error-red focus-visible:ring-[3px] focus-visible:ring-error-red/15"
            : "border-border-default hover:border-text-neutral-400 focus-visible:border-focus focus-visible:ring-[3px] focus-visible:ring-focus/15",
          disabled && "cursor-not-allowed bg-primary-soft text-text-neutral-500",
          className,
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", (!selected || selectionIndex < 0) && "text-text-neutral-500")}>
          {options[selectionIndex]?.label ?? "Select an option"}
        </span>
        <Icon name="arrowDownSmall" size={16} color="currentColor" className="shrink-0 text-text-secondary" />
      </button>
      {(name || form || required) && (
        <input
          ref={hidden}
          type="text"
          name={name}
          form={form}
          value={selected}
          onChange={() => {}}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete ?? "off"}
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
          data-select-form
          onInvalid={(event) => {
            event.preventDefault();
            setNativeInvalid(true);
            trigger.current?.focus();
          }}
        />
      )}
      {open &&
        portalContainer &&
        createPortal(
          <div className="fixed z-50" style={portalStyle}>
            <div
              className="rounded-2xl border border-border-default bg-white p-1.5 shadow-[0_8px_24px_rgba(20,27,52,0.13)]"
              style={{ width: "100%", maxHeight: portalStyle.maxHeight }}
            >
              <div
                ref={list}
                id={listId}
                role="listbox"
                aria-labelledby={explicitLabelledBy ?? (explicitLabel ? undefined : nativeLabelIds)}
                aria-label={explicitLabel ?? (explicitLabelledBy || nativeLabelIds ? undefined : "Options")}
                className="flex flex-col gap-[3px] overflow-y-auto"
                style={{ maxHeight: Math.max(32, Number(portalStyle.maxHeight) - 14) }}
              >
                {options.map((option, i) => (
                  <div
                    key={option.value + "-" + i}
                    id={listId + "-" + i}
                    role="option"
                    aria-selected={option.value === selected}
                    aria-disabled={option.disabled || undefined}
                    data-selected={option.value === selected ? "" : undefined}
                    data-highlighted={i === active ? "" : undefined}
                    data-value={option.value}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => {
                      if (!option.disabled) setActive(i);
                    }}
                    onClick={() => choose(i)}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm",
                      option.disabled && "cursor-not-allowed opacity-50",
                      i === active && !option.disabled && "bg-primary-soft",
                      option.value === selected && "font-semibold text-accent-ink",
                    )}
                  >
                    <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{option.label}</span>
                    <span className="flex size-[18px] shrink-0 items-center justify-center text-accent-ink" aria-hidden>
                      {option.value === selected && <Icon name="tick" size={16} color="currentColor" />}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>,
          portalContainer,
        )}
    </>
  );
}
