"use client"
import { useEffect, useState, useSyncExternalStore } from "react"
const query = "(prefers-reduced-motion: reduce)"
function subscribe(fn: () => void) {
  const media = window.matchMedia?.(query)
  media?.addEventListener("change", fn)
  return () => media?.removeEventListener("change", fn)
}
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? true,
    () => true,
  )
}
export function useVoices() {
  const [state, set] = useState<{
    voices: SpeechSynthesisVoice[]
    available: boolean
    loading: boolean
  }>({ voices: [], available: true, loading: true })
  useEffect(() => {
    const synth = window.speechSynthesis
    if (!synth || !window.SpeechSynthesisUtterance) {
      set({ voices: [], available: false, loading: false })
      return
    }
    let tried = false
    function load() {
      let voices: SpeechSynthesisVoice[] = []
      try {
        voices = Array.from(new Map(synth.getVoices().map((v) => [v.voiceURI, v])).values())
      } catch {
        tried = true
      }
      set({ voices, available: true, loading: !tried && !voices.length })
    }
    synth.addEventListener("voiceschanged", load)
    load()
    const timer = setTimeout(() => {
      tried = true
      load()
    }, 500)
    return () => {
      clearTimeout(timer)
      synth.removeEventListener("voiceschanged", load)
    }
  }, [])
  return state
}
