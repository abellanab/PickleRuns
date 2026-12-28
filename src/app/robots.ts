import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Run links stay crawlable so chat apps can show their preview card.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/account", "/dashboard", "/history", "/create-run", "/host-requests/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
