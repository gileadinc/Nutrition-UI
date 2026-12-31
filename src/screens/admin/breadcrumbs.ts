import { ROUTES } from "@/lib/constants/routes";

export type Crumb = { label: string; to?: string };

const KIND: Record<string, string> = {
  recipes: "Recipes",
  "fast-hacks": "Fast hacks",
  restaurants: "Restaurants",
  "menu-items": "Menu items",
};

/** What ForkStudio's `?view=` values are called. A `?create=` value means its create flow is open. */
const STUDIO_VIEW: Record<string, string> = {
  "image-studio": "Image studio",
  library: "Library",
  bulk: "Bulk import",
};

/**
 * Where an /admin path sits in the console. The last crumb is the current page and has no link.
 * `search` is the query string (with or without the leading "?"): ForkStudio, at /admin/catalogue,
 * shows its current view there.
 */
export function crumbsFor(pathname: string, search = ""): Crumb[] {
  const [, page, second, third] = pathname.split("/").filter(Boolean);
  const content: Crumb = { label: "Content", to: ROUTES.adminCatalogue };
  if (!page) return [{ label: "Overview" }];
  switch (page) {
    case "people":
      return [{ label: "Analyse" }, { label: "People" }];
    case "content":
      return [{ label: "Analyse" }, { label: "Content analytics" }];
    case "debugging":
      return [{ label: "System" }, { label: "Debugging" }];
    case "review":
      return second ? [content, { label: "Review", to: ROUTES.adminReview }, { label: "Item" }] : [content, { label: "Review" }];
    case "feedback":
      return [{ label: "Manage" }, { label: "Feedback" }];
    case "support":
      return [{ label: "Support" }];
    case "settings":
      return [{ label: "Settings" }];
    case "design-system":
      return [{ label: "Design system" }];
    case "import":
      return [content, { label: "Bulk import" }];
    case "create":
      return [content, { label: "Create" }];
    case "studio":
    case "images":
      return [content, { label: "Image studio" }];
    case "catalogue": {
      if (!second) {
        const params = new URLSearchParams(search);
        if (params.get("view") === "checks") return [{ label: "System" }, { label: "Allergens & steps" }];
        if (["restaurants", "menu-items"].includes(params.get("type") ?? "")) return [{ label: "System" }, { label: "Restaurants & menu items" }];
        const view = STUDIO_VIEW[params.get("view") ?? ""];
        if (view) return [content, { label: view }];
        return params.get("create") ? [content, { label: "Create" }] : [content];
      }
      const kind = { label: KIND[second] ?? "Content", to: `${ROUTES.adminCatalogue}?type=${second}` };
      if (!third) return [content, kind];
      const dish = second === "recipes" || second === "fast-hacks";
      return [content, kind, { label: dish ? "Edit dish" : third === "new" ? "New" : "Edit" }];
    }
    default:
      return [{ label: "ForkThis admin" }];
  }
}
