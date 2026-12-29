"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@/components/Collections/Dialog";
import { LegalBlockView } from "./LegalBlockView";
import { LEGAL_DOCS, type LegalDocKey } from "./legal";

export interface LegalDialogProps {
  doc: LegalDocKey;
  /** Link text. */
  children: ReactNode;
}

/** The modal itself, externally controlled — shared by the inline link below and any
 * screen that opens a legal document from its own settings row. */
export function LegalDocumentDialog({ doc, onClose }: { doc: LegalDocKey; onClose: () => void }) {
  const content = LEGAL_DOCS[doc];
  return createPortal(
    <Dialog
      title={content.title}
      description={`Last updated ${content.updated}`}
      onClose={onClose}
      lockBackdrop
      className="md:max-w-2xl"
    >
      <div className="max-h-[min(60dvh,32rem)] overflow-y-auto pr-2">
        {content.blocks.map((block, index) => (
          <LegalBlockView key={index} block={block} />
        ))}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-brand-navy text-base type-button text-white transition-colors hover:bg-primary-hover"
      >
        Close
      </button>
    </Dialog>,
    document.body,
  );
}

/** Inline link that opens a legal document in a modal instead of navigating away. */
export function LegalDialog({ doc, children }: LegalDialogProps) {
  const [open, setOpen] = useState(false);

  function handleOpen(event: MouseEvent<HTMLButtonElement>) {
    // The link sits next to a checkbox: don't toggle it.
    event.preventDefault();
    event.stopPropagation();
    setOpen(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="type-button text-primary underline underline-offset-2"
      >
        {children}
      </button>
      {/* Portaled so no surrounding form or stacking layer can trap it under the page header. */}
      {open && <LegalDocumentDialog doc={doc} onClose={() => setOpen(false)} />}
    </>
  );
}
