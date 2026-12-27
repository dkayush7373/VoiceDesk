// Generate only the active sentence's pieces during playback.
export function* lazyChunks(sentences: Iterable<string>, maxChars = 200) {
  if (!Number.isInteger(maxChars) || maxChars < 1)
    throw new RangeError("Expected a positive character limit")
  for (const sentence of sentences) {
    let rest = sentence.trim()
    while (rest.length > maxChars) {
      let end = rest.lastIndexOf(" ", maxChars)
      if (end < 1) end = rest.indexOf(" ", maxChars)
      if (end < 1) break
      yield rest.slice(0, end).trimEnd()
      rest = rest.slice(end).trimStart()
    }
    if (rest) yield rest
  }
}
export function chunkText(sentences: string[], maxChars: number): string[] {
  return Array.from(lazyChunks(sentences, maxChars))
}
