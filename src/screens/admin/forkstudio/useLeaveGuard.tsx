"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/Collections";
import { useNavigate } from "@/lib/nav";
import { Button } from "../primitives";

/** The in-app link that would leave a page with unsaved work. */
export function internalHref(anchor: HTMLAnchorElement | null, from: Location): string | null {
  if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return null;
  const raw = anchor.getAttribute("href");
  if (!raw || raw.startsWith("#") || /^(mailto|tel):/i.test(raw)) return null;
  const url = new URL(raw, from.href);
  if (url.origin !== from.origin) return null;
  if (url.pathname === from.pathname && url.search === from.search) return null;
  return url.pathname + url.search + url.hash;
}

/**
 * Stops a click on any in-app link while `dirty`, and asks first. (The browser's own "leave this
 * page?" prompt covers closing the tab or reloading.) Render <LeaveDialog> with what this returns.
 */
export function useLeaveGuard(dirty: boolean) {
  const navigate = useNavigate();
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = (e.target as Element | null)?.closest?.("a");
      const to = internalHref(target as HTMLAnchorElement | null, window.location);
      if (!to) return;
      e.preventDefault();
      e.stopPropagation();
      setHref(to);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  return {
    pending: href,
    stay: () => setHref(null),
    leave: () => {
      const to = href;
      setHref(null);
      if (to) navigate(to);
    },
  };
}

export function LeaveDialog({
  guard,
  onSave,
  saving,
}: {
  guard: ReturnType<typeof useLeaveGuard>;
  /** Saves what there is as a draft; resolves true when it worked. Omit when nothing can be saved yet. */
  onSave?: () => Promise<boolean>;
  saving?: boolean;
}) {
  if (!guard.pending) return null;
  return (
    <Dialog title="Leave without saving?" role="alertdialog" onClose={guard.stay} className="max-w-md">
      <p className="text-sm text-text-secondary">You have changes that are not saved yet.</p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={guard.stay}>
          Stay
        </Button>
        <Button variant="danger" onClick={guard.leave}>
          Leave without saving
        </Button>
        {onSave && (
          <Button
            loading={saving}
            onClick={async () => {
              if (await onSave()) guard.leave();
            }}
          >
            Save draft and leave
          </Button>
        )}
      </div>
    </Dialog>
  );
}
