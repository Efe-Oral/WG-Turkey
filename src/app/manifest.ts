import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "EvArkadaşıAra",
    short_name: "EvArkadaşıAra",
    description: "Flatshares, rooms and studios in Türkiye",
    lang: "en",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#35E5FD",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
