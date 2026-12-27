import { act, renderHook } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { useSpeech } from "@/hooks/useSpeech"
import { local, synth } from "./setup"
import { safeStorage } from "@/store/useSettingsStore"
import { splitSentences } from "@/lib/splitSentences"
const sentences = ["First sentence.", "Next sentence."]
function setup() {
  vi.useFakeTimers()
  return renderHook(() => useSpeech(sentences.join(" "), sentences)).result
}
const last = () => synth.speak.mock.calls.at(-1)![0]
it("preserves decimal points", () => expect(splitSentences("Pi is 3.14. Yes.")).toHaveLength(2))
it("does not split inside quotation marks", () =>
  expect(splitSentences("He said “Go. Now!” Then left.")).toHaveLength(2))
it("starts empty with empty storage", () => expect(safeStorage().getItem("x")).toBeNull())
it("ignores corrupt storage", () => {
  localStorage.setItem("x", "{")
  expect(safeStorage().getItem("x")).toBeNull()
})
it("tolerates quota errors", () => {
  expect(() =>
    safeStorage(() => {
      throw new DOMException("QuotaExceededError")
    }).setItem("x", "1"),
  ).not.toThrow()
})
it("retries empty voices and deduplicates", () => {
  synth.getVoices.mockReturnValueOnce([]).mockReturnValue([local, local])
  const r = setup()
  expect(r.current.status).toBe("loading-voices")
  act(() => vi.advanceTimersByTime(500))
  expect(r.current.voices).toHaveLength(1)
})
it("never reads with a network voice", () => {
  synth.getVoices.mockReturnValue([{ ...local, localService: false }])
  const r = setup()
  act(() => r.current.play())
  expect(synth.speak).not.toHaveBeenCalled()
})
it("queues on end without requiring boundaries", () => {
  const r = setup()
  act(() => r.current.play())
  expect(synth.speak).toHaveBeenCalledTimes(1)
  expect(r.current.currentWordRange).toBeNull()
  act(() => last().onend?.())
  expect(last().text).toBe(sentences[1])
  act(() => last().onend?.())
  expect(r.current.progress).toBe(1)
})
it("ignores cancelled callbacks and delays seek", () => {
  const r = setup()
  act(() => r.current.play())
  const old = last()
  act(() => {
    r.current.next()
    old.onend?.()
  })
  expect(synth.speak).toHaveBeenCalledTimes(1)
  act(() => vi.advanceTimersByTime(80))
  expect(last().text).toBe(sentences[1])
})
it("retries interruption once", () => {
  const r = setup()
  act(() => r.current.play())
  act(() => {
    last().onerror?.({ error: "interrupted" })
    vi.advanceTimersByTime(100)
  })
  expect(synth.speak).toHaveBeenCalledTimes(2)
  act(() => last().onerror?.({ error: "interrupted" }))
  expect(r.current.status).toBe("error")
})
it("recovers a missing end", () => {
  const r = setup()
  act(() => r.current.play())
  act(() => vi.advanceTimersByTime(7200))
  expect(last().text).toBe(sentences[1])
})
it("pauses the watchdog", () => {
  const r = setup()
  act(() => {
    r.current.play()
    r.current.pause()
    vi.advanceTimersByTime(10000)
  })
  expect(synth.speak).toHaveBeenCalledTimes(1)
  act(() => r.current.resume())
  expect(r.current.status).toBe("speaking")
})
