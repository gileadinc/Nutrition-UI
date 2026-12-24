"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Shell/Logo";
import { isAdmin, useSession } from "@/lib/auth";
import { getSession, subscribe } from "@/lib/auth/session";
import { ROUTES } from "@/lib/constants/routes";
import { Link, useLocation, useNavigate } from "@/lib/nav";
import { signOut } from "@/lib/store";
import { cn } from "@/lib/utils";
import { crumbsFor } from "./breadcrumbs";
import { ReportIssueDialog } from "./ReportIssueDialog";
import { NotificationCentre } from "./shell/NotificationCentre";
import { useDisplayName } from "./shell/preferences";
import { useReviewBacklog } from "./shell/reviewBacklog";
import { Loading } from "./ui";

type Access = "checking" | "signed-out" | "forbidden" | "admin";

function readAccess(): Access {
  const session = getSession();
  if (!session.accessToken) return "signed-out";
  return isAdmin(session) ? "admin" : "forbidden";
}

interface NavItem {
  label: string;
  icon: IconName;
  to: string;
  /** Other paths that also light this item: pages the design files under it. */
  also?: string[];
}

/** The Image queue: ForkStudio's image view (the deployed console lists it as its own section). */
const IMAGE_QUEUE = `${ROUTES.adminCatalogue}?view=image-studio`;

const NAV: { heading: string; items: NavItem[] }[] = [
  {
    heading: "Analyse",
    items: [
      { label: "Overview", icon: "home", to: ROUTES.admin },
      { label: "People", icon: "person", to: ROUTES.adminPeople },
      { label: "Content analytics", icon: "chartBar", to: ROUTES.adminContent },
    ],
  },
  {
    heading: "Manage",
    items: [
      {
        label: "Content catalogue",
        icon: "kitchenUtensils",
        to: ROUTES.adminCatalogue,
        also: [ROUTES.adminCreate, ROUTES.adminImport],
      },
      { label: "Image queue", icon: "sparkles", to: IMAGE_QUEUE, also: [ROUTES.adminStudio, "/admin/images"] },
      { label: "Review", icon: "task", to: ROUTES.adminReview },
      { label: "Support", icon: "flag", to: ROUTES.adminSupport },
      {
        label: "Debugging",
        icon: "activity",
        to: ROUTES.adminDebugging,
        also: [ROUTES.adminTraffic, ROUTES.adminMonitoring, ROUTES.adminLogs],
      },
      { label: "Settings", icon: "settingsGear", to: ROUTES.adminSettings },
    ],
  },
];

/** Where "Create content" and the N shortcut go: ForkStudio opens its create flow. */
const CREATE_TO = `${ROUTES.adminCatalogue}?create=1`;

/** The jobs an editor repeats most, after "Create content". ForkStudio views are chosen with `?view=`. */
const QUICK_ACTIONS: { label: string; icon: IconName; to: string }[] = [
  { label: "Generate images", icon: "sparkles", to: `${ROUTES.adminCatalogue}?view=image-studio` },
  { label: "Upload an image", icon: "arrowUpSmall", to: `${ROUTES.adminCatalogue}?view=library` },
  { label: "Bulk import", icon: "folderAdd", to: `${ROUTES.adminCatalogue}?view=bulk` },
  { label: "Add a restaurant", icon: "restaurant", to: ROUTES.adminCatalogueNew("restaurants") },
];

const within = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`);

/** The image view of the catalogue belongs to Image queue, not to Content catalogue. */
const imageView = (search: string) => new URLSearchParams(search).get("view") === "image-studio";

const isActive = (pathname: string, item: NavItem, search = "") => {
  if (item.to === ROUTES.admin) return pathname === item.to;
  if (item.to === IMAGE_QUEUE)
    return (pathname === ROUTES.adminCatalogue && imageView(search)) || (item.also ?? []).some((p) => within(pathname, p));
  if (item.to === ROUTES.adminCatalogue && imageView(search)) return false;
  return [item.to, ...(item.also ?? [])].some((p) => within(pathname, p));
};

const EYEBROW = "px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-teal-800";

function SideNav({
  pathname,
  search,
  reviewCount,
  onNavigate,
}: {
  pathname: string;
  search: string;
  reviewCount: number | null;
  onNavigate: () => void;
}) {
  return (
    <nav aria-label="Admin" className="flex flex-1 flex-col gap-4 px-3 pb-3">
      {NAV.map((group) => (
        <div key={group.heading}>
          <p className={EYEBROW}>{group.heading}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item, search);
              return (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-10 items-center gap-3 rounded-full px-3 text-[13px]",
                      // Orange icon, dark-orange label, no plate or bar (matches the consumer rail).
                      active
                        ? "font-semibold text-accent-ink"
                        : "font-medium text-text-secondary hover:bg-navy-soft hover:text-text-primary",
                    )}
                  >
                    <Icon name={item.icon} size={19} className={active ? "text-accent" : undefined} />
                    <span className="flex-1">{item.label}</span>
                    {item.to === ROUTES.adminReview && !!reviewCount && (
                      <span className="grid min-w-5 place-items-center rounded-full bg-navy-soft px-1.5 text-[10px] font-semibold text-text-primary">
                        {reviewCount}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** "Quick add" (N): the jobs an editor repeats most, in a small menu under the button. */
function QuickAdd({ onNavigate }: { onNavigate: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative mx-3 mb-5">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center gap-3 rounded-full border border-border-default bg-white pl-4 pr-2.5 text-[13px] font-semibold text-text-primary transition-colors hover:bg-background-warm"
      >
        <Icon name="plusSign" size={16} />
        <span className="flex-1 text-left">Quick add</span>
        <kbd className="grid size-6 place-items-center rounded-md bg-background-warm text-[10px] font-semibold text-text-primary">
          N
        </kbd>
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute inset-x-0 top-12 z-40 rounded-2xl border border-border-default bg-white p-1.5 shadow-lg"
        >
          {QUICK_ACTIONS.map((a) => (
            <li key={a.label}>
              <Link
                to={a.to}
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onNavigate();
                }}
                className="flex h-9 items-center gap-3 rounded-xl px-3 text-[13px] font-medium text-text-secondary hover:bg-background-warm hover:text-text-primary"
              >
                <Icon name={a.icon} size={16} className="text-[var(--admin-icon-well-ink)]" />
                {a.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The console's lockup: an "F!" tile and the name. */
function BrandLogo() {
  return (
    <span className="flex items-center gap-2.5">
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-xl bg-primary text-[15px] font-bold tracking-[-0.5px] text-white"
      >
        F!
      </span>
      <span className="text-[17px] font-bold tracking-[-0.4px] text-brand-navy">ForkThis!</span>
    </span>
  );
}

/** Logo, "Create content", the sections and the quick actions. Desktop rail and phone drawer alike. */
function Sidebar({
  pathname,
  search,
  reviewCount,
  onNavigate,
}: {
  pathname: string;
  search: string;
  reviewCount: number | null;
  onNavigate: () => void;
}) {
  return (
    <>
      <Link to={ROUTES.admin} onClick={onNavigate} aria-label="ForkThis home" className="mb-3 flex px-4 pb-2 pt-4">
        <BrandLogo />
      </Link>
      <Link
        to={CREATE_TO}
        onClick={onNavigate}
        className="mx-3 mb-2 flex min-h-11 shrink-0 items-center gap-2.5 rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
      >
        <Icon name="plusSign" size={16} />
        Create content
      </Link>
      <QuickAdd onNavigate={onNavigate} />
      <SideNav pathname={pathname} search={search} reviewCount={reviewCount} onNavigate={onNavigate} />
    </>
  );
}

const PANEL = "flex w-64 shrink-0 flex-col overflow-y-auto rounded-2xl border border-border-default bg-white";

function AccountMenu({ email, onReport }: { email: string | null; onReport: () => void }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  const saved = useDisplayName();
  // The name saved in Settings, else the part of the email before the @.
  const name = saved || email?.split("@")[0] || "Admin";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-text-primary hover:bg-navy-soft";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${name}`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-2 rounded-full border border-border-default bg-white pl-1.5 pr-1.5 text-[13px] font-medium text-text-primary md:pr-3"
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-navy-soft text-brand-navy">
          <Icon name="person" size={16} />
        </span>
        <span className="hidden max-w-[8rem] truncate md:inline">{name}</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-40 w-64 rounded-2xl border border-border-default bg-white p-2 shadow-lg"
        >
          <div className="px-2.5 py-1.5">
            <p className="truncate text-[13px] font-bold text-text-primary">{name}</p>
            {email && email !== name && <p className="truncate text-[11px] text-text-secondary">{email}</p>}
          </div>
          <Link to={ROUTES.adminSettings} role="menuitem" className={item} onClick={() => setOpen(false)}>
            <Icon name="settingsGear" size={15} className="text-text-secondary" />
            Settings and display name
          </Link>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              onReport();
            }}
          >
            <Icon name="flag" size={15} className="text-text-secondary" />
            Report an issue
          </button>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={async () => {
              setOpen(false);
              await signOut();
              navigate(ROUTES.adminLogin, { replace: true });
            }}
          >
            <Icon name="logout" size={15} className="text-text-secondary" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Breadcrumbs({ pathname, search, className }: { pathname: string; search: string; className?: string }) {
  const crumbs = crumbsFor(pathname, search);
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex min-w-0 items-center gap-1.5 text-xs text-text-secondary">
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={`${crumb.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
              {i > 0 && <span aria-hidden>/</span>}
              {crumb.to && !last ? (
                <Link to={crumb.to} className="truncate hover:text-text-primary hover:underline">
                  {crumb.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className={cn("truncate", last && "font-semibold text-text-primary")}>
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function SearchBox() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-border-default bg-white px-4 text-text-secondary focus-within:border-focus md:max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        const term = q.trim();
        navigate(term ? `${ROUTES.adminCatalogue}?q=${encodeURIComponent(term)}` : ROUTES.adminCatalogue);
      }}
    >
      <Icon name="search" size={16} />
      <input
        type="search"
        aria-label="Search the catalogue"
        placeholder="Find a recipe, fast hack or restaurant"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-text-primary outline-none placeholder:text-text-secondary"
      />
    </form>
  );
}

/** Gate, sidebar and top bar for /admin. The backend still enforces access on every request. */
export function AdminShell({ children }: { children: ReactNode }) {
  const access = useSyncExternalStore<Access>(subscribe, readAccess, () => "checking");
  const { email } = useSession();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  // Sign-in and password recovery are used while signed out.
  const isLoginRoute = [ROUTES.adminLogin, ROUTES.adminForgotPassword, ROUTES.adminResetPassword].some((p) => p === pathname);
  const backlog = useReviewBacklog(pathname, access === "admin" && !isLoginRoute);
  const reviewCount = backlog.list?.length ?? null;
  const [navOpen, setNavOpen] = useState(false);
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    // Signed out, or signed in without admin rights: both go to the admin login page.
    if ((access === "signed-out" || access === "forbidden") && !isLoginRoute) {
      const next = encodeURIComponent(`${pathname}${search}`);
      const denied = access === "forbidden" ? "&denied=1" : "";
      navigate(`${ROUTES.adminLogin}?next=${next}${denied}`, { replace: true });
    }
  }, [access, isLoginRoute, navigate, pathname, search]);

  // N starts new content; Escape closes the phone drawer.
  useEffect(() => {
    if (access !== "admin" || isLoginRoute) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (e.key === "Escape") setNavOpen(false);
      else if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        navigate(CREATE_TO);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [access, isLoginRoute, navigate]);

  // The login screen renders without the gate or the console chrome.
  if (isLoginRoute) return <>{children}</>;

  // Checking, or redirecting a signed-out / non-admin visitor to the login page.
  if (access !== "admin") return <Loading screen label="Opening the console" />;

  const section = NAV.flatMap((g) => g.items).find((i) => isActive(pathname, i, search));
  const account = <AccountMenu email={email} onReport={() => setReporting(true)} />;
  const bell = <NotificationCentre items={backlog.list} onOpen={backlog.refresh} />;
  const closeNav = () => setNavOpen(false);

  return (
    <div className="admin-console flex min-h-dvh gap-2.5 bg-background-base lg:p-2.5">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      <aside className={cn(PANEL, "sticky top-2.5 hidden h-[calc(100dvh-1.25rem)] lg:flex")}>
        <Sidebar pathname={pathname} search={search} reviewCount={reviewCount} onNavigate={closeNav} />
      </aside>

      {navOpen && (
        <div className="lg:hidden">
          <button type="button" aria-label="Close navigation" onClick={closeNav} className="fixed inset-0 z-30 bg-text-primary/40" />
          <aside className={cn(PANEL, "fixed inset-y-2 left-2 z-40 shadow-lg")}>
            <Sidebar pathname={pathname} search={search} reviewCount={reviewCount} onNavigate={closeNav} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Below desktop width: the drawer button, and the same search, notifications and account. */}
        <div className="flex flex-col gap-2 border-b border-border-divider bg-white px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={navOpen}
              onClick={() => setNavOpen(true)}
              className="grid size-10 place-items-center rounded-lg border border-border-default text-lg text-text-primary"
            >
              <span aria-hidden>☰</span>
            </button>
            <Link to={ROUTES.admin} aria-label="Overview">
              <Logo mark decorative />
            </Link>
            <div className="ml-auto flex items-center gap-2">
              {bell}
              {account}
            </div>
          </div>
          <div className="flex">
            <SearchBox />
          </div>
        </div>
        <Breadcrumbs pathname={pathname} search={search} className="border-b border-border-divider bg-white px-4 py-2 lg:hidden" />

        <header className="sticky top-0 z-20 hidden h-16 items-center gap-3 border-b border-border-divider bg-background-base/95 px-6 backdrop-blur lg:flex">
          <div className="flex min-w-0 flex-1">
            <SearchBox />
          </div>
          <div className="ml-auto flex items-center gap-2">
            {bell}
            {account}
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[1680px] flex-1 px-4 py-6 outline-none lg:px-6">{children}</main>
      </div>
      {reporting && (
        <ReportIssueDialog page={section ? `Admin > ${section.label}` : "Admin"} onClose={() => setReporting(false)} />
      )}
    </div>
  );
}
