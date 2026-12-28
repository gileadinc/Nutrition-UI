"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useReducedMotion } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { ChartBox, GRID_STROKE, TICK, TipCard, num } from "./chartKit";

interface TipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: Record<string, unknown>;
    dataKey?: unknown;
    value?: unknown;
    color?: string;
  }>;
}
const first = (p: TipProps) => p.payload?.[0]?.payload;

/* ---------------------------------------------------------- macros by meal */

export interface MealMacros {
  meal: string;
  protein: number;
  carbs: number;
  fat: number;
  calories: number;
}
const MACROS = [
  { key: "protein", label: "Protein", color: "var(--color-brand-navy)" },
  { key: "carbs", label: "Carbs", color: "var(--color-accent)" },
  { key: "fat", label: "Fat", color: "var(--color-metric-teal)" },
] as const;

/** Stacked grams per meal, with toggles for which macros show. */
export function MacrosByMealChart({ data }: { data: MealMacros[] }) {
  const motion = !useReducedMotion();
  const [shown, setShown] = useState<Set<string>>(new Set(["protein", "carbs", "fat"]));
  const toggle = (k: string) =>
    setShown((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  return (
    <div className="flex h-full flex-col gap-2">
      <div role="group" aria-label="Macros shown" className="flex flex-wrap gap-1.5">
        {MACROS.map((m) => {
          const on = shown.has(m.key);
          return (
            <button
              key={m.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(m.key)}
              className={cn(
                "tap-44 relative flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px]",
                on
                  ? "border-transparent bg-selected text-on-selected type-button"
                  : "border-border-default bg-white text-text-secondary type-button-secondary",
              )}
            >
              {!on && (
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ backgroundColor: m.color }}
                />
              )}
              {m.label}
            </button>
          );
        })}
      </div>
      <div
        role="img"
        aria-label={`Macros by meal, in grams. ${data.map((d) => `${d.meal}: ${d.protein} protein, ${d.carbs} carbs, ${d.fat} fat`).join(". ")}`}
        className="min-h-0 flex-1"
      >
        <ChartBox className="h-full">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 0, right: 12, bottom: 0, left: 0 }}
            barCategoryGap="28%"
            accessibilityLayer={false}
          >
            <CartesianGrid horizontal={false} stroke={GRID_STROKE} />
            <XAxis
              type="number"
              tickLine={false}
              axisLine={false}
              height={20}
              tick={TICK}
              tickCount={4}
              tickFormatter={(v: number) => `${v}g`}
            />
            <YAxis
              type="category"
              dataKey="meal"
              width={66}
              tickLine={false}
              axisLine={false}
              tick={{ ...TICK, fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: "var(--color-brand-warm-gray)", fillOpacity: 0.6 }}
              isAnimationActive={false}
              content={(p: TipProps) => {
                const d = first(p) as unknown as MealMacros | undefined;
                if (!p.active || !d || !p.payload) return null;
                return (
                  <TipCard
                    label={d.meal}
                    rows={[
                      ...p.payload.map((e) => ({
                        key: String(e.dataKey),
                        name: MACROS.find((m) => m.key === e.dataKey)?.label ?? String(e.dataKey),
                        value: `${num(Number(e.value ?? 0))} g`,
                        color: e.color,
                      })),
                      { key: "k", name: "Calories", value: `${num(d.calories)} kcal` },
                    ]}
                  />
                );
              }}
            />
            {MACROS.filter((m) => shown.has(m.key)).map((m) => (
              <Bar
                key={m.key}
                dataKey={m.key}
                stackId="m"
                fill={m.color}
                maxBarSize={16}
                stroke="white"
                strokeWidth={1}
                isAnimationActive={motion}
                animationDuration={600}
              />
            ))}
          </BarChart>
        </ChartBox>
      </div>
    </div>
  );
}
