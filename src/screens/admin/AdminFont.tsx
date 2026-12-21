"use client";

import { useEffect } from "react";

/**
 * Points the app's font variable at the admin font and turns on the admin palette (`html.admin-active`)
 * while an admin page is open, so dialogs and toasts (rendered into <body>, outside the admin layout) match. Restored when leaving /admin.
 */
export function AdminFont({ family }: { family: string }) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.getPropertyValue("--font-sans");
    root.style.setProperty("--font-sans", family);
    root.classList.add("admin-active");
    return () => {
      root.classList.remove("admin-active");
      if (previous) root.style.setProperty("--font-sans", previous);
      else root.style.removeProperty("--font-sans");
    };
  }, [family]);
  return null;
}
