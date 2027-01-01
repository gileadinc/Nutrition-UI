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
import { ApiModelsModal } from "./studio/ApiModelsModal";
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
  /** A submenu. The item itself then only opens and closes it. */
  children?: SubItem[];
}

interface SubItem {
  label: string;
  /** Omitted for API keys, which opens a dialog over the current page. */
  to?: string;
  isActive?: (pathname: string, query: URLSearchParams) => boolean;
}

const NAV: { heading: string; items: NavItem[] }[] = [
  {
    heading: "Analyse",
    items: [
      { label: "Overview", icon: "adminOverview", to: ROUTES.admin },
      { label: "People", icon: "adminPeople", to: ROUTES.adminPeople },
      { label: "Content analytics", icon: "adminAnalytics", to: ROUTES.adminContent },
      { label: "Feedback", icon: "shareEmail", to: "/admin/feedback" },
      {
        label: "System",
        icon: "activity",
        to: ROUTES.adminDebugging,
        children: [
          {
            label: "Debugging",
            to: ROUTES.adminDebugging,
            isActive: (p) => [ROUTES.adminDebugging, ROUTES.adminTraffic, ROUTES.adminMonitoring, ROUTES.adminLogs].some((to) => within(p, to)),
          },
          {
            label: "Allergens & steps",
            to: `${ROUTES.adminCatalogue}?view=checks`,
            isActive: (p, q) => p === ROUTES.adminCatalogue && q.get("view") === "checks",
          },
          {
            label: "Restaurants & menu items",
            to: `${ROUTES.adminCatalogue}?type=restaurants`,
            isActive: (p, q) =>
              (p === ROUTES.adminCatalogue && ["restaurants", "menu-items"].includes(q.get("type") ?? "")) ||
              ["restaurants", "menu-items"].some((kind) => within(p, `${ROUTES.adminCatalogue}/${kind}`)),
          },
          { label: "API keys" },
        ],
      },
    ],
  },
  {
    heading: "Manage",
    items: [
      {
        label: "Content",
        icon: "adminContent",
        to: ROUTES.adminCatalogue,
        also: [ROUTES.adminStudio, ROUTES.adminCreate, ROUTES.adminImport, "/admin/images", ROUTES.adminReview],
      },
      { label: "Support", icon: "adminSupport", to: ROUTES.adminSupport },
      { label: "Settings", icon: "adminSettings", to: ROUTES.adminSettings },
    ],
  },
];

/** Where "Create content" and the N shortcut go: ForkStudio opens its create flow. */
const CREATE_TO = `${ROUTES.adminCatalogue}?create=1`;

const within = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`);

const activeChild = (pathname: string, search: string, item: NavItem) =>
  item.children?.find((c) => c.isActive?.(pathname, new URLSearchParams(search)));

function isActive(pathname: string, search: string, item: NavItem): boolean {
  if (item.children) return !!activeChild(pathname, search, item);
  if (item.to === ROUTES.admin) return pathname === item.to;
  // Some System pages share Content's path; they light System instead.
  if (NAV.some((g) => g.items.some((i) => activeChild(pathname, search, i)))) return false;
  return [item.to, ...(item.also ?? [])].some((p) => within(pathname, p));
}

const EYEBROW = "px-3 pb-1 text-[11px] font-semibold text-text-secondary";

/** Whether the desktop rail is narrowed to icons, remembered on this device. */
const RAIL_KEY = "forkthis_admin_rail";
const railListeners = new Set<() => void>();
const subscribeRail = (cb: () => void) => {
  railListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    railListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const readRail = () => {
  try {
    return localStorage.getItem(RAIL_KEY) === "collapsed";
  } catch {
    return false;
  }
};
function useRailCollapsed(): [boolean, () => void] {
  const collapsed = useSyncExternalStore(subscribeRail, readRail, () => false);
  const toggle = () => {
    try {
      localStorage.setItem(RAIL_KEY, collapsed ? "expanded" : "collapsed");
    } catch {
      /* storage unavailable: the rail stays as it is */
    }
    railListeners.forEach((l) => l());
  };
  return [collapsed, toggle];
}

/** Hover and focus handlers that name an icon-only control. */
type TipProps = (label: string) => Partial<Record<"onPointerEnter" | "onFocus" | "onPointerLeave" | "onBlur", (e: { currentTarget: HTMLElement }) => void>>;
const NO_TIP: TipProps = () => ({});

function SideNav({
  pathname,
  reviewCount,
  onNavigate,
  collapsed,
  tip,
  search,
  onExpand,
  onApiKeys,
}: {
  pathname: string;
  search: string;
  reviewCount: number | null;
  onNavigate: () => void;
  collapsed: boolean;
  tip: TipProps;
  onExpand?: () => void;
  onApiKeys: () => void;
}) {
  // Null until clicked: a submenu starts open when one of its pages is showing.
  const [opened, setOpened] = useState<boolean | null>(null);
  return (
    <nav aria-label="Admin" className="flex flex-1 flex-col gap-4 px-3 pb-3">
      {NAV.map((group, index) => (
        <div key={group.heading} className={cn(collapsed && index > 0 && "border-t border-border-divider pt-4")}>
          <p className={collapsed ? "sr-only" : EYEBROW}>{group.heading}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, search, item);
              if (item.children) {
                const open = !collapsed && (opened ?? active);
                const current = activeChild(pathname, search, item);
                const sub = "flex min-h-9 w-full items-center rounded-full px-3 text-left text-[13px]";
                const idle = "font-medium text-text-secondary hover:bg-navy-soft hover:text-text-primary";
                return (
                  <li key={item.label}>
                    <button
                      type="button"
                      aria-expanded={open}
                      {...tip(item.label)}
                      onClick={() => {
                        // The narrow rail has no room for a submenu, so widen it first.
                        if (collapsed) onExpand?.();
                        setOpened(collapsed ? true : !open);
                      }}
                      className={cn(
                        "flex h-10 w-full items-center gap-3 rounded-full px-3 text-left text-[13px]",
                        collapsed && "justify-center px-0",
                        active ? "font-semibold text-accent-ink" : idle,
                      )}
                    >
                      <Icon name={item.icon} size={18} className={active ? "text-accent" : undefined} />
                      <span className={collapsed ? "sr-only" : "flex-1"}>{item.label}</span>
                      {!collapsed && <Icon name={open ? "arrowUpSmall" : "chevronDown"} size={14} />}
                    </button>
                    {open && (
                      <ul aria-label={`${item.label} pages`} className="mb-1 ml-[21px] mt-0.5 flex flex-col gap-0.5 border-l border-border-default pl-2">
                        {item.children.map((child) => (
                          <li key={child.label}>
                            {child.to ? (
                              <Link
                                to={child.to}
                                onClick={onNavigate}
                                aria-current={child === current ? "page" : undefined}
                                className={cn(sub, child === current ? "font-semibold text-accent-ink" : idle)}
                              >
                                {child.label}
                              </Link>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  onNavigate();
                                  onApiKeys();
                                }}
                                className={cn(sub, idle)}
                              >
                                {child.label}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              }
              return (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    {...tip(item.label)}
                    className={cn(
                      "relative flex h-10 items-center gap-3 rounded-full px-3 text-[13px]",
                      collapsed && "justify-center px-0",
                      // Orange icon, dark-orange label, no plate or bar (matches the consumer rail).
                      active
                        ? "font-semibold text-accent-ink"
                        : "font-medium text-text-secondary hover:bg-navy-soft hover:text-text-primary",
                    )}
                  >
                    <Icon name={item.icon} size={18} className={active ? "text-accent" : undefined} />
                    <span className={collapsed ? "sr-only" : "flex-1"}>{item.label}</span>
                    {item.to === ROUTES.adminCatalogue && !!reviewCount && (
                      <span className={cn("grid min-w-5 place-items-center rounded-full bg-navy-soft px-1.5 text-[10px] font-semibold text-text-primary", collapsed && "absolute -right-1 -top-1")}>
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

/** Logo, "Create content", and the sections. Desktop rail and phone drawer alike. */
function Sidebar({
  pathname,
  reviewCount,
  onNavigate,
  collapsed = false,
  onToggle,
  tip = NO_TIP,
  search,
  onApiKeys,
}: {
  search: string;
  onApiKeys: () => void;
  pathname: string;
  reviewCount: number | null;
  onNavigate: () => void;
  collapsed?: boolean;
  /** Desktop only: the phone drawer has no collapse button. */
  onToggle?: () => void;
  tip?: TipProps;
}) {
  const toggleLabel = collapsed ? "Expand navigation" : "Collapse navigation";
  return (
    <>
      <div className={cn("mb-1 flex min-h-[72px] items-center gap-2 px-4 pb-2 pt-3", collapsed ? "justify-center px-0" : "justify-between")}>
        {!collapsed && (
          <Link to={ROUTES.admin} onClick={onNavigate} aria-label="ForkThis home" className="flex">
            <Logo />
          </Link>
        )}
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            aria-label={toggleLabel}
            {...tip(toggleLabel)}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-text-secondary hover:bg-navy-soft hover:text-text-primary focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon name={collapsed ? "panelOpen" : "panelClose"} size={19} />
          </button>
        )}
      </div>
      <Link
        to={CREATE_TO}
        onClick={onNavigate}
        {...tip("Create content")}
        className={cn(
          "mx-3 mb-5 flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl bg-primary pl-2 pr-4 text-sm font-semibold text-white hover:bg-primary-hover",
          collapsed && "justify-center px-0",
        )}
      >
        <span aria-hidden className="grid size-7 place-items-center rounded-lg bg-white/15">
          <Icon name="sparkles" size={16} />
        </span>
        <span className={collapsed ? "sr-only" : undefined}>Create content</span>
      </Link>
      <SideNav pathname={pathname} reviewCount={reviewCount} onNavigate={onNavigate} collapsed={collapsed} tip={tip} search={search} onExpand={onToggle} onApiKeys={onApiKeys} />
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
      className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-border-default bg-white px-4 text-text-secondary focus-within:border-focus md:max-w-md"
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
  const [collapsed, toggleRail] = useRailCollapsed();
  const [hint, setHint] = useState<{ label: string; left: number; top: number } | null>(null);
  const [reporting, setReporting] = useState(false);
  const [apiKeys, setApiKeys] = useState(false);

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

  const section = NAV.flatMap((g) => g.items).find((i) => isActive(pathname, search, i));
  const account = <AccountMenu email={email} onReport={() => setReporting(true)} />;
  const bell = <NotificationCentre items={backlog.list} onOpen={backlog.refresh} />;
  const closeNav = () => setNavOpen(false);
  const showHint = (label: string) => (e: { currentTarget: HTMLElement }) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHint({ label, left: box.right + 9, top: box.top + box.height / 2 });
  };
  const hideHint = () => setHint(null);
  const tip: TipProps = collapsed
    ? (label) => ({ onPointerEnter: showHint(label), onFocus: showHint(label), onPointerLeave: hideHint, onBlur: hideHint })
    : NO_TIP;

  return (
    <div className="admin-console flex min-h-dvh gap-2.5 bg-background-base lg:p-2.5">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      <aside className={cn(PANEL, "sticky top-2.5 hidden h-[calc(100dvh-1.25rem)] lg:flex", collapsed && "w-[68px] overflow-x-hidden")}>
        <Sidebar
          pathname={pathname}
          reviewCount={reviewCount}
          onNavigate={closeNav}
          collapsed={collapsed}
          search={search}
          onApiKeys={() => setApiKeys(true)}
          onToggle={() => {
            hideHint();
            toggleRail();
          }}
          tip={tip}
        />
      </aside>
      {collapsed && hint && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white shadow-lg"
          style={{ left: hint.left, top: hint.top }}
        >
          {hint.label}
        </div>
      )}

      {navOpen && (
        <div className="lg:hidden">
          <button type="button" aria-label="Close navigation" onClick={closeNav} className="fixed inset-0 z-30 bg-text-primary/40" />
          <aside className={cn(PANEL, "fixed inset-y-2 left-2 z-40 shadow-lg")}>
            <Sidebar pathname={pathname} search={search} reviewCount={reviewCount} onNavigate={closeNav} onApiKeys={() => setApiKeys(true)} />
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
            <Link to={ROUTES.admin} aria-label="Overview" className="flex items-center">
              <Logo mark decorative />
              <span className="ml-1 rounded-full bg-navy-soft px-2 py-0.5 text-[11px] font-semibold text-brand-navy">Admin</span>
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
          <Breadcrumbs pathname={pathname} search={search} className="hidden min-w-0 xl:block xl:max-w-[360px]" />
          <div className="ml-auto flex min-w-0 flex-1 justify-end">
            <SearchBox />
          </div>
          {bell}
          {account}
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[1680px] flex-1 px-4 py-6 outline-none lg:px-6">{children}</main>
      </div>
      {apiKeys && <ApiModelsModal onClose={() => setApiKeys(false)} />}
      {reporting && (
        <ReportIssueDialog page={section ? `Admin > ${section.label}` : "Admin"} onClose={() => setReporting(false)} />
      )}
    </div>
  );
}
