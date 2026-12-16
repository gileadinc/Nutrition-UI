import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";

/** API logs moved into Debugging as a tab; keep any filters an old link carried. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  params.set("tab", "logs");
  redirect(`${ROUTES.adminDebugging}?${params.toString()}`);
}
