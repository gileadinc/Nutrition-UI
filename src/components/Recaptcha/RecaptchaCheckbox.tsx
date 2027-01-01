"use client";

import { useEffect, useRef, useState } from "react";
import { loadRecaptcha, siteKeyFor } from "@/lib/recaptcha";

/** `off`: no key for this host, so no checkbox. `failed`: there should be one but Google didn't load. */
export type RecaptchaStatus = "off" | "loading" | "ready" | "failed";

/** How long to wait for Google before offering to try again. */
const TIMEOUT_MS = 10000;
/** The normal widget's width; narrower containers get the compact one. */
const NORMAL_WIDTH = 304;

/** The "I'm not a robot" checkbox. Change `resetSignal` to clear it after its token has been used. */
export function RecaptchaCheckbox({
  onToken,
  onStatus,
  resetSignal = 0,
}: {
  onToken: (token: string | undefined) => void;
  onStatus: (status: RecaptchaStatus) => void;
  resetSignal?: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const widget = useRef<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const callbacks = useRef({ onToken, onStatus });
  useEffect(() => {
    callbacks.current = { onToken, onStatus };
  });

  useEffect(() => {
    const siteKey = siteKeyFor(window.location.hostname);
    const container = host.current;
    if (!siteKey || !container) return;
    let cancelled = false;
    const report = (status: RecaptchaStatus) => {
      setFailed(status === "failed");
      callbacks.current.onStatus(status);
    };
    report("loading");
    const timer = setTimeout(() => report("failed"), TIMEOUT_MS);

    void loadRecaptcha().then((grecaptcha) => {
      if (cancelled) return;
      clearTimeout(timer);
      if (!grecaptcha) return report("failed");
      // Google can't render twice into one element, so each mount gets its own.
      const slot = container.appendChild(document.createElement("div"));
      try {
        widget.current = grecaptcha.render(slot, {
          sitekey: siteKey,
          size: container.clientWidth && container.clientWidth < NORMAL_WIDTH ? "compact" : "normal",
          callback: (token) => callbacks.current.onToken(token),
          "expired-callback": () => callbacks.current.onToken(undefined),
          "error-callback": () => callbacks.current.onToken(undefined),
        });
        report("ready");
      } catch {
        report("failed");
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      widget.current = null;
      container.replaceChildren();
    };
  }, [retry]);

  useEffect(() => {
    if (resetSignal && widget.current !== null) window.grecaptcha?.reset(widget.current);
  }, [resetSignal]);

  return (
    <div>
      <div ref={host} />
      {failed && (
        <p role="alert" className="text-sm type-meta text-error-ink">
          The “I’m not a robot” check didn’t load.{" "}
          <button
            type="button"
            onClick={() => setRetry((n) => n + 1)}
            className="underline underline-offset-2"
          >
            Try again
          </button>
        </p>
      )}
    </div>
  );
}
