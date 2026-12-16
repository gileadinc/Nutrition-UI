import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import type { CSSProperties, ReactNode } from "react";
import { AdminFont } from "@/screens/admin/AdminFont";
import { AdminShell } from "@/screens/admin/AdminShell";

export const metadata: Metadata = {
  title: { default: "ForkThis admin", template: "%s · ForkThis admin" },
  robots: { index: false, follow: false },
};

// The admin console is set in Poppins (the rest of the app uses Inter).
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["200", "300", "400", "500", "600", "700", "800"],
  display: "swap",
});

export default function AdminLayout({ children }: { children: ReactNode }) {
  const family = poppins.style.fontFamily;
  return (
    // The variable covers the page from the first paint; AdminFont extends it to dialogs and toasts,
    // which render outside this wrapper.
    <div style={{ "--font-sans": family, fontFamily: "var(--font-sans)" } as CSSProperties}>
      <AdminFont family={family} />
      <AdminShell>{children}</AdminShell>
    </div>
  );
}
