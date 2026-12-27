import { afterEach, beforeEach, vi } from "vitest"
import { cleanup } from "@testing-library/react"

export class Utterance extends EventTarget {
  constructor(public text: string) {
    super()
  }
  onend?: () => void
  onerror?: (event: { error: string }) => void
  onboundary?: (event: { name: string; charIndex: number; charLength: number }) => void
}
export const local = {
  voiceURI: "test",
  name: "Test",
  lang: "en-US",
  localService: true,
  default: true,
} as SpeechSynthesisVoice
export const synth = Object.assign(new EventTarget(), {
  speaking: false,
  paused: false,
  getVoices: vi.fn(() => [local]),
  speak: vi.fn((u: Utterance) => {
    synth.speaking = Boolean(u.text)
  }),
  pause: vi.fn(() => {
    synth.paused = true
  }),
  resume: vi.fn(() => {
    synth.paused = false
  }),
  cancel: vi.fn(() => {
    synth.speaking = false
    synth.paused = false
  }),
})
beforeEach(() => {
  vi.stubGlobal("speechSynthesis", synth)
  vi.stubGlobal("SpeechSynthesisUtterance", Utterance)
  localStorage.clear()
  synth.getVoices.mockReturnValue([local])
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
