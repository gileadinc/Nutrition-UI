import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";

/** Create now opens inside Content (ForkStudio). */
export default function Page() {
  redirect(`${ROUTES.adminCatalogue}?create=1`);
}
