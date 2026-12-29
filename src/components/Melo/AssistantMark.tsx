"use client";

import { cn } from "@/lib/utils";
import { AppImage } from "@/components/AppImage";

/**
 * The ForkThis! assistant's face (forkthis-web `AssistantMark`): the FT monogram on a soft orange
 * disc, shared by every chatbot avatar and entry. `reversed` is for dark grounds; `bare` drops
 * the disc.
 */
export function AssistantMark({
  size = 40,
  className,
  reversed = false,
  bare = false,
}: {
  size?: number;
  className?: string;
  reversed?: boolean;
  bare?: boolean;
}) {
  const box = Math.round(size * (bare ? 0.92 : 0.66));
  return (
    <span
      aria-hidden
      data-assistant-mark
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        !bare && "bg-accent-soft",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <AppImage
        src={reversed ? "/img/brand/ft-monogram-reversed" : "/img/brand/ft-monogram"}
        alt=""
        sizes={`${box}px`}
        priority
        className="shrink-0 object-contain"
        style={{ width: box, height: box }}
      />
    </span>
  );
}
