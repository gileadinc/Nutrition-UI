import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";

/** Only the marketing/auth shell is public content; the signed-in app and admin console are gated. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/guest", "/home", "/recipes", "/fast-hacks", "/hack", "/search", "/track", "/you", "/ai", "/assistant", "/shopping-list"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
