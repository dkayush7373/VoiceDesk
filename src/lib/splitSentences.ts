// Split with a single pass. Keep punctuation and offsets in the original text.
export function splitSentences(text: string): string[] {
  const result: string[] = []
  let start = 0,
    quote = ""
  function add(end: number) {
    const sentence = text.slice(start, end).trim()
    if (sentence) result.push(sentence)
    start = end
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === "\n" && text[i + 1] === "\n") {
        quote = ""
        add(i)
        continue
      }
      if (c !== quote || (c === "'" && /\w/.test(text[i + 1] ?? ""))) continue
      quote = ""
      if (/[.!?।]/.test(text[i - 1]) && /^(?:\s+[\p{Lu}“"]|\s*$)/u.test(text.slice(i + 1, i + 8)))
        add(i + 1)
      continue
    }
    if (c === "“" || c === "‘" || c === '"' || (c === "'" && !/\w/.test(text[i - 1] ?? ""))) {
      quote = c === "“" ? "”" : c === "‘" ? "’" : c
      continue
    }
    if (c === "\n" && text[i + 1] === "\n") {
      add(i)
      continue
    }
    if (!/[.!?।。！？؟]/.test(c)) continue
    // Full-width CJK terminators don't require following whitespace.
    const cjkEnd = /[。！？]/.test(c)
    if (!cjkEnd && i + 1 < text.length && !/\s/.test(text[i + 1])) continue
    if (
      c === "." &&
      /(?:^|\s)(?:dr|mr|mrs|ms|prof|sr|jr|st|vs|etc|[a-z]|(?:[a-z]\.)+[a-z])\.$/i.test(
        text.slice(Math.max(0, i - 18), i + 1),
      )
    )
      continue
    add(i + 1)
  }
  add(text.length)
  return result
}
export function sentenceStarts(text: string, sentences: string[]) {
  let from = 0
  return sentences.map((s) => {
    const i = text.indexOf(s, from)
    from = i + s.length
    return i
  })
}
export function nearest(starts: number[], offset: number) {
  return starts.reduce(
    (best, n, i) => (Math.abs(n - offset) < Math.abs(starts[best] - offset) ? i : best),
    0,
  )
}
