export function voiceLang(tag: string) {
  return tag.split(/[-_]/)[0].toLowerCase()
}

export function detectLanguage(text: string) {
  const counts = { Latin: 0, Devanagari: 0, Kannada: 0 }
  for (const c of text) {
    if (!/\p{L}/u.test(c)) continue
    const n = c.charCodeAt(0)
    if (n <= 0x024f) counts.Latin++
    else if (n >= 0x0900 && n <= 0x097f) counts.Devanagari++
    else if (n >= 0x0c80 && n <= 0x0cff) counts.Kannada++
  }
  const scripts = ["Latin", "Devanagari", "Kannada"] as const
  const script = scripts.reduce((a, b) => (counts[a] >= counts[b] ? a : b))
  return counts[script]
    ? { script, suggestedLang: { Latin: "en", Devanagari: "hi", Kannada: "kn" }[script] }
    : { script: "Unknown" as const, suggestedLang: null }
}
