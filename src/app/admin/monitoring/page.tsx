import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants/routes";

/** API monitoring moved into Debugging as a tab. */
export default function Page() {
  redirect(`${ROUTES.adminDebugging}?tab=monitoring`);
}
