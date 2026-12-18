import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LEGAL_DOCS, LEGAL_LABEL, LEGAL_ORDER, LEGAL_PATHS } from "@/components/LegalDialog";
import { proxy } from "@/proxy";
import { NextRequest } from "next/server";
import sitemap from "@/app/sitemap";
import { LegalDocPage, legalMetadata } from "./LegalDocPage";
import { SupportPage, supportMetadata } from "./SupportPage";
import { HELP } from "@/content";

describe("public legal pages", () => {
  it.each(LEGAL_ORDER)("%s: renders its title, date and the full text", (doc) => {
    const { container } = render(<LegalDocPage doc={doc} />);
    const d = LEGAL_DOCS[doc];
    expect(screen.getByRole("heading", { level: 1, name: d.title })).toBeInTheDocument();
    expect(screen.getByText(`Last updated ${d.updated}`)).toBeInTheDocument();
    // Every paragraph of the document is on the page, not a summary.
    const paragraphs = d.blocks.filter((b) => b.kind === "p");
    expect(paragraphs.length).toBeGreaterThan(0);
    for (const p of paragraphs) expect(container).toHaveTextContent(p.text.slice(0, 40));
    // Headings sit under the h1: h2 for sections, never an h3 first.
    expect(container.querySelectorAll("h2").length).toBe(d.blocks.filter((b) => b.kind === "h").length);
  });

  it("links all four documents and marks the current one", () => {
    render(<LegalDocPage doc="terms" />);
    const nav = screen.getByRole("navigation", { name: "Legal documents" });
    for (const doc of LEGAL_ORDER) {
      expect(within(nav).getByRole("link", { name: LEGAL_LABEL[doc] })).toHaveAttribute("href", LEGAL_PATHS[doc]);
    }
    expect(within(nav).getByRole("link", { name: "Terms of Use" })).toHaveAttribute("aria-current", "page");
  });

  it("has distinct canonical URLs and titles", () => {
    const metas = LEGAL_ORDER.map((d) => legalMetadata(d));
    expect(new Set(metas.map((m) => m.alternates?.canonical)).size).toBe(4);
    expect(metas.map((m) => m.alternates?.canonical)).toEqual(["/privacy", "/terms", "/disclaimer", "/data-collection"]);
  });

  it("is reachable: the router lets the four paths through and the sitemap lists them", () => {
    for (const path of Object.values(LEGAL_PATHS)) {
      const res = proxy(new NextRequest(`http://localhost${path}`));
      expect(res.status, path).toBe(200);
    }
    expect(proxy(new NextRequest("http://localhost/not-a-page")).status).toBe(404);
    const urls = sitemap().map((s) => new URL(s.url).pathname);
    for (const path of Object.values(LEGAL_PATHS)) expect(urls).toContain(path);
  });
});

describe("public support page", () => {
  it("shows the contact email, every FAQ answer and links the legal pages", () => {
    const { container } = render(<SupportPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Support" })).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "support@forkthis.app" })) {
      expect(link).toHaveAttribute("href", "mailto:support@forkthis.app");
    }
    for (const f of HELP.faq) {
      expect(screen.getByText(f.q)).toBeInTheDocument();
      expect(container).toHaveTextContent(f.a.slice(0, 40)); // in the page even while collapsed
    }
    for (const doc of LEGAL_ORDER) {
      expect(screen.getByRole("link", { name: LEGAL_LABEL[doc] })).toHaveAttribute("href", LEGAL_PATHS[doc]);
    }
  });

  it("is reachable and listed", () => {
    expect(supportMetadata.alternates?.canonical).toBe("/support");
    expect(proxy(new NextRequest("http://localhost/support")).status).toBe(200);
    expect(sitemap().map((s) => new URL(s.url).pathname)).toContain("/support");
  });
});
