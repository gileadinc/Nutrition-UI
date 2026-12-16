import { notFound } from "next/navigation";

/**
 * The 404 page at a stable URL. Unknown routes are redirected here (see `[...catchAll]`), and
 * `notFound()` renders `app/not-found.tsx` (metadata included) with an HTTP 404 status.
 */
export default function NotFoundPage() {
  notFound();
}
