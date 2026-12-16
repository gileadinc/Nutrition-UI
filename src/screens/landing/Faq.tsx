"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/Icon";
import { HELP } from "@/content";

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className="border-b border-border-divider">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-4 py-5 text-left"
        >
          <span className="text-base type-item-title text-text-primary md:text-lg">{q}</span>
          <span
            aria-hidden
            className={cn("shrink-0 transition-transform", open && "rotate-90")}
          >
            <Icon name="chevronRight" size={18} color="var(--color-text-neutral-400)" />
          </span>
        </button>
      </h3>
      <div id={id} hidden={!open} className="max-w-2xl pb-5 type-meta text-sm text-text-secondary">
        {a}
      </div>
    </li>
  );
}

export function Faq() {
  return (
    <ul>
      {HELP.faq.map((f) => (
        <FaqItem key={f.q} q={f.q} a={f.a} />
      ))}
    </ul>
  );
}
