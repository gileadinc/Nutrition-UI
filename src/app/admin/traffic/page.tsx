import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";

/** Traffic moved into Debugging as a tab. */
export default function Page() {
  redirect(ROUTES.adminDebugging);
}
