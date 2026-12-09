import { isAdmin } from "./claims";
import { getSession } from "./session";

/**
 * Where to send someone right after they sign in. Admins land on the admin dashboard, everyone else
 * in the app; a `next` target is honoured only if it belongs to that area, so a regular user can't be
 * bounced into `/admin` (and an admin isn't dropped on a consumer page).
 */
export function postSignInPath(next: string | null): string {
  const admin = isAdmin(getSession());
  const inAdmin = !!next && (next === "/admin" || next.startsWith("/admin/"));
  if (admin) return inAdmin ? (next as string) : "/admin";
  return next && !inAdmin ? next : "/home";
}
