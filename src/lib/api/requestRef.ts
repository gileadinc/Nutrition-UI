/**
 * Every API response carries an `X-Request-Id`. A failed one is shown in the error message and kept here,
 * so a support ticket can quote it. Developers look it up on the admin's API logs page.
 */
const KEY = "forkthis.lastFailedRequestId";

export function noteFailedRequest(id: string) {
  try {
    window.sessionStorage.setItem(KEY, id);
  } catch {
    /* storage blocked or server render: the message still shows the reference */
  }
}

export function lastFailedRequestId(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** "Something went wrong." -> "Something went wrong. Reference: 0193c1e2-…" */
export function withReference(message: string, requestId: string | undefined): string {
  if (!requestId) return message;
  const text = message.trimEnd();
  return `${text}${/[.!?…]$/.test(text) ? "" : "."} Reference: ${requestId}`;
}
