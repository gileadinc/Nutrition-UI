"use client";

import { useEffect, useRef } from "react";
import { loadRecaptcha, siteKeyFor } from "@/lib/recaptcha";

/** `off`: there is no checkbox (no key for this host, or Google couldn't be reached). */
export type RecaptchaStatus = "off" | "loading" | "ready";

/** How long to wait for Google before letting the form be sent without the check. */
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
  const callbacks = useRef({ onToken, onStatus });
  useEffect(() => {
    callbacks.current = { onToken, onStatus };
  });

  useEffect(() => {
    const siteKey = siteKeyFor(window.location.hostname);
    const container = host.current;
    if (!siteKey || !container) return;
    let cancelled = false;
    callbacks.current.onStatus("loading");
    const timer = setTimeout(() => callbacks.current.onStatus("off"), TIMEOUT_MS);

    void loadRecaptcha().then((grecaptcha) => {
      if (cancelled) return;
      clearTimeout(timer);
      if (!grecaptcha) return callbacks.current.onStatus("off");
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
        callbacks.current.onStatus("ready");
      } catch {
        callbacks.current.onStatus("off");
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      widget.current = null;
      container.replaceChildren();
    };
  }, []);

  useEffect(() => {
    if (resetSignal && widget.current !== null) window.grecaptcha?.reset(widget.current);
  }, [resetSignal]);

  return <div ref={host} />;
}
