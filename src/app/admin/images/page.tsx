import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";

/** The old image screen is the Image Studio drawer in Content. */
export default function Page() {
  redirect(`${ROUTES.adminCatalogue}?view=image-studio`);
}
