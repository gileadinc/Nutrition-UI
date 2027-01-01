"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { CENTROIDS } from "./countryCentroids";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

export interface GlobePoint {
  code: string;
  label: string;
  value: number;
}

/**
 * Active people by country on a 3D globe. The library is loaded only when the map is shown, and
 * the tiles come from OpenFreeMap; if either fails, the ranked list beside it still has the numbers.
 */
export function GlobeMap({ points, focus }: { points: GlobePoint[]; focus?: string }) {
  const flyTo = useRef<(center: [number, number]) => void>(() => {});
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let cancelled = false;
    let remove = () => {};
    void (async () => {
      try {
        const { Map, Marker, NavigationControl } = await import("maplibre-gl");
        if (cancelled || !box.current) return;
        const map = new Map({
          container: box.current,
          style: STYLE_URL,
          center: [8, 18],
          zoom: 1.15,
          maxZoom: 8,
          attributionControl: { compact: true },
          cooperativeGestures: true,
        });
        remove = () => map.remove();
        flyTo.current = (center) => map.flyTo({ center, zoom: 2.2 });
        map.addControl(new NavigationControl(), "top-right");
        map.on("style.load", () => map.setProjection({ type: "globe" }));
        map.on("load", () => setState("ready"));
        map.on("error", () => {
          if (!map.loaded()) setState("failed");
        });
        const max = Math.max(1, ...points.map((p) => p.value));
        for (const p of points) {
          const at = CENTROIDS[p.code.toUpperCase()];
          if (!at) continue;
          const dot = document.createElement("div");
          const size = 18 + Math.sqrt(p.value / max) * 22;
          dot.className = "grid place-items-center rounded-full border-2 border-white bg-brand-navy text-[10px] font-bold text-white shadow";
          dot.style.width = dot.style.height = `${size}px`;
          dot.title = `${p.label}: ${p.value.toLocaleString()}`;
          dot.textContent = p.value.toLocaleString();
          new Marker({ element: dot }).setLngLat(at).addTo(map);
        }
      } catch {
        // No WebGL, or the library could not be fetched.
        if (!cancelled) setState("failed");
      }
    })();
    return () => {
      cancelled = true;
      remove();
    };
  }, [points]);

  useEffect(() => {
    const at = focus ? CENTROIDS[focus.toUpperCase()] : undefined;
    if (at) flyTo.current(at);
  }, [focus]);

  return (
    <div role="region" aria-label="3D globe of active people by country" className="relative h-[320px] overflow-hidden rounded-xl border border-border-default bg-[var(--admin-icon-well)]">
      <div ref={box} className="size-full" />
      {state !== "ready" && (
        <p role="status" className="absolute inset-x-3 top-3 rounded-lg bg-white/90 px-3 py-2 text-[11px] text-text-secondary">
          {state === "loading" ? "Loading 3D globe…" : "The globe could not load. The numbers are in the list."}
        </p>
      )}
    </div>
  );
}
