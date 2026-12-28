import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PickleRuns",
    short_name: "PickleRuns",
    description: "Pickleball open play: courts, queue and live scores.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#16181a",
    theme_color: "#16181a",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
