import { NextResponse, type NextRequest } from "next/server";

/**
 * First path segment of every real page the app serves. `(app)`'s root layout has a parallel
 * `@modal` slot, which stops `notFound()` in its `[...catchAll]` page from setting the response's
 * HTTP status (a Next.js limitation with parallel routes): the UI still renders the 404 panel, but
 * the status stays 200. Checked here instead, before any of that rendering happens, so a request
 * for an unknown route gets a real 404 (matters for crawlers and `curl`, not just the browser).
 */
const KNOWN_TOP_SEGMENTS = new Set([
  "", // "/"
  "ai",
  "assistant",
  "fast-hacks",
  "guest",
  "hack",
  "home",
  "recipes",
  "search",
  "shopping-list",
  "state",
  "track",
  "you",
  "404",
  "auth",
  "email-verified",
  "data-collection",
  "disclaimer",
  "forgot-password",
  "onboarding",
  "password-reset-success",
  "privacy",
  "questionnaire",
  "reset-link-sent",
  "signin",
  "signup",
  "splash",
  "support",
  "terms",
  "verification-sent",
  "welcome",
  "admin",
]);

export function proxy(request: NextRequest) {
  const segment = request.nextUrl.pathname.split("/")[1] ?? "";
  if (KNOWN_TOP_SEGMENTS.has(segment)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
}

export const config = {
  // Skip Next internals, API routes and anything that looks like a static file (has a dot).
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
