import type { MetadataRoute } from "next";
import { LEGAL_ORDER, LEGAL_PATHS } from "@/components/LegalDialog/legalRoutes";
import { SITE_URL } from "@/lib/constants";

/** Public marketing/auth routes only — the signed-in app and admin console are gated and excluded via robots.txt. */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const routes: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/welcome", priority: 0.6, changeFrequency: "monthly" },
    { path: "/signin", priority: 0.3, changeFrequency: "yearly" },
    { path: "/signup", priority: 0.5, changeFrequency: "yearly" },
    { path: "/support", priority: 0.5, changeFrequency: "yearly" },
    ...LEGAL_ORDER.map((doc) => ({ path: LEGAL_PATHS[doc], priority: 0.4, changeFrequency: "yearly" as const })),
  ];

  return routes.map(({ path, priority, changeFrequency }) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));
}
