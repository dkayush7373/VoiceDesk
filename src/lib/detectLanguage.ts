export function voiceLang(tag: string) {
  return tag.split(/[-_]/)[0].toLowerCase()
}

const FALLBACK_NAMES: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  kok: "Konkani",
  mr: "Marathi",
  kn: "Kannada",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  bn: "Bengali",
  gu: "Gujarati",
  pa: "Punjabi",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  ar: "Arabic",
  ru: "Russian",
  zh: "Chinese",
  ja: "Japanese",
  ko: "Korean",
}

let displayNames: Intl.DisplayNames | null | undefined
export function languageName(code: string): string {
  try {
    if (displayNames === undefined) {
      displayNames =
        typeof Intl !== "undefined" && "DisplayNames" in Intl
          ? new Intl.DisplayNames(["en"], { type: "language" })
          : null
    }
    const label = displayNames?.of(code)
    if (label && label.toLowerCase() !== code.toLowerCase()) return label
  } catch {
    // Fall back to static map below.
  }
  return FALLBACK_NAMES[code.toLowerCase()] ?? code.toUpperCase()
}

const SCRIPT_RANGES = [
  { script: "Latin", lang: "en", test: (n: number) => n <= 0x024f },
  { script: "Cyrillic", lang: "ru", test: (n: number) => n >= 0x0400 && n <= 0x04ff },
  { script: "Arabic", lang: "ar", test: (n: number) => n >= 0x0600 && n <= 0x06ff },
  { script: "Devanagari", lang: "hi", test: (n: number) => n >= 0x0900 && n <= 0x097f },
  { script: "Bengali", lang: "bn", test: (n: number) => n >= 0x0980 && n <= 0x09ff },
  { script: "Gurmukhi", lang: "pa", test: (n: number) => n >= 0x0a00 && n <= 0x0a7f },
  { script: "Gujarati", lang: "gu", test: (n: number) => n >= 0x0a80 && n <= 0x0aff },
  { script: "Tamil", lang: "ta", test: (n: number) => n >= 0x0b80 && n <= 0x0bff },
  { script: "Telugu", lang: "te", test: (n: number) => n >= 0x0c00 && n <= 0x0c7f },
  { script: "Kannada", lang: "kn", test: (n: number) => n >= 0x0c80 && n <= 0x0cff },
  { script: "Malayalam", lang: "ml", test: (n: number) => n >= 0x0d00 && n <= 0x0d7f },
  { script: "Kana", lang: "ja", test: (n: number) => n >= 0x3040 && n <= 0x30ff },
  { script: "Han", lang: "zh", test: (n: number) => n >= 0x4e00 && n <= 0x9fff },
  { script: "Hangul", lang: "ko", test: (n: number) => n >= 0xac00 && n <= 0xd7af },
] as const

export type ScriptName = (typeof SCRIPT_RANGES)[number]["script"] | "Unknown"

export function detectLanguage(text: string): { script: ScriptName; suggestedLang: string | null } {
  const counts = new Map<string, number>()
  for (const c of text) {
    if (!/\p{L}/u.test(c)) continue
    const n = c.codePointAt(0) ?? 0
    const match = SCRIPT_RANGES.find((r) => r.test(n))
    if (match) counts.set(match.script, (counts.get(match.script) ?? 0) + 1)
  }
  let best: (typeof SCRIPT_RANGES)[number] | undefined
  let bestCount = 0
  for (const entry of SCRIPT_RANGES) {
    const count = counts.get(entry.script) ?? 0
    if (count > bestCount) {
      bestCount = count
      best = entry
    }
  }
  // If Japanese Kana appears alongside Kanji (Han), prefer Japanese.
  if (best?.script === "Han" && (counts.get("Kana") ?? 0) > 0) {
    return { script: "Kana", suggestedLang: "ja" }
  }
  return best
    ? { script: best.script, suggestedLang: best.lang }
    : { script: "Unknown", suggestedLang: null }
}
