import type { FullConfig } from "@playwright/test";

/** Stop early if the target is not ForkThis!, e.g. another project's dev server on the same port. */
export default async function checkTarget(config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL!;
  const res = await fetch(new URL("/welcome", baseURL));
  const html = await res.text();
  if (!res.ok || !html.includes("ForkThis"))
    throw new Error(`${baseURL} is not serving ForkThis! (GET /welcome returned ${res.status}).`);
}
