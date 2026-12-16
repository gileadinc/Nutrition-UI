"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { adminApi } from "@/lib/api";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Shell/Logo";
import { isAdmin, useSession } from "@/lib/auth";
import { getSession, subscribe } from "@/lib/auth/session";
import { ROUTES } from "@/lib/constants/routes";
import { Link, useLocation, useNavigate } from "@/lib/nav";
import { signOut } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ReportIssueDialog } from "./ReportIssueDialog";
import { Loading } from "./ui";

/** How many items are waiting in the review queue (re-checked whenever the page changes). */
function useReviewCount(pathname: string, enabled: boolean) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const kinds = ["recipes", "fast-hacks", "restaurants", "menu-items"] as const;
    Promise.all(kinds.map((k) => adminApi.list(k, { limit: 100 })))
      .then((pages) => {
        if (live) setCount(pages.flatMap((p) => p.items).filter((i) => String(i.status ?? "").toUpperCase() === "IN_REVIEW").length);
      })
      .catch(() => live && setCount(null));
    return () => {
      live = false;
    };
  }, [pathname, enabled]);
  return count;
}

type Access = "checking" | "signed-out" | "forbidden" | "admin";

function readAccess(): Access {
  const session = getSession();
  if (!session.accessToken) return "signed-out";
  return isAdmin(session) ? "admin" : "forbidden";
}

interface NavItem {
  label: string;
  icon: IconName;
  /** Omitted = not built yet; shown disabled with a "Soon" tag. */
  to?: string;
}

const NAV: { heading: string; items: NavItem[] }[] = [
  {
    heading: "Analyse",
    items: [
      { label: "Overview", icon: "home", to: ROUTES.admin },
      { label: "People", icon: "person", to: ROUTES.adminPeople },
      { label: "Traffic", icon: "chartIncrease", to: ROUTES.adminTraffic },
      { label: "Content", icon: "chartBar", to: ROUTES.adminContent },
      { label: "API monitoring", icon: "activity", to: ROUTES.adminMonitoring },
      { label: "API logs", icon: "database", to: ROUTES.adminLogs },
    ],
  },
  {
    heading: "Manage",
    items: [
      { label: "Catalogue", icon: "folder", to: ROUTES.adminCatalogue },
      { label: "Studio", icon: "sparkles", to: ROUTES.adminStudio },
      { label: "Review", icon: "task", to: ROUTES.adminReview },
      { label: "Support", icon: "flag", to: ROUTES.adminSupport },
      { label: "Settings", icon: "settingsGear", to: ROUTES.adminSettings },
    ],
  },
];

interface QuickAction {
  label: string;
  icon: IconName;
  to?: string;
}

const QUICK_ADD: QuickAction[] = [
  { label: "New recipe", icon: "chefHat", to: ROUTES.adminCatalogueNew("recipes") },
  { label: "New fast hack", icon: "bolt", to: ROUTES.adminCatalogueNew("fast-hacks") },
  { label: "Generate image", icon: "sparkles", to: ROUTES.adminStudio },
  { label: "Bulk import", icon: "folderAdd" },
];

const isActive = (pathname: string, to: string) =>
  to === ROUTES.admin ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);

function SideNav({ pathname, reviewCount }: { pathname: string; reviewCount: number | null }) {
  return (
    <nav aria-label="Admin" className="flex flex-col gap-5">
      {NAV.map((group) => (
        <div key={group.heading}>
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-accent-ink">
            {group.heading}
          </p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = item.to ? isActive(pathname, item.to) : false;
              const body = (
                <>
                  <Icon name={item.icon} size={16} className={active ? "text-accent" : undefined} />
                  <span className="flex-1">{item.label}</span>
                  {item.to === ROUTES.adminReview && !!reviewCount && (
                    <span className="grid min-w-5 place-items-center rounded-full bg-navy-soft px-1.5 text-[10px] font-semibold text-text-primary">
                      {reviewCount}
                    </span>
                  )}
                  {!item.to && (
                    <span className="text-[10px] text-text-neutral-400">Soon</span>
                  )}
                </>
              );
              const cls = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px]";
              return (
                <li key={item.label}>
                  {item.to ? (
                    <Link
                      to={item.to}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        cls,
                        // Orange icon, dark-orange label, no plate or bar (matches the consumer rail).
                        active
                          ? "font-semibold text-accent-ink"
                          : "text-text-primary hover:bg-navy-soft",
                      )}
                    >
                      {body}
                    </Link>
                  ) : (
                    <span aria-disabled="true" className={cn(cls, "cursor-default text-text-secondary")}>
                      {body}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function QuickAddTiles() {
  return (
    <div>
      <p className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-wider text-accent-ink">
        Quick add
      </p>
      <div className="grid grid-cols-2 gap-2">
        {QUICK_ADD.map((a) => {
          const body = (
            <>
              <Icon name={a.icon} size={16} className="text-text-secondary" />
              <span className="mt-3 block text-[11px] font-medium leading-tight">{a.label}</span>
            </>
          );
          const cls = "flex min-h-[68px] flex-col rounded-xl bg-navy-soft p-2.5 text-text-primary";
          return a.to ? (
            <Link key={a.label} to={a.to} className={cn(cls, "hover:bg-navy-100")}>
              {body}
            </Link>
          ) : (
            <span key={a.label} aria-disabled="true" title="Coming soon" className={cn(cls, "opacity-60")}>
              {body}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** "Quick add" button with a small menu; also opens on the N key. */
function QuickAddMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (e.key === "Escape") setOpen(false);
      else if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-full items-center gap-2 rounded-xl bg-primary px-3 text-[13px] type-button text-white hover:bg-primary-hover"
      >
        <Icon name="plusSign" size={14} />
        <span className="flex-1 text-left">Quick add</span>
        <kbd className="rounded bg-white/15 px-1.5 text-[10px] font-sans">N</kbd>
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute inset-x-0 top-11 z-20 rounded-xl border border-border-default bg-white p-1 shadow-lg"
        >
          {QUICK_ADD.filter((a) => a.to).map((a) => (
            <li key={a.label} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  navigate(a.to!);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-text-primary hover:bg-navy-soft"
              >
                <Icon name={a.icon} size={15} className="text-text-secondary" />
                {a.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AccountMenu({ email }: { email: string | null }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const name = email ?? "Admin";
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${name}`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 max-w-[220px] items-center gap-2 rounded-full border border-border-default bg-white px-1.5 text-[13px] text-text-primary sm:pr-3"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy-soft text-brand-navy">
          <Icon name="person" size={14} />
        </span>
        <span className="hidden truncate sm:inline">{name}</span>
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute right-0 top-11 z-20 w-44 rounded-xl border border-border-default bg-white p-1 shadow-lg"
        >
          <li role="none">
            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                setOpen(false);
                await signOut();
                navigate(ROUTES.adminLogin, { replace: true });
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-text-primary hover:bg-navy-soft"
            >
              <Icon name="logout" size={15} className="text-text-secondary" />
              Sign out
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}

/** "Report an issue", from any admin page, with that page filled in. */
function ReportButton() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const section = NAV.flatMap((g) => g.items).find((i) => i.to && isActive(pathname, i.to));
  return (
    <>
      <button
        type="button"
        aria-label="Report an issue"
        onClick={() => setOpen(true)}
        className="flex h-9 items-center gap-1.5 rounded-full border border-border-default bg-white px-2.5 text-[13px] text-brand-navy hover:bg-navy-soft lg:px-3"
      >
        <Icon name="flag" size={15} />
        <span className="hidden lg:inline">Report an issue</span>
      </button>
      {open && <ReportIssueDialog page={section ? `Admin > ${section.label}` : "Admin"} onClose={() => setOpen(false)} />}
    </>
  );
}

function TopBar({ email, reviewCount }: { email: string | null; reviewCount: number | null }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  return (
    <header className="flex items-center gap-3 border-b border-border-default bg-white px-4 py-3 md:px-6">
      <Link to={ROUTES.admin} className="md:hidden" aria-label="Overview">
        <Logo mark decorative />
      </Link>
      <form
        role="search"
        className="flex h-9 min-w-0 max-w-sm flex-1 items-center gap-2 rounded-full border border-border-default bg-brand-cream px-3 text-text-secondary focus-within:border-focus"
        onSubmit={(e) => {
          e.preventDefault();
          const term = q.trim();
          navigate(term ? `${ROUTES.adminCatalogue}?q=${encodeURIComponent(term)}` : ROUTES.adminCatalogue);
        }}
      >
        <Icon name="search" size={15} />
        <input
          type="search"
          aria-label="Search the catalogue"
          placeholder="Find a recipe, fast hack or restaurant"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-text-primary outline-none placeholder:text-text-secondary"
        />
      </form>
      <div className="ml-auto">
        <div className="flex items-center gap-2">
          <ReportButton />
          <Link
            to={ROUTES.adminReview}
            aria-label={reviewCount ? `Review queue, ${reviewCount} waiting` : "Review queue"}
            className="relative grid size-9 place-items-center rounded-full border border-border-default bg-white text-brand-navy hover:bg-navy-soft"
          >
            <Icon name="task" size={16} />
            {!!reviewCount && (
              <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-semibold text-white">
                {reviewCount}
              </span>
            )}
          </Link>
          <AccountMenu email={email} />
        </div>
      </div>
    </header>
  );
}

/** Gate, sidebar and top bar for /admin. The backend still enforces access on every request. */
export function AdminShell({ children }: { children: ReactNode }) {
  const access = useSyncExternalStore<Access>(subscribe, readAccess, () => "checking");
  const { email } = useSession();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const isLoginRoute = pathname === ROUTES.adminLogin;
  const reviewCount = useReviewCount(pathname, access === "admin" && !isLoginRoute);

  useEffect(() => {
    // Signed out, or signed in without admin rights: both go to the admin login page.
    if ((access === "signed-out" || access === "forbidden") && !isLoginRoute) {
      const next = encodeURIComponent(`${pathname}${search}`);
      const denied = access === "forbidden" ? "&denied=1" : "";
      navigate(`${ROUTES.adminLogin}?next=${next}${denied}`, { replace: true });
    }
  }, [access, isLoginRoute, navigate, pathname, search]);

  // The login screen renders without the gate or the console chrome.
  if (isLoginRoute) return <>{children}</>;

  // Checking, or redirecting a signed-out / non-admin visitor to the login page.
  if (access !== "admin") return <Loading screen label="Opening the console" />;

  return (
    <div className="admin-console flex min-h-dvh bg-brand-cream">
      <aside className="sticky top-0 hidden h-dvh w-[200px] shrink-0 flex-col gap-5 overflow-y-auto border-r border-border-default bg-white p-3 md:flex">
        <Link to={ROUTES.admin} className="px-1 pt-1">
          <Logo />
        </Link>
        <QuickAddMenu />
        <SideNav pathname={pathname} reviewCount={reviewCount} />
        <div className="mt-auto">
          <QuickAddTiles />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar email={email} reviewCount={reviewCount} />
        {/* Phone: the sidebar's live links as a scrolling row. */}
        <nav
          aria-label="Admin sections"
          className="flex gap-2 overflow-x-auto border-b border-border-default bg-white px-4 py-2 md:hidden"
        >
          {NAV.flatMap((g) => g.items)
            .filter((i) => i.to)
            .map((i) => (
              <Link
                key={i.label}
                to={i.to!}
                aria-current={isActive(pathname, i.to!) ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1.5 text-[13px]",
                  isActive(pathname, i.to!)
                    ? "bg-accent-soft font-medium text-accent-ink"
                    : "text-text-primary",
                )}
              >
                {i.label}
              </Link>
            ))}
        </nav>
        <main className="w-full max-w-[1920px] flex-1 px-4 py-6 md:px-6">{children}</main>
      </div>
    </div>
  );
}
