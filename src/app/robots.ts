import type { MetadataRoute } from "next";
import { env } from "@/server/env";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: ["/app", "/s/", "/api/", "/invite/", "/reset"] }, sitemap: `${env.appUrl}/sitemap.xml` };
}
