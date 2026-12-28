"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@/components/Collections";
import { cn } from "@/lib/utils";

/** A dialog that opens from the right on wide screens, full height; a bottom sheet on phones. */
export function SideSheet({
  title,
  onClose,
  children,
  className,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  // On the body, because the top bar's backdrop blur would otherwise hold the "fixed" overlay inside the bar.
  return createPortal(
    <Dialog
      title={title}
      onClose={onClose}
      className={cn("md:-my-6 md:-mr-6 md:ml-auto md:!max-h-none md:!max-w-[460px] md:self-stretch md:!rounded-none", className)}
    >
      {children}
    </Dialog>,
    document.body,
  );
}
