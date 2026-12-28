"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { SecondaryButton } from "@/components/Button";
import {
  ALERT_CHANGE,
  browserAlertStatus,
  browserAlertsOptedIn,
  disableBrowserAlerts,
  dispatchBrowserAlert,
  enableBrowserAlerts,
} from "@/lib/store/medicationAlerts";
import { useAppSession } from "@/lib/store";
import { cn } from "@/lib/utils";

function subscribe(onChange: () => void) {
  const events = ["focus", "storage", ALERT_CHANGE];
  events.forEach((e) => window.addEventListener(e, onChange));
  return () => events.forEach((e) => window.removeEventListener(e, onChange));
}

/** While a signed-in tab is open, check for a dose that just became due. */
export function useMedicationAlerts() {
  const { isSignedIn } = useAppSession();
  useEffect(() => {
    if (!isSignedIn) return;
    const check = () => void dispatchBrowserAlert();
    const interval = window.setInterval(check, 60_000);
    window.addEventListener("focus", check);
    window.addEventListener(ALERT_CHANGE, check);
    check();
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", check);
      window.removeEventListener(ALERT_CHANGE, check);
    };
  }, [isSignedIn]);
}

export function MedicationAlertSettings({ className }: { className?: string }) {
  const { isSignedIn } = useAppSession();
  const status = useSyncExternalStore(subscribe, browserAlertStatus, () => "disabled" as const);
  const optedIn = useSyncExternalStore(subscribe, browserAlertsOptedIn, () => false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const change = async () => {
    if (busy || !isSignedIn) return;
    setBusy(true);
    setMessage("");
    const turningOff = optedIn;
    const ok = await (turningOff ? disableBrowserAlerts() : enableBrowserAlerts());
    setBusy(false);
    if (ok) setMessage(turningOff ? "Browser alerts turned off." : "Browser alerts turned on.");
    else if (browserAlertStatus() === "blocked") setMessage("Browser permission was denied.");
    else
      setMessage(
        turningOff
          ? "We were unable to turn off alerts here. You can block them in your browser settings."
          : "We were unable to set up browser alerts.",
      );
  };

  let note =
    "Alerts work only while ForkThis! is open. They never show medication names or doses.";
  if (!isSignedIn) note = "Sign in to turn on browser alerts on this device.";
  else if (status === "unavailable")
    note =
      "Browser alerts aren’t available here. You’ll still see due doses in ForkThis Notifications.";
  else if (status === "blocked")
    note =
      "Your browser is blocking alerts. To enable them, change this site’s notification permission first.";

  const on = status === "enabled" && isSignedIn;
  return (
    <section className={cn("panel p-4", className)} aria-labelledby="med-browser-alert-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="med-browser-alert-title" className="text-sm type-section-title text-brand-navy">
          Browser Medication Alerts
        </h2>
        <span
          className={cn(
            "rounded-full px-2 py-1 text-xs type-button-secondary",
            on ? "bg-metric-teal-soft text-metric-teal" : "bg-navy-50 text-text-secondary",
          )}
        >
          {!isSignedIn
            ? "Sign in required"
            : on
              ? "On"
              : status === "blocked"
                ? "Permission blocked"
                : status === "unavailable"
                  ? "Unavailable"
                  : "Off"}
        </span>
      </div>
      <p className="mt-1 text-sm leading-5 text-text-secondary">{note}</p>
      {isSignedIn && (optedIn || status === "disabled" || status === "enabled") && (
        <div className="mt-3">
          <SecondaryButton
            label={optedIn ? "Turn off browser alerts" : "Turn on browser alerts"}
            disabled={busy}
            onPress={() => void change()}
          />
        </div>
      )}
      {message && (
        <p className="mt-2 text-sm text-text-secondary" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
