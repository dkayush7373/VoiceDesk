"use client"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { nearest, sentenceStarts } from "@/lib/splitSentences"
import { normalizeText, pronounce } from "@/lib/normalize"
import { PACING_PROFILES } from "@/lib/exportText"
import { cloudVoicesForLang, getCloudVoice } from "@/lib/cloudVoices"
import { getLanguage } from "@/lib/languages"
import { useSettingsStore } from "@/store/useSettingsStore"

export type CloudStatus = "idle" | "loading" | "speaking" | "paused" | "error"

export function useCloudSpeech(text: string, sentences: string[], lang: string | null) {
  const settings = useSettingsStore()
  const [available, setAvailable] = useState<boolean | null>(null)
  const [status, setStatus] = useState<CloudStatus>("idle")
  const [loadingMsg, setLoadingMsg] = useState("")
  const [currentSentenceIndex, setSentenceIndex] = useState(0)
  const [error, setError] = useState("")
  const [finished, setFinished] = useState(false)
  const [previewing, setPreviewing] = useState(false)

  const starts = useMemo(() => sentenceStarts(text, sentences), [text, sentences])

  const ctxRef = useRef<AudioContext | null>(null)
  const gainRef = useRef<GainNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const runRef = useRef(0)
  const fadeRef = useRef(1)
  const statusRef = useRef<CloudStatus>("idle")
  const sentencesRef = useRef(sentences)
  const startsRef = useRef(starts)
  const cacheRef = useRef<Map<string, ArrayBuffer>>(new Map())

  useEffect(() => {
    sentencesRef.current = sentences
    startsRef.current = starts
  }, [sentences, starts])

  useEffect(() => {
    statusRef.current = status
  }, [status])

  // Check once on mount whether the local Python neural bridge is running.
  const checkBridge = useCallback(async () => {
    try {
      const res = await fetch("/api/cloud-tts?check=1", { cache: "no-store" })
      const ok = res.ok
      setAvailable(ok)
      return ok
    } catch {
      setAvailable(false)
      return false
    }
  }, [])

  useEffect(() => {
    void checkBridge()
  }, [checkBridge])

  const ensureAudio = useCallback(() => {
    if (!ctxRef.current) {
      const ctx = new AudioContext()
      const gain = ctx.createGain()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.72
      gain.connect(analyser)
      analyser.connect(ctx.destination)
      ctxRef.current = ctx
      gainRef.current = gain
      analyserRef.current = analyser
    }
    if (gainRef.current) {
      gainRef.current.gain.value = useSettingsStore.getState().volume * fadeRef.current
    }
    return ctxRef.current
  }, [])

  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.value = settings.volume * fadeRef.current
  }, [settings.volume])

  const clearAudio = useCallback(() => {
    clearTimeout(pauseTimerRef.current)
    abortRef.current?.abort()
    abortRef.current = null
    if (sourceRef.current) {
      try {
        sourceRef.current.onended = null
        sourceRef.current.stop()
      } catch {
        // Source already stopped.
      }
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    runRef.current++
    clearAudio()
    setStatus("idle")
    setLoadingMsg("")
    setError("")
    setFinished(false)
    setPreviewing(false)
  }, [clearAudio])

  const fetchAudio = useCallback(async (phrase: string, voiceId: string, rate: number, signal: AbortSignal) => {
    const key = `${voiceId}|${rate.toFixed(2)}|${phrase}`
    const hit = cacheRef.current.get(key)
    if (hit) return hit.slice(0)
    const res = await fetch("/api/cloud-tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: phrase, voice: voiceId, rate, pitch: 1 }),
      signal,
    })
    if (!res.ok) {
      const payload = (await res.json().catch(() => null)) as { error?: string } | null
      throw new Error(payload?.error || "Cloud HD speech unavailable.")
    }
    const buf = await res.arrayBuffer()
    if (cacheRef.current.size > 40) {
      const first = cacheRef.current.keys().next().value
      if (first) cacheRef.current.delete(first)
    }
    cacheRef.current.set(key, buf.slice(0))
    return buf
  }, [])

  const matchingVoices = useMemo(() => cloudVoicesForLang(lang), [lang])
  const selectedVoice = useMemo(() => {
    const exact = matchingVoices.find((v) => v.id === settings.cloudVoice)
    return exact ?? matchingVoices[0] ?? getCloudVoice(settings.cloudVoice)
  }, [matchingVoices, settings.cloudVoice])

  const speakSentence = useCallback(
    async function run(index: number, runId: number) {
      if (runRef.current !== runId) return
      const s = useSettingsStore.getState()
      const all = sentencesRef.current
      let i = index
      let raw = ""
      let spoken = ""
      const activeVoice =
        cloudVoicesForLang(lang).find((v) => v.id === s.cloudVoice) ??
        cloudVoicesForLang(lang)[0] ??
        getCloudVoice(s.cloudVoice)
      const isEnglish = activeVoice.lang === "en"

      while (i < all.length) {
        raw = all[i]
        spoken = pronounce(isEnglish && s.cleanup ? normalizeText(raw, s.rules) : raw, s.dict).trim()
        if (spoken) break
        i++
      }
      if (i >= all.length) {
        setPreviewing(false)
        setStatus("idle")
        setFinished(true)
        return
      }

      setSentenceIndex(i)
      setStatus("loading")
      setLoadingMsg(`Generating ${activeVoice.name}…`)

      const controller = new AbortController()
      abortRef.current = controller
      try {
        const ctx = ensureAudio()
        const buf = await fetchAudio(spoken, activeVoice.id, s.rate, controller.signal)
        if (runRef.current !== runId) return
        const decoded = await ctx.decodeAudioData(buf)
        if (runRef.current !== runId) return

        const src = ctx.createBufferSource()
        src.buffer = decoded
        src.connect(gainRef.current ?? ctx.destination)
        sourceRef.current = src
        setStatus("speaking")
        setLoadingMsg("")

        const profile = PACING_PROFILES[s.pacing]
        const isParaEnd =
          i + 1 < all.length && startsRef.current[i + 1] - startsRef.current[i] - raw.length >= 2
        const pauseMs =
          i === all.length - 1
            ? 0
            : isParaEnd
              ? profile.paragraphMs
              : /[?!]["”’)]*$/.test(spoken)
                ? profile.questionMs
                : profile.sentenceMs

        src.onended = () => {
          if (runRef.current !== runId) return
          sourceRef.current = null
          if (pauseMs > 0) {
            pauseTimerRef.current = setTimeout(() => void run(i + 1, runId), pauseMs)
          } else {
            void run(i + 1, runId)
          }
        }
        await ctx.resume()
        if (runRef.current === runId) src.start()
      } catch (e) {
        if (controller.signal.aborted || runRef.current !== runId) return
        setPreviewing(false)
        setStatus("error")
        setError(e instanceof Error ? e.message : "Cloud HD playback failed.")
      }
    },
    [ensureAudio, fetchAudio, lang],
  )

  const speakFromSentence = useCallback(
    (index: number) => {
      if (!sentencesRef.current.length) return
      const safe = Math.min(Math.max(0, index), sentencesRef.current.length - 1)
      const runId = ++runRef.current
      clearAudio()
      setError("")
      setFinished(false)
      setPreviewing(false)
      try {
        void ensureAudio().resume()
      } catch {
        // Surfaced cleanly below.
      }
      void speakSentence(safe, runId)
    },
    [clearAudio, ensureAudio, speakSentence],
  )

  const previewVoice = useCallback(
    async (voiceId: string) => {
      const voice = getCloudVoice(voiceId)
      const phrase =
        getLanguage(voice.lang)?.previewPhrase ??
        "Welcome to VoiceDesk. This is a preview of my voice."
      const runId = ++runRef.current
      clearAudio()
      setError("")
      setFinished(false)
      setPreviewing(true)
      setStatus("loading")
      setLoadingMsg(`Previewing ${voice.name}…`)
      const controller = new AbortController()
      abortRef.current = controller
      try {
        const ctx = ensureAudio()
        const buf = await fetchAudio(phrase, voice.id, useSettingsStore.getState().rate, controller.signal)
        if (runRef.current !== runId) return
        const decoded = await ctx.decodeAudioData(buf)
        if (runRef.current !== runId) return
        const src = ctx.createBufferSource()
        src.buffer = decoded
        src.connect(gainRef.current ?? ctx.destination)
        sourceRef.current = src
        setStatus("speaking")
        src.onended = () => {
          if (runRef.current !== runId) return
          sourceRef.current = null
          setPreviewing(false)
          setStatus("idle")
        }
        await ctx.resume()
        if (runRef.current === runId) src.start()
      } catch (e) {
        if (controller.signal.aborted || runRef.current !== runId) return
        setPreviewing(false)
        setStatus("error")
        setError(e instanceof Error ? e.message : "Could not preview voice.")
      }
    },
    [clearAudio, ensureAudio, fetchAudio],
  )

  const pause = useCallback(() => {
    if (statusRef.current !== "speaking") return
    clearTimeout(pauseTimerRef.current)
    setStatus("paused")
    void ctxRef.current?.suspend()
  }, [])

  const resume = useCallback(() => {
    if (statusRef.current !== "paused") return
    setStatus("speaking")
    void ctxRef.current?.resume()
  }, [])

  const seek = useCallback(
    (index: number) => {
      const safe = Math.min(Math.max(0, index), Math.max(0, sentencesRef.current.length - 1))
      if (statusRef.current === "speaking" || statusRef.current === "loading") {
        speakFromSentence(safe)
      } else {
        stop()
        setSentenceIndex(safe)
      }
    },
    [speakFromSentence, stop],
  )

  const setFade = useCallback((n: number) => {
    fadeRef.current = n
    if (gainRef.current) gainRef.current.gain.value = useSettingsStore.getState().volume * n
  }, [])

  const getAnalyser = useCallback(() => analyserRef.current, [])

  useEffect(() => {
    stop()
  }, [text, stop])

  useEffect(
    () => () => {
      runRef.current++
      clearAudio()
      void ctxRef.current?.close()
    },
    [clearAudio],
  )

  return {
    available,
    checkBridge,
    selectedVoice,
    matchingVoices,
    status,
    loadingMsg,
    currentSentenceIndex,
    error,
    finished,
    previewing,
    progress: finished ? 1 : currentSentenceIndex / Math.max(1, sentences.length),
    play: () => speakFromSentence(finished ? 0 : currentSentenceIndex),
    pause,
    resume,
    stop,
    next: () => speakFromSentence(currentSentenceIndex + 1),
    previous: () => speakFromSentence(currentSentenceIndex - 1),
    seek,
    speakFromSentence,
    speakFromCharIndex: (i: number) => speakFromSentence(nearest(startsRef.current, i)),
    previewVoice,
    setFade,
    getAnalyser,
  }
}
