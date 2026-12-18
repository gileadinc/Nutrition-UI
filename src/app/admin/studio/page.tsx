import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";

type Search = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * The Studio is now the Image Studio and Library drawers in Content. `?tab=library` opens the
 * library; `?for=<kind>:<id>` opens the Image Studio for that card; anything else opens the Image Studio.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const query = new URLSearchParams({ view: first(params.tab) === "library" ? "library" : "image-studio" });
  const target = first(params.for);
  if (target && query.get("view") === "image-studio") query.set("for", target);
  redirect(`${ROUTES.adminCatalogue}?${query}`);
}
