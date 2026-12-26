"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/Icon";
import { Link } from "@/lib/nav";
import { MeloMark } from "./Bubbles";

export const ICON_BTN =
  "flex size-11 shrink-0 items-center justify-center rounded-full border border-border-default bg-white transition-colors hover:border-text-neutral-400 hover:bg-icon-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Round outlined icon button (or link when `to` is given). */
export function MeloIconButton({
  label,
  icon,
  onClick,
  to,
  className,
}: {
  label: string;
  icon: IconName;
  onClick?: () => void;
  to?: string;
  className?: string;
}) {
  const glyph = <Icon name={icon} size={18} color="var(--color-primary)" />;
  return to ? (
    <Link to={to} onClick={onClick} aria-label={label} className={cn(ICON_BTN, className)}>
      {glyph}
    </Link>
  ) : (
    <button type="button" onClick={onClick} aria-label={label} className={cn(ICON_BTN, className)}>
      {glyph}
    </button>
  );
}

export function MeloHeader({
  title,
  subtitle,
  onBack,
  actions,
  titleAs: Title = "h1",
  markSize = 36,
  className,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  actions?: ReactNode;
  titleAs?: "h1" | "h2";
  markSize?: number;
  className?: string;
}) {
  return (
    <header className={cn("flex items-center gap-2.5", className)}>
      {onBack && (
        <button type="button" aria-label="Back" onClick={onBack} className={ICON_BTN}>
          <Icon name="arrowBack" size={20} color="var(--color-text-primary)" />
        </button>
      )}
      <MeloMark size={markSize} />
      <div className="min-w-0 flex-1">
        <Title className="truncate text-[21px] type-section-title leading-6 text-text-primary">
          {title}
        </Title>
        {subtitle && (
          <p className="truncate text-xs type-meta leading-4 text-text-secondary">{subtitle}</p>
        )}
      </div>
      {actions && <div className="relative flex shrink-0 items-center gap-1.5">{actions}</div>}
    </header>
  );
}
