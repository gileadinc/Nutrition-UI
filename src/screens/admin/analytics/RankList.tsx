"use client";

import type { ReactNode } from "react";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";

export interface RankRow {
  key: string;
  label: string;
  value: ReactNode;
  /** Where the name leads. */
  to?: string;
}

const ROW = "grid w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 text-left text-[13px]";

/** A numbered list with the figure on the right. */
export function RankList({ rows, className }: { rows: RankRow[]; className?: string }) {
  return (
    <ol className={cn("divide-y divide-border-divider", className)}>
      {rows.map((r, i) => (
        <li key={r.key} className={ROW}>
          <span className="tabular-nums text-text-secondary">{i + 1}</span>
          {r.to ? (
            <Link to={r.to} className="min-w-0 break-words text-brand-navy underline-offset-2 hover:underline">
              {r.label}
            </Link>
          ) : (
            <span className="min-w-0 break-words text-brand-navy">{r.label}</span>
          )}
          <span className="font-semibold tabular-nums text-brand-navy">{r.value}</span>
        </li>
      ))}
    </ol>
  );
}
