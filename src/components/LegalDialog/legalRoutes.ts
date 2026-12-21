import type { LegalDocKey } from "./legal";

/**
 * Public URLs for the legal documents (App Store / Play listing URLs point here). Order is the order
 * shown in navigation. The Data Collection Notice has no fixed name in the store listings, so
 * `/data-collection` is our choice: confirm it with whoever owns the listings before submitting.
 */
export const LEGAL_PATHS: Record<LegalDocKey, string> = {
  privacy: "/privacy",
  terms: "/terms",
  disclaimer: "/disclaimer",
  data: "/data-collection",
};

export const LEGAL_ORDER: LegalDocKey[] = ["privacy", "terms", "disclaimer", "data"];

/** Short label for links and the in-page switcher. */
export const LEGAL_LABEL: Record<LegalDocKey, string> = {
  privacy: "Privacy Policy",
  terms: "Terms of Use",
  disclaimer: "Disclaimer",
  data: "Data Collection Notice",
};
