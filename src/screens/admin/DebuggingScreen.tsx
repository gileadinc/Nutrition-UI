"use client";

import { Icon, type IconName } from "@/components/Icon";
import { useSearchParams } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { LogsScreen } from "./LogsScreen";
import { MonitoringScreen } from "./MonitoringScreen";
import { TrafficScreen } from "./TrafficScreen";
import { CARD } from "./ui";

type Tab = "traffic" | "monitoring" | "logs";
const DEFAULT_TAB: Tab = "traffic";
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: "traffic", label: "Traffic", icon: "chartIncrease" },
  { id: "monitoring", label: "API monitoring", icon: "activity" },
  { id: "logs", label: "API logs", icon: "database" },
];

function isTab(v: string | null): v is Tab {
  return v === "traffic" || v === "monitoring" || v === "logs";
}

/** Traffic, API monitoring and API logs, grouped under one "Debugging" page as tabs. */
export function DebuggingScreen() {
  const [params, setParams] = useSearchParams();
  const tab = isTab(params.get("tab")) ? (params.get("tab") as Tab) : DEFAULT_TAB;

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Debugging" className={cn(CARD, "flex w-fit flex-wrap gap-1 p-1.5")}>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => setParams(t.id === DEFAULT_TAB ? {} : { tab: t.id })}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium",
              tab === t.id ? "bg-[var(--admin-selected)] text-[var(--admin-on-selected)]" : "text-text-primary hover:bg-navy-soft",
            )}
          >
            <Icon name={t.icon} size={15} />
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "traffic" && <TrafficScreen />}
      {tab === "monitoring" && <MonitoringScreen />}
      {tab === "logs" && <LogsScreen />}
    </div>
  );
}
