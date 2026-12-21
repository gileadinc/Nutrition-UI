import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";

/** Bulk import is the Bulk upload drawer in Content. */
export default function Page() {
  redirect(`${ROUTES.adminCatalogue}?view=bulk`);
}
