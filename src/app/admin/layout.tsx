import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/screens/admin/AdminShell";

export const metadata: Metadata = {
  title: "ForkThis admin",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
