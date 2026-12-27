export interface NormalizeOptions {
  collapseWhitespace: boolean
  removeEmojis: boolean
  removeMarkdown: boolean
  expandAbbreviations: boolean
  expandCurrency: boolean
  expandPercentages: boolean
  expandDates: boolean
  expandTimes: boolean
  expandNumbers: boolean
  readUrlsAsLink: boolean
  readEmailsAsSpelled: boolean
}
export const defaults: NormalizeOptions = {
  collapseWhitespace: true,
  removeEmojis: true,
  removeMarkdown: true,
  expandAbbreviations: true,
  expandCurrency: true,
  expandPercentages: true,
  expandDates: true,
  expandTimes: true,
  expandNumbers: true,
  readUrlsAsLink: true,
  readEmailsAsSpelled: true,
}
const small =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  )
function integer(n: number): string {
  if (n < 20) return small[n]
  if (n < 100)
    return (
      "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ")[
        Math.floor(n / 10)
      ] + (n % 10 ? " " + integer(n % 10) : "")
    )
  for (const [value, name] of [
    [1e12, "trillion"],
    [1e9, "billion"],
    [1e6, "million"],
    [1000, "thousand"],
    [100, "hundred"],
  ] as const) {
    if (n >= value)
      return (
        integer(Math.floor(n / value)) + " " + name + (n % value ? " " + integer(n % value) : "")
      )
  }
  return String(n)
}
function number(n: string) {
  const [whole, fraction] = n.replaceAll(",", "").split(".")
  if (whole.length > 15) return n
  return (
    integer(Number(whole)) +
    (fraction ? " point " + [...fraction].map((x) => small[Number(x)]).join(" ") : "")
  )
}
const abbreviations: Record<string, string> = {
  "Dr.": "Doctor",
  "Mr.": "Mister",
  "Mrs.": "Missus",
  "Ms.": "Miss",
  "Prof.": "Professor",
  "Sr.": "Senior",
  "Jr.": "Junior",
  "vs.": "versus",
  "e.g.": "for example",
  "i.e.": "that is",
  "etc.": "et cetera",
  "U.S.": "United States",
}
const currencies: Record<string, string> = { $: "dollar", "€": "euro", "£": "pound", "₹": "rupee" }
const months =
  "January February March April May June July August September October November December".split(" ")
function date(raw: string, y: string, m: string, d: string) {
  const parsed = new Date(raw + "T00:00:00Z")
  if (!Number.isFinite(parsed.valueOf()) || !parsed.toISOString().startsWith(raw)) return raw
  return months[+m - 1] + " " + integer(+d) + ", " + integer(+y)
}
const rules: Record<keyof NormalizeOptions, (s: string) => string> = {
  removeMarkdown: (s) =>
    s
      .replace(/!?(?:\[([^\]]+)\])\([^)]+\)/g, "$1")
      .replace(/^\s*(?:#{1,6}|>|[-+*])\s+/gm, "")
      .replace(/[*`~]|(?<!\w)_|_(?!\w)/g, ""),
  removeEmojis: (s) =>
    s.replace(
      /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f]+/gu,
      "",
    ),
  readUrlsAsLink: (s) =>
    s.replace(/\b(?:https?:\/\/|www\.)[^\s]+?(?=[.,!?;:]*?(?:\s|$))/gi, "link"),
  readEmailsAsSpelled: (s) =>
    s.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, (email) =>
      [...email].map((c) => (c === "@" ? "at" : c === "." ? "dot" : c)).join(" "),
    ),
  expandAbbreviations: (s) =>
    s.replace(/\b(?:Dr|Mrs?|Ms|Prof|Sr|Jr|vs|e\.g|i\.e|etc|U\.S)\./g, (a) => abbreviations[a]),
  expandDates: (s) => s.replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g, date),
  expandTimes: (s) =>
    s.replace(
      /\b([01]?\d|2[0-3]):([0-5]\d)\b/g,
      (_, h: string, m: string) =>
        integer(+h) + (+m === 0 ? " o'clock" : (+m < 10 ? " oh " : " ") + integer(+m)),
    ),
  expandCurrency: (s) =>
    s.replace(
      /([$€£₹])\s?(\d+(?:,\d{3})*(?:\.\d+)?)/g,
      (_, sign: string, n: string) => number(n) + " " + currencies[sign] + (+n === 1 ? "" : "s"),
    ),
  expandPercentages: (s) =>
    s.replace(/(\d+(?:\.\d+)?)%/g, (_, n: string) => number(n) + " percent"),
  expandNumbers: (s) => s.replace(/\b\d+(?:,\d{3})*(?:\.\d+)?\b/g, number),
  collapseWhitespace: (s) =>
    s
      .replace(/[^\S\n]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
}
export function normalizeText(text: string, opts: NormalizeOptions): string {
  return (Object.keys(rules) as (keyof NormalizeOptions)[]).reduce(
    (s, k) => (opts[k] ? rules[k](s) : s),
    text,
  )
}
export type Dictionary = Record<string, string>
export function isDictionary(data: unknown): data is Dictionary {
  return (
    !!data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    Object.keys(data).length <= 500 &&
    Object.entries(data).every(
      ([k, v]) =>
        /^[\p{L}\p{M}\d'_-]{1,80}$/u.test(k) &&
        typeof v === "string" &&
        !!v.trim() &&
        v.length <= 200,
    )
  )
}
export function pronounce(s: string, dict: Dictionary) {
  return s.replace(/[\p{L}\p{M}\d'_-]+/gu, (w) => (Object.hasOwn(dict, w) ? dict[w] : w))
}
