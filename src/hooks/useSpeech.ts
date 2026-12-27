"use client"
import { useEffect, useMemo, useRef, useState } from "react"
import { lazyChunks } from "@/lib/chunkText"
import { nearest, sentenceStarts } from "@/lib/splitSentences"
import { normalizeText, pronounce } from "@/lib/normalize"
import { useSettingsStore, type Settings } from "@/store/useSettingsStore"
import { useVoices } from "./useVoices"
import { voiceLang } from "@/lib/detectLanguage"
import { fallbackCodesFor, getLanguage } from "@/lib/languages"

type Status = "idle" | "speaking" | "paused" | "error"
type State = {
  status: Status
  currentSentenceIndex: number
  currentWordRange: [number, number] | null
  error: string
  previewing: boolean
  finished: boolean
}
const idle: State = {
  status: "idle",
  currentSentenceIndex: 0,
  currentWordRange: null,
  error: "",
  previewing: false,
  finished: false,
}
type Input = {
  sentences: string[]
  starts: number[]
  selectedVoice?: SpeechSynthesisVoice
  settings: Settings
}
const speakable = (sentence: string, s: Settings, isEnglish: boolean) =>
  pronounce(isEnglish && s.cleanup ? normalizeText(sentence, s.rules) : sentence, s.dict)

const NATURAL_HINT =
  /natural|neural|enhanced|premium|studio|aria|jenny|guy|sonia|libby|samantha|ava|allison|serena|daniel|moira|karen|rishi|veena|lekha/i
const ROBOT_HINT = /espeak|festival|mbrola|desktop/i

function voiceRank(v: SpeechSynthesisVoice): number {
  let score = v.default ? 1 : 0
  if (NATURAL_HINT.test(v.name)) score += 10
  if (ROBOT_HINT.test(v.name)) score -= 3
  return score
}

const PREVIEW_PHRASES: Record<string, string> = {
  hi: "नमस्ते। VoiceDesk में आपका स्वागत है।",
  kn: "ನಮಸ್ಕಾರ. VoiceDesk ಗೆ ಸ್ವಾಗತ.",
  ta: "வணக்கம். VoiceDesk-க்கு வரவேற்கிறோம்.",
  te: "నమస్కారం. VoiceDesk కి స్వాగతం.",
  ml: "നമസ്കാരം. VoiceDesk-ലേക്ക് സ്വാഗതം.",
  bn: "নমস্কার। VoiceDesk-এ আপনাকে স্বাগতম।",
  gu: "નમસ્તે. VoiceDesk માં આપનું સ્વાગત છે.",
  pa: "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ। VoiceDesk ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ।",
  es: "Bienvenido a VoiceDesk. Esta es una vista previa de mi voz.",
  fr: "Bienvenue sur VoiceDesk. Ceci est un aperçu de ma voix.",
  de: "Willkommen bei VoiceDesk. Dies ist eine Vorschau meiner Stimme.",
  ja: "VoiceDeskへようこそ。これは音声のプレビューです。",
  ko: "VoiceDesk에 오신 것을 환영합니다. 음성 미리듣기입니다.",
  zh: "欢迎使用 VoiceDesk。这是我的声音预览。",
  ar: "مرحبًا بك في VoiceDesk. هذه معاينة لصوتي.",
  ru: "Добро пожаловать в VoiceDesk. Это предварительный просмотр голоса.",
}

// Each session owns exactly one utterance. Retired callbacks cannot advance a new session.
function controller(read: () => Input, render: (state: State) => void) {
  let state = idle,
    active: SpeechSynthesisUtterance | null = null,
    version = 0,
    readyAt = 0
  let rearm = () => {}
  let timer: ReturnType<typeof setTimeout>,
    frame = 0
  let pending: (() => void) | undefined,
    fade = 1
  function patch(update: Partial<State>) {
    state = { ...state, ...update }
    render(state)
  }
  function clear() {
    version++
    clearTimeout(timer)
    if (frame) cancelAnimationFrame(frame)
    pending = undefined
  }
  function cancel() {
    clear()
    if (active) {
      active = null
      window.speechSynthesis.cancel()
      readyAt = Date.now() + 75
    }
  }
  function safeStart(fn: () => void, delay = 0) {
    const wait = Math.max(delay, readyAt - Date.now())
    pending = fn
    if (state.status === "paused") return
    if (wait > 0) timer = setTimeout(fn, wait)
    else fn()
  }
  function fail(error: string) {
    cancel()
    patch({ ...idle, status: "error", error, currentSentenceIndex: state.currentSentenceIndex })
  }
  function say(
    text: string,
    voice: SpeechSynthesisVoice,
    offset: number,
    done: () => void,
    retry = 0,
  ) {
    const { allowOnlineVoices } = read().settings
    if (!voice.localService && !allowOnlineVoices)
      return fail("Enable browser online voices in Voice Studio or choose a local voice.")
    const token = ++version
    pending = () => say(text, voice, offset, done, retry)
    const { rate, pitch, volume } = read().settings
    const utterance = new SpeechSynthesisUtterance(text)
    active = utterance
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.rate = rate
    utterance.pitch = pitch
    utterance.volume = volume * fade
    const valid = () => version === token && active === utterance
    const watchdog = () => {
      clearTimeout(timer)
      timer = setTimeout(
        () => {
          if (!valid() || state.status !== "speaking") return
          cancel()
          safeStart(done)
        },
        Math.max(7000, 3000 + (text.length * 155) / rate),
      )
    }
    rearm = watchdog
    utterance.onboundary = (e) => {
      if (!valid() || e.name !== "word" || offset < 0 || state.status !== "speaking") return
      const len = e.charLength || text.slice(e.charIndex).match(/^\S+/)?.[0].length || 0
      if (!len) return
      if (frame) cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (valid()) patch({ currentWordRange: [offset + e.charIndex, offset + e.charIndex + len] })
      })
    }
    utterance.onend = () => {
      if (!valid()) return
      active = null
      clear()
      safeStart(done)
    }
    utterance.onerror = (e) => {
      if (!valid()) return
      active = null
      clear()
      if (["interrupted", "canceled"].includes(e.error) && retry === 0) {
        safeStart(() => say(text, voice, offset, done, 1), 90)
      } else
        fail(
          e.error === "not-allowed"
            ? "Tap Play to start reading."
            : "Speech stopped (" + e.error + "). Select another local voice or try again.",
        )
    }
    try {
      watchdog()
      window.speechSynthesis.speak(utterance)
    } catch {
      fail("This device could not start speech. Please try another local voice.")
    }
  }
  function sentence(index: number) {
    const { sentences, settings, selectedVoice, starts } = read()
    if (!selectedVoice) return fail("Select an installed local voice first.")
    const isEnglish = voiceLang(selectedVoice.lang) === "en"
    let spoken = ""
    while (index < sentences.length) {
      spoken = speakable(sentences[index], settings, isEnglish)
      if (spoken.trim()) break
      index++
    }
    if (index >= sentences.length) {
      patch({ ...idle, finished: true, currentSentenceIndex: Math.max(0, sentences.length - 1) })
      return
    }
    patch({ currentSentenceIndex: index, currentWordRange: null })
    // CJK and Google online voices cut off long utterances; keep chunks tighter for them.
    const maxChars =
      fade < 1 ? 26 : !selectedVoice.localService || /^(zh|ja|ko)$/.test(voiceLang(selectedVoice.lang)) ? 80 : 200
    const parts = lazyChunks([spoken], maxChars)
    let position = 0
    function nextChunk() {
      const part = parts.next()
      if (part.done) {
        const paragraph =
          starts[index + 1] - starts[index] - sentences[index].length >= 2 ||
          /^#/.test(sentences[index])
        safeStart(() => sentence(index + 1), paragraph ? 420 : 0)
        return
      }
      const offset = spoken.indexOf(part.value, position)
      position = offset + part.value.length
      patch({ currentWordRange: null })
      say(part.value, selectedVoice!, spoken === sentences[index] ? offset : -1, nextChunk)
    }
    nextChunk()
  }
  function start(index: number) {
    if (typeof window === "undefined" || !window.speechSynthesis || !read().sentences[index]) return
    cancel()
    patch({ ...idle, status: "speaking", currentSentenceIndex: index })
    safeStart(() => sentence(index))
  }
  function stop() {
    cancel()
    patch(idle)
  }
  function pause() {
    if (state.status !== "speaking") return
    clearTimeout(timer)
    patch({ status: "paused" })
    if (active) window.speechSynthesis.pause()
  }
  function resume() {
    if (state.status !== "paused") return
    patch({ status: "speaking" })
    if (!active) {
      if (pending) safeStart(pending)
      return
    }
    const synth = window.speechSynthesis,
      token = version
    synth.resume()
    timer = setTimeout(() => {
      if (token !== version || !active || state.status !== "speaking") return
      const restart = pending
      if (!synth.speaking || synth.paused) {
        cancel()
        if (restart) safeStart(restart)
      } else {
        rearm()
      }
    }, 200)
  }
  function previewVoice(v: SpeechSynthesisVoice) {
    if (!v.localService && !read().settings.allowOnlineVoices) return
    cancel()
    const index = state.currentSentenceIndex
    patch({ ...idle, status: "speaking", previewing: true, currentSentenceIndex: index })
    const code = voiceLang(v.lang)
    const phrase =
      getLanguage(code)?.previewPhrase ??
      PREVIEW_PHRASES[code] ??
      "Welcome to VoiceDesk. This is a preview of my voice."
    safeStart(() => say(phrase, v, -1, () => patch({ ...idle, currentSentenceIndex: index })))
  }
  return {
    play: () => start(state.finished ? 0 : state.currentSentenceIndex),
    pause,
    resume,
    stop,
    previewVoice,
    next: () => start(state.currentSentenceIndex + 1),
    previous: () => start(state.currentSentenceIndex - 1),
    speakFromSentence: start,
    speakFromCharIndex: (i: number) => start(nearest(read().starts, i)),
    seek: (i: number) => {
      if (state.status === "speaking") start(i)
      else {
        cancel()
        patch({ ...idle, currentSentenceIndex: i })
      }
    },
    setFade: (n: number) => {
      fade = n
    },
    dispose: cancel,
  }
}
export function useSpeech(text: string, sentences: string[], language: string | null = null) {
  const { available, loading, voices } = useVoices()
  const settings = useSettingsStore()
  const [state, set] = useState(idle)
  const starts = useMemo(() => sentenceStarts(text, sentences), [text, sentences])
  const usable = voices.filter((v) => v.localService || settings.allowOnlineVoices)
  const allowedLangs = language ? fallbackCodesFor(language) : []
  const matches = usable.filter((v) => !language || allowedLangs.includes(voiceLang(v.lang)))
  const ranked = [...matches].sort((a, b) => {
    // Prefer exact primary language over fallback, then local over online, then natural voices.
    const langOrder =
      language
        ? allowedLangs.indexOf(voiceLang(a.lang)) - allowedLangs.indexOf(voiceLang(b.lang))
        : 0
    if (langOrder !== 0) return langOrder
    if (a.localService !== b.localService) return a.localService ? -1 : 1
    return voiceRank(b) - voiceRank(a)
  })
  const selectedVoice =
    matches.find((v) => v.voiceURI === settings.voice) ?? ranked[0]
  const current = useRef<Input>({ sentences, starts, settings, selectedVoice })
  useEffect(() => {
    current.current = { sentences, starts, settings, selectedVoice }
  }, [sentences, starts, settings, selectedVoice])
  const [actions] = useState(() => controller(() => current.current, set))
  useEffect(() => actions.dispose, [actions])
  useEffect(() => {
    actions.stop()
  }, [text, actions])
  const status = !available ? "unsupported" : loading ? "loading-voices" : state.status
  return {
    ...state,
    ...actions,
    status,
    voices,
    selectedVoice,
    rate: settings.rate,
    pitch: settings.pitch,
    volume: settings.volume,
    progress: state.finished ? 1 : state.currentSentenceIndex / Math.max(1, sentences.length),
  }
}
