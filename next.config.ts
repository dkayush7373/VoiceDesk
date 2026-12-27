import type { NextConfig } from "next"
import { copyFileSync, mkdirSync, cpSync, existsSync } from "node:fs"
// Serve genuine worker files from this origin with their native file extensions.
mkdirSync("public/vendor", { recursive: true })
cpSync("node_modules/pdfjs-dist/standard_fonts", "public/vendor/fonts", { recursive: true })
for (const [from, to] of [
  ["pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.mjs"],
  ["mammoth/mammoth.browser.min.js", "mammoth.js"],
])
  copyFileSync("node_modules/" + from, "public/vendor/" + to)
cpSync("runtime/kokoro", "public/vendor/kokoro", { recursive: true })
const modelIncluded = [
  "config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/model_quantized.onnx",
].every((file) => existsSync("public/kokoro-model/" + file))
const config: NextConfig = {
  devIndicators: false,
  headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
        ],
      },
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ]
  },
  env: { NEXT_PUBLIC_KOKORO_BUNDLED: String(modelIncluded) },
}
export default config
