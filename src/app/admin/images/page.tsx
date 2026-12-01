import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";

/** The old image screen moved into the Studio. */
export default function Page() {
  redirect(ROUTES.adminStudio);
}
