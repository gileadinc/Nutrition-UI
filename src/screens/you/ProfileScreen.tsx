"use client";

import { useId, useState, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/Icon";
import { PageContainer, SectionHeader } from "@/components/Layout";
import { RadialGauge } from "@/components/Charts";
import { AppImage } from "@/components/AppImage";
import { AccountActions } from "@/components/Profile/AccountActions";
import { LegalDocumentDialog } from "@/components/LegalDialog";
import { Sheet } from "@/components/Sheet/Sheet";
import {
  PROFILE_AVATARS,
  avatarOption,
  useProfileAvatar,
} from "@/components/Avatar/MemberAvatar";
import { Link, useNavigate } from "@/lib/nav";
import {
  ACTIVITY_LABEL,
  GOAL_LABEL,
  budgetFromSummary,
  calorieTarget,
  cmToInches,
  kgToLb,
  tdee,
} from "@/lib/nutrition";
import {
  signOut,
  toast,
  useAppSession,
  useDailySummary,
  useNotifications,
  useProfile,
  useSaved,
  useShoppingList,
} from "@/lib/store";

/** A 44px hit area on a compact inline link. */
const INLINE_LINK =
  "tap-44 relative text-[0.8125rem] type-item-title leading-5 tracking-normal text-primary underline-offset-2 hover:underline";
/** The header's soft wash: apricot from the top right, periwinkle from the left. */
const HERO_WASH =
  "linear-gradient(to bottom, transparent 55%, var(--color-surface-white)), radial-gradient(circle 75vw at 2% 30%, var(--color-primary-soft), transparent), radial-gradient(circle 90vw at 92% 6%, var(--color-badge-apricot), transparent)";
const FIGURE =
  "text-[1.375rem] type-row-figure leading-7 tabular-nums tracking-[-0.8px] text-text-primary";
const META = "type-meta text-[0.8125rem] leading-5 tracking-normal text-text-secondary";
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const feetIn = (inches: number) => {
  const t = Math.round(inches);
  return `${Math.floor(t / 12)}'${t % 12}"`;
};

type Reading = { key: "calories" | "protein" | "water"; label: string; eaten: number; goal: number; unit: string };
const unitText = (unit: string) => (unit === "kcal" ? "kcal" : ` ${unit}`);

/* ------------------------------------------------------------- Identity */

function AvatarTile({ guest }: { guest: boolean }) {
  const [chosen] = useProfileAvatar();
  const pick = avatarOption(chosen);
  return (
    <span
      aria-hidden
      data-slot="avatar"
      style={{ background: pick.bg }}
      className="flex size-[76px] shrink-0 items-center justify-center overflow-hidden rounded-full md:size-20"
      data-guest={guest || undefined}
    >
      <AppImage src={pick.src} alt="" sizes="80px" className="size-full object-cover" />
    </span>
  );
}

/** Avatar picker. The choice is saved on this device. */
function ProfilePictureSheet({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const [chosen, setChosen] = useProfileAvatar();
  const current = chosen ?? "neutral";
  return (
    <Sheet labelledBy={titleId} closeLabel="Close picture picker" onClose={onClose} className="md:max-w-md">
      <div className="pt-3 md:pt-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className="text-xl type-section-title text-brand-navy">
              Your Profile Picture
            </h2>
            <p className="mt-1 text-[0.8125rem] type-meta text-text-secondary">
              Choose an avatar. Saved on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-warm-gray text-text-primary hover:bg-primary-soft"
          >
            <Icon name="close" size={16} color="currentColor" />
          </button>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          {PROFILE_AVATARS.map((item) => {
            const active = current === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setChosen(item.id);
                  onClose();
                }}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-focus",
                  active
                    ? "border-brand-navy bg-navy-soft ring-1 ring-brand-navy"
                    : "border-border-default bg-white hover:border-brand-navy",
                )}
              >
                <span
                  className="flex size-14 items-center justify-center overflow-hidden rounded-full"
                  style={{ background: item.bg }}
                >
                  <AppImage src={item.src} alt="" sizes="80px" className="size-full object-cover" />
                </span>
                <span className="text-[0.8125rem] type-button text-brand-navy">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}

function EditPictureButton({ onPress }: { onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label="Change profile picture"
      className="absolute bottom-0 right-0 flex size-6 items-center justify-center rounded-full bg-brand-navy text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Icon name="pencil" size={14} color="currentColor" />
    </button>
  );
}

type Completeness = { percent: number; missing: string[] };

function ProfileIdentity({
  name,
  email,
  goal,
  activity,
  completeness,
  onEditPicture,
}: {
  name: string;
  email: string;
  goal: string;
  activity: string;
  completeness: Completeness;
  onEditPicture: () => void;
}) {
  const round =
    "flex size-11 min-h-11 items-center justify-center rounded-full border border-border-default bg-white/75 text-navy-900 transition-colors hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-focus";
  return (
    <header
      data-slot="profile-identity"
      className="-mx-5 -mt-6 px-5 pb-6 pt-3 md:m-0 md:rounded-3xl md:p-8"
      style={{ background: HERO_WASH }}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="relative inline-flex">
          <AvatarTile guest={false} />
          <EditPictureButton onPress={onEditPicture} />
        </div>
        <nav aria-label="Profile shortcuts" className="flex shrink-0 gap-2">
          <Link to="/you/personal-details" aria-label="Edit personal details" className={round}>
            <Icon name="pencilEdit" size={19} />
          </Link>
          <a href="#profile-settings" aria-label="Settings" className={round}>
            <Icon name="settingsGear" size={19} />
          </a>
        </nav>
      </div>
      <h1 className="mt-4 break-words text-[1.875rem] type-display leading-[1.1] tracking-[-0.98px] text-navy-900">
        {name || "You"}
      </h1>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem] type-meta tracking-normal text-text-neutral-600">
        {email && name ? (
          <span className="max-w-full break-all">{email}</span>
        ) : (
          <Link to="/you/personal-details" className={INLINE_LINK}>
            {!name && !email ? "Add your name and email" : !name ? "Add your name" : "Add your email"}
          </Link>
        )}
      </div>
      <ul className="mt-3.5 flex flex-wrap gap-2 text-[0.8125rem] type-button tracking-normal">
        <li className="flex h-8 items-center gap-1.5 rounded-full bg-accent-soft pl-2.5 pr-3 text-accent-ink">
          <Icon name="target" size={14} color="currentColor" />
          {goal}
        </li>
        <li className="flex h-8 items-center gap-1.5 rounded-full bg-white/75 pl-2.5 pr-3 text-navy-900">
          <Icon name="activity" size={14} color="currentColor" />
          {activity}
        </li>
      </ul>
      {completeness.percent < 100 && (
        <div
          data-slot="profile-completeness"
          className="mt-4 flex items-center gap-3 rounded-[20px] border border-border-default bg-white/75 px-4 py-3.5"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[0.875rem] type-button tracking-normal text-navy-900">
              Your profile is {completeness.percent}% complete
            </p>
            <p className="mt-0.5 text-[0.78125rem] type-meta tracking-normal text-text-neutral-600">
              Still to add: {completeness.missing.join(", ")}
            </p>
            <div aria-hidden className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-accent-soft">
              <span
                className="block h-full rounded-full bg-accent"
                style={{ width: `${completeness.percent}%` }}
              />
            </div>
          </div>
          <Link
            to="/you/personal-details"
            aria-label="Finish profile"
            className="tap-44 relative inline-flex h-11 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[0.8125rem] type-button text-brand-navy transition-colors hover:bg-navy-soft"
          >
            Finish
            <Icon name="chevronRight" size={14} color="currentColor" />
          </Link>
        </div>
      )}
    </header>
  );
}

/** A guest has no account behind any of this, so the header leads with the way to keep a plan. */
function GuestIdentity({ onEditPicture }: { onEditPicture: () => void }) {
  return (
    <div
      data-slot="profile-identity"
      className="-mx-5 -mt-6 px-5 pb-1 pt-3 md:m-0 md:rounded-3xl md:p-8"
      style={{ background: HERO_WASH }}
    >
      <div className="relative inline-flex">
        <AvatarTile guest />
        <EditPictureButton onPress={onEditPicture} />
      </div>
      <h1 className="mt-4 text-[1.875rem] type-display leading-[1.1] tracking-[-0.98px] text-navy-900">
        You&apos;re browsing as a guest
      </h1>
      <p className="mt-1.5 text-[0.9375rem] type-meta leading-[1.45] tracking-normal text-text-neutral-600">
        Saves and tracking need an account. Your picture preference stays on this device.
      </p>
      <div data-slot="guest-cta" className="mt-5 rounded-3xl bg-badge-apricot px-5 pb-3.5 pt-[18px]">
        <h2 className="text-lg type-display tracking-normal text-navy-900">Save Your Plan</h2>
        <p className="mt-1 text-sm type-meta leading-[1.45] tracking-normal text-text-neutral-600">
          Create an account to keep your targets, saved food and everything you log.
        </p>
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link
            to="/signup"
            className="inline-flex h-11 items-center rounded-full bg-brand-navy px-5 text-sm type-button tracking-normal text-white transition-colors hover:bg-primary-hover"
          >
            Create an account
          </Link>
          <Link to="/signin" className={INLINE_LINK}>
            I already have one
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Tiles */

function ProfileShortcutTiles({
  saved,
  shopping,
  unread,
}: {
  saved: number | null;
  shopping: number | null;
  unread: number;
}) {
  const tiles: {
    label: string;
    to: string;
    icon: IconName;
    tint: string;
    ink: string;
    count: number | null;
    noun: string;
  }[] = [
    {
      label: "Saved",
      to: "/you/saved",
      icon: "bookmark",
      tint: "var(--color-primary-soft)",
      ink: "var(--color-brand-navy)",
      count: saved,
      noun: "saved",
    },
    {
      label: "Shopping list",
      to: "/shopping-list",
      icon: "shoppingCart",
      tint: "var(--color-accent-soft)",
      ink: "var(--color-accent-ink)",
      count: shopping,
      noun: "to buy",
    },
    {
      label: "Notifications",
      to: "/you/notifications",
      icon: "bell",
      tint: "var(--color-badge-apricot)",
      ink: "var(--color-accent-ink)",
      count: unread || null,
      noun: "unread",
    },
  ];
  return (
    <ul className="grid grid-cols-3 gap-2.5">
      {tiles.map((tile) => (
        <li key={tile.label} className="min-w-0">
          <Link
            to={tile.to}
            aria-label={
              tile.count === null ? tile.label : `${tile.label}, ${tile.count} ${tile.noun}`
            }
            className="flex h-28 flex-col justify-between rounded-[20px] py-3 pl-3 pr-2.5 transition-[filter] hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus max-[359px]:px-2"
            style={{ background: tile.tint }}
          >
            <span className="flex items-center justify-between">
              <span className="flex size-[34px] items-center justify-center rounded-full bg-white">
                <Icon name={tile.icon} size={17} color={tile.ink} />
              </span>
              {tile.count !== null && (
                <span
                  aria-hidden
                  className="text-[1.375rem] type-numeral tracking-[-0.5px] text-navy-900"
                >
                  {tile.count}
                </span>
              )}
            </span>
            <span className="text-[0.84375rem] type-button leading-[1.2] tracking-normal text-navy-900 max-[359px]:text-[0.6875rem]">
              {tile.label}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ----------------------------------------------------------------- Plan */

function PlanBasis({ basis }: { basis: string | null }) {
  return (
    <div className="mt-2 flex items-start gap-3">
      <p className={cn(META, "min-w-0 flex-1 pt-3")}>
        {basis ??
          "Standard targets. Add your height, weight and date of birth to personalise them."}
      </p>
      <Link to="/you/personal-details" className={cn(INLINE_LINK, "shrink-0 pr-2.5 pt-3")}>
        {basis ? "Edit" : "Add details"}
      </Link>
    </div>
  );
}

const PLAN_TONE: Record<Reading["key"], { icon: IconName; well: string; bar: string }> = {
  calories: { icon: "fire", well: "text-accent-graphic md:bg-accent-soft md:text-accent-ink", bar: "var(--color-accent)" },
  protein: { icon: "dumbbell", well: "text-brand-navy md:bg-navy-soft", bar: "var(--color-brand-navy)" },
  water: { icon: "droplet", well: "text-brand-navy md:bg-navy-soft", bar: "var(--color-water)" },
};

function ProfilePlanToday({ readings, basis }: { readings: Reading[]; basis: string | null }) {
  return (
    <section
      aria-labelledby="plan-today-heading"
      data-slot="profile-plan-today"
      className="@container min-w-0 rounded-[22px] border border-border-divider bg-white px-3.5 py-4 sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="plan-today-heading" className="text-2xl type-display leading-7 tracking-[-0.6px] text-brand-navy md:text-xl">
            Your Plan Today
          </h2>
          <p className="mt-0.5 text-xs type-meta text-text-secondary max-md:hidden">Logged against your daily targets</p>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-navy-soft px-2.5 py-[5px] text-xs text-brand-navy md:min-h-8 md:py-0 md:type-button">
          <Icon name="calendar" size={14} color="currentColor" className="max-md:hidden" />
          Today
        </span>
      </div>
      <ul className="grid min-w-0 grid-cols-2 gap-2.5 @min-[32rem]:grid-cols-3">
        {readings.map((r) => {
          const tone = PLAN_TONE[r.key];
          const unit = unitText(r.unit);
          const context =
            r.goal <= 0
              ? "No daily target"
              : r.eaten > r.goal
                ? `${fmt(r.eaten - r.goal)}${unit} over target`
                : `${fmt(r.goal - r.eaten)}${unit} remaining`;
          return (
            <li key={r.key} className={cn("min-w-0", r.key === "calories" && "col-span-2 @min-[32rem]:col-span-1")}>
              <Link
                to={r.key === "water" ? "/track/water" : "/track"}
                className="flex h-full min-h-28 min-w-0 flex-col gap-1.5 rounded-[14px] border border-border-default bg-white p-3 hover:bg-navy-soft/50 focus-visible:outline-2 focus-visible:outline-focus md:rounded-2xl md:border-border-divider"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-xl md:size-8", tone.well)}>
                    <Icon name={tone.icon} size={17} color="currentColor" />
                  </span>
                  <span className="min-w-0 flex-1 text-[13px] type-item-title text-text-primary md:text-xs md:text-text-secondary">
                    {r.label}
                  </span>
                  <Icon name="chevronRight" size={14} color="var(--color-text-secondary)" className="max-md:hidden" />
                </span>
                <span className="text-[22px] type-numeral leading-7 tabular-nums tracking-[-0.8px] text-brand-navy md:text-xl md:leading-tight">
                  {fmt(r.eaten)}{" "}
                  <span className="text-xs font-normal leading-5 tracking-normal text-text-secondary">
                    / {fmt(r.goal)}
                    {unit}
                  </span>
                </span>
                <span aria-hidden className="mt-0.5 block h-1.5 w-full overflow-hidden rounded-full bg-navy-soft md:hidden">
                  <span
                    className="block h-full rounded-full"
                    style={{ background: tone.bar, width: `${r.goal > 0 ? Math.min(100, (r.eaten / r.goal) * 100) : 0}%` }}
                  />
                </span>
                <span className="text-xs leading-4 text-text-secondary md:text-[11px]">{context}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 border-t border-border-divider pt-1">
        <PlanBasis basis={basis} />
      </div>
    </section>
  );
}

function ProfileAnswersPanel({
  goal,
  readings,
  basis,
}: {
  goal: string;
  readings: Reading[];
  basis: string | null;
}) {
  return (
    <section
      aria-labelledby="plan-overview-heading"
      data-slot="plan-overview"
      className="overflow-hidden rounded-3xl border border-border-divider bg-white"
    >
      <div className="pb-3 pl-4 pr-3 pt-2 md:p-5">
        <div className="flex min-h-11 items-center justify-between gap-2">
          <h2 id="plan-overview-heading" className="text-lg type-display tracking-[-0.2px] text-navy-900">
            Plan Overview
          </h2>
          <Link
            to={`/questionnaire?step=review&returnTo=${encodeURIComponent("/you")}`}
            className={INLINE_LINK}
          >
            Edit answers
          </Link>
        </div>
        <p className="text-[0.78125rem] type-meta tracking-normal text-text-neutral-600">Your goal</p>
        <p className="mt-[3px] text-[0.9375rem] type-button tracking-normal text-navy-900">{goal}</p>
      </div>
      <div className="bg-[#f4f5f8] pb-1 pl-[18px] pr-3.5 pt-4 md:px-5">
        <p className="text-[0.8125rem] type-button tracking-normal text-navy-900">Daily targets</p>
        <dl className="mt-2.5 grid grid-cols-3">
          {readings.map((r) => (
            <div key={r.key} className="min-w-0">
              <dt className="text-[0.78125rem] type-meta tracking-normal text-text-neutral-600">
                {r.label}
              </dt>
              <dd className="mt-[3px] text-[0.9375rem] type-button tracking-normal text-navy-900">
                {fmt(r.goal)}
                {unitText(r.unit)}
              </dd>
            </div>
          ))}
        </dl>
        {basis && <PlanBasis basis={basis} />}
      </div>
    </section>
  );
}

/* ------------------------------------------------------ Progress tools */

function BodyFigure({
  to,
  label,
  value,
  detail,
  accessible,
  gauge,
}: {
  to: string;
  label: string;
  value: string | null;
  detail: string;
  accessible: string | null;
  gauge?: { value: number; min: number; max: number };
}) {
  return (
    <Link
      to={to}
      aria-label={`${label}: ${accessible ?? "needs your details"}. Open calculator`}
      className="group flex min-h-[108px] min-w-0 flex-col rounded-2xl border border-border-divider bg-white p-3 transition-colors hover:border-brand-navy/25 hover:bg-navy-soft/35"
    >
      <span className="flex items-center gap-1 text-[0.8125rem] type-item-title text-text-secondary">
        <span className="min-w-0 break-words">{label}</span>
        <Icon name="chevronRight" size={13} color="var(--color-text-neutral-400)" className="shrink-0" />
      </span>
      <span className="mt-1 flex min-w-0 items-center gap-1">
        {gauge && value !== null && (
          <RadialGauge
            value={gauge.value}
            min={gauge.min}
            max={gauge.max}
            color="var(--color-brand-navy)"
            size={16}
            stroke={2.5}
            label={label}
            decorative
            bare
          />
        )}
        <span className={cn(FIGURE, "min-w-0 break-words text-[1.125rem]")}>{value ?? "—"}</span>
      </span>
      <span
        className={cn(
          "text-[0.8125rem] leading-5",
          value === null
            ? "type-button text-primary"
            : "type-meta min-w-0 break-words text-text-secondary",
        )}
      >
        {value === null ? "Add details" : detail}
      </span>
    </Link>
  );
}

/* ------------------------------------------------------------- Settings */

function SettingsGroup({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  const id = `settings-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="mb-2.5 px-0.5">
        <h3 id={id} className="text-[17px] type-section-title leading-snug text-brand-navy">
          {title}
        </h3>
        {description && <p className="mt-1 text-[13px] leading-snug type-meta text-text-secondary">{description}</p>}
      </div>
      <ul className="overflow-hidden rounded-[20px] border border-border-default bg-surface-card p-1.5">{children}</ul>
    </section>
  );
}

function SettingsItem({
  icon,
  label,
  sub,
  to,
  badge,
  onClick,
}: {
  icon: IconName;
  label: string;
  sub?: string;
  to: string;
  badge?: number;
  /** Intercepts a plain click (opens a modal instead); the href still works for a
   * modified click (new tab, etc.) or a direct/deep link. */
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <li>
      <Link
        to={to}
        onClick={onClick}
        aria-haspopup={onClick ? "dialog" : undefined}
        className="group flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-navy-soft/60"
      >
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-icon-well text-icon-well-ink"
        >
          <Icon name={icon} size={17} color="currentColor" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block min-w-0 break-words text-sm type-item-title leading-[1.28] text-text-primary">
            {label}
          </span>
          {sub && (
            <span className="block min-w-0 break-words type-meta text-[0.8125rem] leading-5 tracking-normal text-text-secondary">
              {sub}
            </span>
          )}
        </span>
        {badge !== undefined && badge > 0 && (
          <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[0.8125rem] type-meta tabular-nums text-text-on-dark">
            {badge}
            <span className="sr-only"> unread</span>
          </span>
        )}
        <Icon
          name="chevronRight"
          size={16}
          color="var(--color-text-neutral-400)"
          className="shrink-0 motion-safe:transition-transform group-hover:translate-x-0.5"
        />
      </Link>
    </li>
  );
}

/* --------------------------------------------------------------- Screen */

export function ProfileScreen() {
  const session = useAppSession();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const { data: summary } = useDailySummary();
  const saved = useSaved();
  const notes = useNotifications();
  const shopping = useShoppingList();
  const guest = !session.isSignedIn;
  const budget = budgetFromSummary(summary);
  const [pictureOpen, setPictureOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);

  const inches = profile?.heightCm ? cmToInches(profile.heightCm) : null;
  const pounds = profile?.weightKg ? kgToLb(profile.weightKg) : null;
  const bmi =
    profile?.heightCm && profile.weightKg ? profile.weightKg / (profile.heightCm / 100) ** 2 : null;
  const activity = profile?.activityLevel ?? "moderatelyActive";
  const calc =
    profile?.heightCm && profile.weightKg
      ? {
          weightKg: profile.weightKg,
          heightCm: profile.heightCm,
          age: profile.age,
          activityLevel: activity,
          sex: (profile.sex as "male" | "female" | "other" | null) ?? "other",
        }
      : null;
  const tdeeVal = calc ? tdee(calc) : null;
  const target =
    profile?.targets?.calories ||
    (calc && profile?.goal ? calorieTarget({ ...calc, goal: profile.goal }) : null) ||
    null;
  const goalLabel = profile?.goal ? GOAL_LABEL[profile.goal] : GOAL_LABEL.maintain;
  const bodyText =
    inches === null || pounds === null
      ? null
      : (profile?.isImperial ?? true)
        ? `${feetIn(inches)} · ${Math.round(pounds)}lb`
        : `${Math.round(profile!.heightCm!)} cm · ${Math.round(profile!.weightKg!)} kg`;
  const basis =
    target !== null && bodyText !== null
      ? `Based on ${bodyText} · ${ACTIVITY_LABEL[activity]} · ${goalLabel}`
      : null;
  const name = profile?.name ?? "";
  const email = profile?.email ?? "";

  const prefs = profile?.dietaryPreferences ?? [];
  const allergies = profile?.allergies ?? [];
  const foodSub =
    [
      prefs.length === 0 ? null : prefs.length === 1 ? prefs[0] : `${prefs[0]} +${prefs.length - 1}`,
      allergies.length === 0
        ? null
        : `${allergies.length} ${allergies.length === 1 ? "allergy" : "allergies"}`,
    ]
      .filter(Boolean)
      .join(" · ") || "None set";
  const own = (s: string) => (guest ? undefined : s);

  const checks: [string, boolean][] = [
    ["your name", Boolean(name)],
    ["email", Boolean(email)],
    ["date of birth", Boolean(profile?.age)],
    ["height", inches !== null],
    ["weight", pounds !== null],
  ];
  const completeness = {
    percent: Math.round((checks.filter(([, ok]) => ok).length / checks.length) * 100),
    missing: checks.filter(([, ok]) => !ok).map(([label]) => label),
  };

  const readings: Reading[] = [
    { key: "calories", label: "Calories", eaten: budget.calories.consumed, goal: budget.calories.goal, unit: "kcal" },
    { key: "protein", label: "Protein", eaten: budget.protein.consumed, goal: budget.protein.goal, unit: "g" },
    { key: "water", label: "Water", eaten: budget.water.consumed, goal: budget.water.goal, unit: "oz" },
  ];

  const onSignOut = async () => {
    await signOut();
    toast.success("Signed out");
    navigate("/welcome");
  };

  const progressTools = (
    <details className="group rounded-2xl border border-border-divider bg-surface-card px-3.5 sm:px-6">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-sm type-item-title text-text-primary [&::-webkit-details-marker]:hidden">
        <span>Progress & Calculators</span>
        <Icon
          name="chevronRight"
          size={18}
          className="rotate-90 transition-transform group-open:-rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <div className="pb-5">
        <section aria-labelledby="week-heading" className="mt-7 border-t border-border-divider pt-6">
          <SectionHeader
            id="week-heading"
            title="This Week"
            action={{ label: "Insights", to: "/track/insights" }}
          />
          <div data-slot="body-figures" className="mt-3">
            <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2">
              <BodyFigure
                to="/you/bmi"
                label="BMI"
                value={bmi ? bmi.toFixed(1) : null}
                detail="kg/m²"
                accessible={bmi ? bmi.toFixed(1) : null}
                gauge={bmi ? { value: bmi, min: 15, max: 40 } : undefined}
              />
              <BodyFigure
                to="/you/tdee"
                label="TDEE"
                value={tdeeVal === null ? null : fmt(tdeeVal)}
                detail="kcal/day"
                accessible={tdeeVal === null ? null : `${fmt(tdeeVal)}kcal a day`}
              />
              <BodyFigure
                to="/you/calories"
                label="Target"
                value={target === null ? null : fmt(target)}
                detail="kcal/day"
                accessible={target === null ? null : `${fmt(target)}kcal a day`}
              />
            </div>
          </div>
        </section>
      </div>
    </details>
  );

  const overview = guest ? (
    <div className="flex min-w-0 flex-col gap-6">
      <GuestIdentity onEditPicture={() => setPictureOpen(true)} />
      <ProfileShortcutTiles saved={null} shopping={null} unread={notes.unreadCount} />
    </div>
  ) : (
    <div className="flex min-w-0 flex-col gap-3 sm:gap-6 [&>header+*]:max-sm:-mt-3">
      <ProfileIdentity
        name={name}
        email={email}
        goal={goalLabel}
        activity={ACTIVITY_LABEL[activity]}
        completeness={completeness}
        onEditPicture={() => setPictureOpen(true)}
      />
      <ProfilePlanToday readings={readings} basis={basis} />
      <ProfileShortcutTiles
        saved={saved.count}
        shopping={shopping.items.filter((i) => !i.checked).length}
        unread={notes.unreadCount}
      />
      <ProfileAnswersPanel goal={goalLabel} readings={readings} basis={basis} />
    </div>
  );

  return (
    <PageContainer className="max-w-7xl">
      <div className="mx-auto grid max-w-3xl grid-cols-1 gap-7 lg:max-w-6xl lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Phone order: overview, settings, Progress & calculators, account. The wrappers dissolve
            below lg so `order` can interleave the columns. */}
        <div className="contents lg:col-span-7 lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          <div className="order-1 min-w-0">{overview}</div>
          {!guest && <div className="order-3 min-w-0">{progressTools}</div>}
        </div>
        <div className="contents lg:col-span-5 lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          <section
            id="profile-settings"
            aria-labelledby="profile-settings-heading"
            tabIndex={-1}
            className="order-2 scroll-mt-6 outline-none"
          >
            <h2
              id="profile-settings-heading"
              className="text-lg type-display tracking-[-0.2px] text-navy-900"
            >
              Settings
            </h2>
            <p className="mb-3 mt-1 text-[13px] type-meta text-text-secondary">Make ForkThis work the way you want</p>
            <div data-slot="profile-settings" className="flex min-w-0 flex-col gap-6">
              <SettingsGroup title="Personalisation" description="Your details, goals and preferences.">
                <SettingsItem
                  icon="person"
                  label="Personal Details"
                  sub={own(bodyText ?? "Add height and weight")}
                  to="/you/personal-details"
                />
                <SettingsItem icon="target" label="Goal" sub={own(goalLabel)} to="/you/goal" />
                <SettingsItem
                  icon="activity"
                  label="Activity Level"
                  sub={own(ACTIVITY_LABEL[activity])}
                  to="/you/activity-level"
                />
                <SettingsItem
                  icon="medication"
                  label="Health Context"
                  sub={own(profile?.surgicalContext ?? "Not set")}
                  to="/you/health-context"
                />
                <SettingsItem
                  icon="leaf"
                  label="Food Preferences"
                  sub={own(foodSub)}
                  to="/you/dietary-preferences"
                />
              </SettingsGroup>
              <SettingsGroup title="App & Support" description="Manage reminders, help and privacy.">
                <SettingsItem
                  icon="clock"
                  label="Reminders"
                  sub="Meals, water and medication"
                  to="/you/reminders"
                />
                <SettingsItem
                  icon="bell"
                  label="Notifications"
                  sub="Reminders and updates"
                  to="/you/notifications"
                  badge={notes.unreadCount}
                />
                <SettingsItem
                  icon="shareMessage"
                  label="Give Feedback"
                  sub="Share an idea or report a problem"
                  to="/you/feedback"
                />
                <SettingsItem
                  icon="sparkles"
                  label="Take the Tour"
                  sub="A 30-second look around"
                  to="/home?tour=1"
                />
                <SettingsItem
                  icon="info"
                  label="Help & Support"
                  sub="Questions and contact"
                  to="/you/help-support"
                />
                <SettingsItem
                  icon="legalDocument"
                  label="Legal & Privacy"
                  sub="Terms, privacy and health notice"
                  to="/you/legal/terms"
                  onClick={(event) => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0)
                      return;
                    event.preventDefault();
                    setLegalOpen(true);
                  }}
                />
              </SettingsGroup>
            </div>
          </section>
          {!guest && (
            <div className="order-4 min-w-0">
              <AccountActions onSignOut={() => void onSignOut()} />
            </div>
          )}
        </div>
        {legalOpen && <LegalDocumentDialog doc="terms" onClose={() => setLegalOpen(false)} />}
      </div>
      {pictureOpen && <ProfilePictureSheet onClose={() => setPictureOpen(false)} />}
    </PageContainer>
  );
}
