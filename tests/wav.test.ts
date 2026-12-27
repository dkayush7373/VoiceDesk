import { expect, it } from "vitest"
import { pcm16, Recording, wavHeader } from "@/lib/wav"
import { exportChunks } from "@/lib/exportText"
import { initial } from "@/store/useSettingsStore"
it("writes little-endian PCM with saturated peaks", () => {
  const v = new DataView(pcm16(Float32Array.of(-2, -0.5, 0, 1, 2)))
  expect([0, 2, 4, 6, 8].map((i) => v.getInt16(i, true))).toEqual([-32768, -16384, 0, 32767, 32767])
})
it("uses a single RIFF header across multiple audio chunks", async () => {
  const audio = new Recording()
  audio.add(Float32Array.of(0.5, -0.5), 24000)
  audio.add(Float32Array.of(1), 24000)
  const blob = audio.finish()
  expect(blob.type).toBe("audio/wav")
  expect(blob.size).toBe(50)
  const v = new DataView(await blob.arrayBuffer())
  expect(v.getUint32(4, true)).toBe(42)
  expect(v.getUint32(24, true)).toBe(24000)
  expect(v.getUint32(40, true)).toBe(6)
  expect(v.getInt16(48, true)).toBe(32767)
})
it("refuses invalid or missing samples", () => {
  expect(() => new Recording().finish()).toThrow()
  expect(() => pcm16(Float32Array.of(NaN))).toThrow()
  expect(() => wavHeader(24000, 1)).toThrow()
})
it("rejects sample rate changes", () => {
  const r = new Recording()
  r.add(Float32Array.of(1), 24000)
  expect(() => r.add(Float32Array.of(1), 48000)).toThrow()
})
it("applies cleanup, dictionary and chunking consistently", () => {
  const parts = exportChunks("Dr. Kim reads 10%. " + "word ".repeat(100), {
    ...initial,
    cleanup: true,
    dict: { Kim: "Keem" },
  })
  expect(parts[0]).toBe("Doctor Keem reads ten percent.")
  expect(parts.every((x) => x.length <= 180)).toBe(true)
})
it.each(["   ", "🎈", "ಹಲೋ", "x".repeat(200)])("rejects unsupported input %s", (s) =>
  expect(() => exportChunks(s, initial)).toThrow(),
)
