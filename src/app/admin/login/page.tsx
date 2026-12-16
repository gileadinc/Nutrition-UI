import type { Metadata } from "next";
import { AdminLoginScreen } from "@/screens/admin/AdminLogin";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return <AdminLoginScreen />;
}
