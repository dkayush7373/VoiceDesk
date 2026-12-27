// Prefer splitting long sentences on natural clause boundaries so neural
// speech flows smoothly instead of breaking mid-phrase.
function findBreak(rest: string, maxChars: number): number {
  const minClause = Math.floor(maxChars * 0.45)
  const slice = rest.slice(0, maxChars + 1)
  let clauseEnd = -1
  for (const match of slice.matchAll(/[,;:—–]\s+/g)) {
    const at = (match.index ?? 0) + match[0].trimEnd().length
    if (at >= minClause && at <= maxChars) clauseEnd = at
  }
  if (clauseEnd > 0) return clauseEnd
  let end = rest.lastIndexOf(" ", maxChars)
  if (end < 1) end = rest.indexOf(" ", maxChars)
  return end
}

// Generate only the active sentence's pieces during playback.
export function* lazyChunks(sentences: Iterable<string>, maxChars = 200) {
  if (!Number.isInteger(maxChars) || maxChars < 1)
    throw new RangeError("Expected a positive character limit")
  for (const sentence of sentences) {
    let rest = sentence.trim()
    while (rest.length > maxChars) {
      const end = findBreak(rest, maxChars)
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
