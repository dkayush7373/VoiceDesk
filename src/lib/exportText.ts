import { chunkText } from "./chunkText"
import { splitSentences } from "./splitSentences"
import { pronounce, normalizeText } from "./normalize"
import type { Settings } from "@/store/useSettingsStore"

export function exportChunks(text: string, prefs: Pick<Settings, "cleanup" | "dict" | "rules">) {
  const spoken = pronounce(prefs.cleanup ? normalizeText(text, prefs.rules) : text, prefs.dict)
  if (!/[\p{L}\p{N}]/u.test(spoken)) throw new Error("Add words or numbers before exporting.")
  if (/[\p{L}]/u.test(spoken.replace(/\p{Script=Latin}/gu, "")))
    throw new Error("This Kokoro voice supports English. Use a device voice for other scripts.")
  const chunks = chunkText(splitSentences(spoken), 180)
  if (chunks.some((s) => s.length > 180))
    throw new Error("A word or URL exceeds 180 characters. Shorten it or enable URL cleanup.")
  return chunks
}
