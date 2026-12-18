import { describe, expect, it } from "vitest";
import { crumbsFor } from "./breadcrumbs";
import { displayNameError, saveDisplayName } from "./shell/preferences";

describe("crumbsFor ForkStudio views", () => {
  it("names the view chosen with ?view=", () => {
    expect(crumbsFor("/admin/catalogue", "?view=image-studio").map((c) => c.label)).toEqual(["Content", "Image studio"]);
    expect(crumbsFor("/admin/catalogue", "view=library").map((c) => c.label)).toEqual(["Content", "Library"]);
    expect(crumbsFor("/admin/catalogue", "?view=bulk").map((c) => c.label)).toEqual(["Content", "Bulk import"]);
  });

  it("shows Create while the create flow is open, and plain Content otherwise", () => {
    expect(crumbsFor("/admin/catalogue", "?create=recipe").map((c) => c.label)).toEqual(["Content", "Create"]);
    expect(crumbsFor("/admin/catalogue").map((c) => c.label)).toEqual(["Content"]);
  });
});

describe("display name", () => {
  it("needs 2-60 characters with a letter and no markup", () => {
    expect(displayNameError("A")).not.toBeNull();
    expect(displayNameError("12345")).not.toBeNull();
    expect(displayNameError("<b>Sam</b>")).not.toBeNull();
    expect(displayNameError("  Sam   Okafor ")).toBeNull();
  });

  it("refuses a bad name and keeps a good one", () => {
    expect(saveDisplayName("<x>").ok).toBe(false);
    expect(saveDisplayName("Sam Okafor")).toEqual({ ok: true });
    expect(saveDisplayName("")).toEqual({ ok: true });
  });
});
