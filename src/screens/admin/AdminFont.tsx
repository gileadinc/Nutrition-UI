"use client";

import { useEffect } from "react";

/**
 * Points the app's font variable at the admin font while an admin page is open, so dialogs and
 * toasts (rendered into <body>, outside the admin layout) match. Restored when leaving /admin.
 */
export function AdminFont({ family }: { family: string }) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.getPropertyValue("--font-sans");
    root.style.setProperty("--font-sans", family);
    return () => {
      if (previous) root.style.setProperty("--font-sans", previous);
      else root.style.removeProperty("--font-sans");
    };
  }, [family]);
  return null;
}
