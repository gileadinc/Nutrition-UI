import { ROUTES } from "@/lib/constants/routes";

export type Crumb = { label: string; to?: string };

const KIND: Record<string, string> = {
  recipes: "Recipes",
  "fast-hacks": "Fast hacks",
  restaurants: "Restaurants",
  "menu-items": "Menu items",
};

/** Where an /admin path sits in the console. The last crumb is the current page and has no link. */
export function crumbsFor(pathname: string): Crumb[] {
  const [, page, second, third] = pathname.split("/").filter(Boolean);
  const content: Crumb = { label: "Content", to: ROUTES.adminCatalogue };
  if (!page) return [{ label: "Overview" }];
  switch (page) {
    case "people":
      return [{ label: "Analyse" }, { label: "People" }];
    case "content":
      return [{ label: "Analyse" }, { label: "Content analytics" }];
    case "traffic":
      return [{ label: "Analyse" }, { label: "Traffic" }];
    case "monitoring":
      return [{ label: "Analyse" }, { label: "API monitoring" }];
    case "logs":
      return [{ label: "Analyse" }, { label: "API logs" }];
    case "review":
      return second ? [{ label: "Review", to: ROUTES.adminReview }, { label: "Item" }] : [{ label: "Review" }];
    case "support":
      return [{ label: "Support" }];
    case "settings":
      return [{ label: "Settings" }];
    case "import":
      return [content, { label: "Bulk import" }];
    case "create":
      return [content, { label: "Create" }];
    case "studio":
    case "images":
      return [content, { label: "Image studio" }];
    case "catalogue": {
      if (!second) return [content];
      const kind = { label: KIND[second] ?? "Content", to: `${ROUTES.adminCatalogue}?type=${second}` };
      if (!third) return [content, kind];
      const dish = second === "recipes" || second === "fast-hacks";
      return [content, kind, { label: dish ? "Edit dish" : third === "new" ? "New" : "Edit" }];
    }
    default:
      return [{ label: "ForkThis admin" }];
  }
}
