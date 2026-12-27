import { it, expect } from "vitest"
import { normalizeText as norm, defaults, isDictionary, pronounce } from "@/lib/normalize"
import { splitSentences, nearest } from "@/lib/splitSentences"
import { detectLanguage, voiceLang, languageName } from "@/lib/detectLanguage"
import { LANGUAGES, fallbackCodesFor, getLanguage } from "@/lib/languages"
import { chunkText, lazyChunks } from "@/lib/chunkText"
it.each([
  ["", ""],
  ["    ", ""],
  ["🚀 🌸", ""],
  ["**Hello**", "Hello"],
  ["# Start", "Start"],
  ["Dr. Ali", "Doctor Ali"],
  ["Ms. Rao vs. Jr.", "Miss Rao versus Junior"],
  ["Sr. Patel", "Senior Patel"],
  ["3.14", "three point one four"],
  ["$5", "five dollars"],
  ["₹1", "one rupee"],
  ["€12.50", "twelve point five zero euros"],
  ["70%", "seventy percent"],
  ["2026-12-20", "December twenty, two thousand twenty six"],
  ["09:05", "nine oh five"],
  ["12:00", "twelve o'clock"],
  ["1,000", "one thousand"],
  ["1000001", "one million one"],
  ["https://example.com/test.", "link."],
  ["a@b.in", "a at b dot i n"],
  ["[Home](https://example.com)", "Home"],
  ["hello    there", "hello there"],
])("normalizes %s", (s, v) => expect(norm(s, defaults)).toEqual(v))
it.each([
  ["Dr. Kumar went. Done.", 2],
  ["e.g. coffee. Nice!", 2],
  ["U.S. Navy.", 1],
  ["J. R. R. Tolkien.", 1],
  ["Go to https://example.com. Stop.", 2],
  ["a@b.com. Hi.", 2],
  ["Hello! ನಮಸ್ಕಾರ.", 2],
  ["你好！欢迎使用。", 2],
  ["こんにちは！ようこそ。", 2],
  ["देव बरे करू! येवकार आसा।", 2],
  ['He said "Wait.\n\nNext paragraph.', 2],
  ["", 0],
] as const)("splits %s", (s, n) => expect(splitSentences(s)).toHaveLength(n))
it.each([
  ["A bird", "Latin"],
  ["ಕನ್ನಡ", "Kannada"],
  ["नमस्ते", "Devanagari"],
  ["வணக்கம்", "Tamil"],
  ["నమస్కారం", "Telugu"],
  ["നമസ്കാരം", "Malayalam"],
  ["নমস্কার", "Bengali"],
  ["مرحبا", "Arabic"],
  ["Привет", "Cyrillic"],
  ["こんにちは世界", "Kana"],
  ["안녕하세요", "Hangul"],
  ["123", "Unknown"],
  ["हिंदी A", "Devanagari"],
])("detects %s", (s, v) => expect(detectLanguage(s).script).toBe(v))
it("formats language display names", () => {
  expect(languageName("en")).toBe("English")
  expect(languageName("ta")).toBe("Tamil")
  expect(getLanguage("kok")?.name).toBe("Konkani")
  expect(fallbackCodesFor("kok")).toEqual(["kok", "mr", "hi"])
  expect(LANGUAGES.length).toBeGreaterThanOrEqual(21)
})
it("prefers clause boundaries when chunking long sentences", () => {
  const text = "alpha beta gamma delta, epsilon zeta eta theta, iota kappa lambda mu"
  const parts = chunkText([text], 40)
  expect(parts[0]).toMatch(/,$/)
})
it("chunks a huge paragraph lazily", () =>
  expect(lazyChunks(["hello ".repeat(20000)]).next().value?.length).toBe(197))
it("keeps sentences separate", () => expect(chunkText(["One.", "Two."], 200)).toHaveLength(2))
it("chooses nearest sentence", () => expect(nearest([0, 10, 30], 8)).toBe(1))
it("rejects malformed dictionaries", () => expect(isDictionary({ test: 12 })).toBe(false))
it("replaces whole words", () => expect(pronounce("tea team", { tea: "tee" })).toBe("tee team"))
it("normalizes voice language tags", () => {
  expect(voiceLang("en-US")).toBe("en")
  expect(voiceLang("hi_IN")).toBe("hi")
})
it("disables individual cleanup rules", () =>
  expect(norm("32", { ...defaults, expandNumbers: false })).toBe("32"))
