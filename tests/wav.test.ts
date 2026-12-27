import { expect, it } from "vitest"
import { pcm16, Recording, wavHeader, smoothEdges, normalizeSamples } from "@/lib/wav"
import { exportChunks, exportSegments } from "@/lib/exportText"
import { isKokoroVoice, KOKORO_VOICES } from "@/lib/voices"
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
it("smooths chunk edges with zeroed boundary samples", () => {
  const flat = new Float32Array(2400).fill(0.5)
  const faded = smoothEdges(flat, 24000, 10, 10)
  expect(faded[0]).toBe(0)
  expect(faded[faded.length - 1]).toBe(0)
  expect(faded[1200]).toBe(0.5)
})
it("normalizes peaks gently without clipping", () => {
  const quiet = new Float32Array([0, 0.4, -0.4, 0.2])
  const leveled = normalizeSamples(quiet, 0.89)
  expect(Math.max(...leveled.map(Math.abs))).toBeCloseTo(0.8, 2)
})
it("adds inter-sentence silence pauses and tracks duration", () => {
  const r = new Recording()
  r.add(new Float32Array(2400).fill(0.25), 24000, { pauseMs: 250, smooth: true })
  expect(r.durationSeconds).toBeCloseTo(0.35, 3)
  expect(r.totalBytes).toBe(44 + (2400 + 6000) * 2)
})
it("assigns longer pauses to paragraph breaks than clauses", () => {
  const segs = exportSegments("First sentence. Second sentence?\n\nNew paragraph.", initial, "natural")
  expect(segs).toHaveLength(3)
  expect(segs[0].pauseMs).toBe(280)
  expect(segs[1].pauseMs).toBe(540)
  expect(segs[2].pauseMs).toBe(0)
})
it("registers all 28 kokoro voices with 7 bundled offline", () => {
  expect(KOKORO_VOICES).toHaveLength(28)
  expect(KOKORO_VOICES.filter((v) => v.bundled)).toHaveLength(7)
  expect(isKokoroVoice("af_heart")).toBe(true)
  expect(isKokoroVoice("bf_emma")).toBe(true)
  expect(isKokoroVoice("nonexistent_voice")).toBe(false)
})
