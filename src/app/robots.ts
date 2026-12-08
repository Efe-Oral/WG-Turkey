import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/hesabim", "/mesajlar", "/mesaj", "/admin", "/dev", "/ilan-ver", "/alarm-kapat"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
