import { it, expect } from "vitest"
import { remember, validEntry, type Entry } from "@/lib/library"
import { importText, limit } from "@/lib/importText"
import { validSettings, initial } from "@/store/useSettingsStore"
it("keeps the latest 20 readings and updates positions", () => {
  let h: Entry[] = []
  for (let i = 0; i < 25; i++) h = remember(h, { text: "test " + i, index: 0 })
  h = remember(h, { text: "test 12", index: 2 })
  expect(h).toHaveLength(20)
  expect(h[0]).toEqual({ text: "test 12", index: 2 })
  expect(h.at(-1)?.text).toBe("test 5")
})
it("validates backup fields before applying", () => {
  expect(validEntry({ text: "ok", index: -1 })).toBe(false)
  expect(validSettings(initial)).toBe(true)
  expect(validSettings({ ...initial, rate: 10 })).toBe(false)
  expect(validSettings({ ...initial, rules: {} })).toBe(false)
})
it("checks file size before reading", async () => {
  await expect(
    importText(new File([new Uint8Array(limit + 1)], "huge.pdf"), new AbortController().signal),
  ).rejects.toThrow("5 MB")
})
it("cancels an import before extraction", async () => {
  await expect(importText(new File(["text"], "a.md"), AbortSignal.abort())).rejects.toHaveProperty(
    "name",
    "AbortError",
  )
})
