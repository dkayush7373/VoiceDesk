import type { MetadataRoute } from "next"
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VoiceDesk — Text to Speech",
    short_name: "VoiceDesk",
    description: "A private listening desk for your texts.",
    start_url: "/",
    display: "standalone",
    background_color: "#101215",
    theme_color: "#101215",
    icons: [192, 512].map((n) => ({
      src: "/icon-" + n + ".png",
      sizes: n + "x" + n,
      type: "image/png",
    })),
  }
}
