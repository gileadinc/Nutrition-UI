"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/Icon";
import { PrimaryButton } from "@/components/Button";
import { useIsDesktop } from "@/lib/hooks";
import { useLocation, useNavigate } from "@/lib/nav";
import { GuestGateContext } from "@/lib/store/gate";
import { Logo } from "./Logo";

const TRUST_SIGNALS: { icon: IconName; label: string }[] = [
  { icon: "shield", label: "Secure" },
  { icon: "lock", label: "No credit card" },
  { icon: "tick", label: "2 min setup" },
];

const BENEFITS: { icon: IconName; title: string; body: string }[] = [
  { icon: "forkSpoon", title: "Track every meal", body: "Log your calories and macros throughout the day." },
  { icon: "bookmark", title: "Save what you love", body: "Keep favorite recipes and hacks in one place." },
  { icon: "target", title: "Picks made for you", body: "Recommendations that fit your goals." },
];

/** `--i` feeds the stagger in gate.css. */
const row = (i: number): CSSProperties => ({ "--i": i }) as CSSProperties;

/**
 * "This needs an account" dialog (forkthis-web `GuestFeatureGate`; a bottom sheet on a phone).
 * Rendered by <GuestGateProvider> and by the `/guest` screen (pass `feature` from `?feature=`).
 */
export function GuestFeatureGate({
  feature,
  next,
  onDismiss,
}: {
  feature?: string;
  /** Where to return after sign-up. */
  next?: string;
  onDismiss?: () => void;
}) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  const title = !feature
    ? "This feature needs an account."
    : feature === "Tracking"
      ? "Tracking needs an account"
      : `${feature} needs an account.`;
  return (
    <div
      className={cn(
        "gate-scrim fixed inset-0 z-[60] flex overflow-hidden overscroll-contain bg-black/55",
        desktop ? "items-center justify-center p-6" : "items-end",
      )}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account required"
        className={cn(
          "w-full overflow-y-auto overflow-x-hidden bg-white",
          desktop
            ? "gate-dialog max-h-[calc(100dvh-3rem)] max-w-md rounded-3xl"
            : "gate-sheet max-h-[94dvh] rounded-t-[28px]",
        )}
        style={{ boxShadow: "var(--shadow-raised)" }}
      >
        <div className="px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-7 text-center">
          <Logo size="lg" decorative stacked className="[&_img]:h-[81px]" />
          <h1
            className="gate-rise mt-2 text-2xl type-display leading-[30px] tracking-[-1px] text-text-primary"
            style={row(0)}
          >
            {title}
          </h1>
          <p
            className="gate-rise mt-2 text-sm leading-[calc(20/15)] type-body text-text-secondary"
            style={row(1)}
          >
            Free, and it takes about a minute.
          </p>
          <ul className="mt-[22px] flex flex-col gap-3 text-left">
            {BENEFITS.map((b, i) => (
              <li key={b.title} className="gate-rise flex items-center gap-3" style={row(i + 2)}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-warm-gray">
                  <Icon name={b.icon} size={20} color="var(--color-primary)" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm type-item-title text-text-primary">{b.title}</span>
                  <span className="block text-[0.8125rem] type-meta leading-[17px] text-text-secondary">
                    {b.body}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div className="gate-rise mt-3" style={row(5)}>
            <button
              type="button"
              onClick={() => (onDismiss ? onDismiss() : navigate("/home", { replace: true }))}
              className="mx-auto flex min-h-12 items-center px-3 text-[0.9375rem] type-button tracking-[-0.2px] text-text-primary"
            >
              Continue browsing
            </button>
            <PrimaryButton
              label="Create free account"
              onPress={() => navigate(`/signup${query}`)}
              className="mt-2 h-[54px]"
            />
          </div>
          <p
            className="gate-rise mt-1 flex flex-wrap items-center justify-center text-[0.8125rem] type-body text-text-secondary"
            style={row(6)}
          >
            Already have an account?
            <button
              type="button"
              onClick={() => navigate(`/signin${query}`)}
              className="flex min-h-12 items-center px-3 text-sm type-button text-text-primary"
            >
              Log in
            </button>
          </p>
          <ul
            className="gate-rise mt-[18px] flex flex-wrap justify-center gap-x-5 gap-y-2.5"
            style={row(7)}
          >
            {TRUST_SIGNALS.map((t) => (
              <li key={t.label} className="flex items-center gap-1">
                <Icon name={t.icon} size={18} color="var(--color-accent-ink)" />
                <span className="text-xs type-item-title text-text-secondary">{t.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Provides `useRequireAccount()` with an in-place modal (Escape closes it). Mounted by the (app) layout. */
export function GuestGateProvider({ children }: { children: ReactNode }) {
  const [feature, setFeature] = useState<string | null>(null);
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (feature === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setFeature(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [feature]);
  const value = useMemo(() => ({ request: setFeature }), []);
  return (
    <GuestGateContext.Provider value={value}>
      <div className="contents" inert={feature !== null}>
        {children}
      </div>
      {feature !== null && (
        <GuestFeatureGate
          feature={feature}
          next={`${pathname}${search}`}
          onDismiss={() => setFeature(null)}
        />
      )}
    </GuestGateContext.Provider>
  );
}
