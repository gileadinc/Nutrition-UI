import { notFound } from "next/navigation";

/**
 * Catches any URL that matches no page under `(app)` (or `(public)`, which has no catch-all of its
 * own). Without this, Next renders `(app)/layout.tsx` with an unmatched `children` segment and a
 * 200 status; `AppLayout` then redirects client-side to `/404`, so a crawler or `curl` never sees a
 * real 404. `notFound()` renders `app/not-found.tsx` here, with the correct HTTP status.
 */
export default function CatchAll() {
  notFound();
}
