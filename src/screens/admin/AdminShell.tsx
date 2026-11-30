"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { CenteredShell, StatePanel } from "@/components/Feedback";
import { isAdmin, useSession } from "@/lib/auth";
import { getSession, subscribe } from "@/lib/auth/session";
import { ROUTES } from "@/lib/constants/routes";
import { NavLink, useLocation, useNavigate } from "@/lib/nav";
import { cn } from "@/lib/utils";

const TABS = [
  { to: ROUTES.adminContent, label: "Content management" },
  { to: ROUTES.adminImages, label: "Image generation" },
];

type Access = "checking" | "signed-out" | "forbidden" | "admin";

function readAccess(): Access {
  const session = getSession();
  if (!session.accessToken) return "signed-out";
  return isAdmin(session) ? "admin" : "forbidden";
}

/** Gate and tab bar for /admin. The backend still enforces access on every request. */
export function AdminShell({ children }: { children: ReactNode }) {
  const access = useSyncExternalStore<Access>(subscribe, readAccess, () => "checking");
  const { email } = useSession();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (access === "signed-out") {
      const next = encodeURIComponent(`${pathname}${search}`);
      navigate(`${ROUTES.signin}?next=${next}`, { replace: true });
    }
  }, [access, navigate, pathname, search]);

  if (access === "forbidden") {
    return (
      <CenteredShell>
        <StatePanel
          icon="alert"
          tone="warning"
          title="Admin access needed"
          body="This account isn’t in the admin group. Ask for access, then sign in again."
          primary={{ label: "Go to Home", to: ROUTES.home }}
        />
      </CenteredShell>
    );
  }
  if (access !== "admin") return null;

  return (
    <div className="min-h-dvh bg-brand-cream">
      <header className="border-b border-border-default bg-white px-5 pt-4 md:px-8">
        <div className="mx-auto flex max-w-5xl items-baseline justify-between gap-3">
          <p className="type-display text-xl text-brand-navy">ForkThis admin</p>
          <p className="truncate text-sm text-text-secondary">{email}</p>
        </div>
        <nav aria-label="Admin" className="mx-auto mt-3 flex max-w-5xl gap-6">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                cn(
                  "border-b-2 pb-2 text-sm",
                  isActive
                    ? "border-brand-navy text-brand-navy"
                    : "border-transparent text-text-secondary",
                )
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-6 md:px-8">{children}</main>
    </div>
  );
}
