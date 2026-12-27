"use client"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { chunkText } from "@/lib/chunkText"
import { nearest, sentenceStarts } from "@/lib/splitSentences"
import { normalizeText, pronounce } from "@/lib/normalize"
import { PACING_PROFILES } from "@/lib/exportText"
import { masterChunk } from "@/lib/wav"
import { getKokoroVoice } from "@/lib/voices"
import { bundled } from "./useWav"
import { useSettingsStore } from "@/store/useSettingsStore"

export type NeuralStatus = "idle" | "loading" | "speaking" | "paused" | "error"

type WorkerMsg =
  | { kind: "loading"; requestId: number; loaded?: number; total?: number; isolated?: boolean }
  | { kind: "ready" | "start" | "done"; requestId: number; isolated?: boolean }
  | { kind: "audio"; requestId: number; index: number; audio: Float32Array; rate: number }
  | { kind: "error"; requestId: number; stage: string; reason: string }

const SPEAK_ERROR_NON_ENGLISH =
  "Studio Kokoro voices support English. Switch to Device voice for other scripts."

const PREVIEW_TEXT = "Hello, welcome to VoiceDesk."

export function useNeuralSpeech(text: string, sentences: string[]) {
  const settings = useSettingsStore()
  const [status, setStatus] = useState<NeuralStatus>("idle")
  const [loadingMsg, setLoadingMsg] = useState("")
  const [loadingFraction, setLoadingFraction] = useState<number | undefined>(undefined)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [currentSentenceIndex, setSentenceIndex] = useState(0)
  const [error, setError] = useState("")
  const [finished, setFinished] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [previewVoiceId, setPreviewVoiceId] = useState<string | null>(null)

  const starts = useMemo(() => sentenceStarts(text, sentences), [text, sentences])

  const workerRef = useRef<Worker | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  const gainRef = useRef<GainNode | null>(null)
  const lowShelfRef = useRef<BiquadFilterNode | null>(null)
  const highShelfRef = useRef<BiquadFilterNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const reqIdRef = useRef(0)
  const activeRunRef = useRef(0)
  const queueRef = useRef<{ audio: Float32Array; rate: number; pauseMs: number }[]>([])
  const playingAudioRef = useRef(false)
  const doneGeneratingRef = useRef(false)
  const activeSentenceRef = useRef(0)
  const sentenceQueueRef = useRef<number[]>([])
  const statusRef = useRef<NeuralStatus>("idle")
  const fadeRef = useRef(1)
  const previewCacheRef = useRef<Map<string, { audio: Float32Array; rate: number }>>(new Map())

  const sentencesRef = useRef(sentences)
  const startsRef = useRef(starts)
  useEffect(() => {
    sentencesRef.current = sentences
    startsRef.current = starts
  }, [sentences, starts])

  useEffect(() => {
    statusRef.current = status
  }, [status])

  // Show an honest elapsed-seconds counter while the model is warming up or synthesizing.
  useEffect(() => {
    if (status !== "loading") {
      setElapsedSec(0)
      return
    }
    const start = Date.now()
    setElapsedSec(0)
    const timer = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000))
    }, 1000)
    return () => clearInterval(timer)
  }, [status])

  const ensureAudioGraph = useCallback(() => {
    if (!ctxRef.current) {
      const ctx = new AudioContext()
      const low = ctx.createBiquadFilter()
      low.type = "lowshelf"
      low.frequency.value = 185
      const high = ctx.createBiquadFilter()
      high.type = "highshelf"
      high.frequency.value = 6500
      const gain = ctx.createGain()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.72

      low.connect(high)
      high.connect(gain)
      gain.connect(analyser)
      analyser.connect(ctx.destination)

      ctxRef.current = ctx
      lowShelfRef.current = low
      highShelfRef.current = high
      gainRef.current = gain
      analyserRef.current = analyser
    }
    const { volume, warmth } = useSettingsStore.getState()
    if (gainRef.current) gainRef.current.gain.value = volume * fadeRef.current
    if (lowShelfRef.current) lowShelfRef.current.gain.value = warmth ? 2.4 : 0
    if (highShelfRef.current) highShelfRef.current.gain.value = warmth ? -1.6 : 0
    return ctxRef.current
  }, [])

  // Keep live volume and warmth EQ updated in real time while speaking.
  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.value = settings.volume * fadeRef.current
    if (lowShelfRef.current) lowShelfRef.current.gain.value = settings.warmth ? 2.4 : 0
    if (highShelfRef.current) highShelfRef.current.gain.value = settings.warmth ? -1.6 : 0
  }, [settings.volume, settings.warmth])

  const clearPlayback = useCallback((cancelWorker = true) => {
    clearTimeout(pauseTimerRef.current)
    queueRef.current = []
    playingAudioRef.current = false
    doneGeneratingRef.current = false
    if (cancelWorker && workerRef.current) {
      workerRef.current.postMessage({ kind: "cancel", requestId: reqIdRef.current })
    }
    if (sourceRef.current) {
      try {
        sourceRef.current.onended = null
        sourceRef.current.stop()
      } catch {
        // Source may already be stopped.
      }
      sourceRef.current.disconnect()
      sourceRef.current = null
    }
  }, [])

  const stop = useCallback(() => {
    activeRunRef.current++
    clearPlayback(true)
    setStatus("idle")
    setLoadingMsg("")
    setLoadingFraction(undefined)
    setError("")
    setFinished(false)
    setPreviewing(false)
    setPreviewVoiceId(null)
  }, [clearPlayback])

  const previewingRef = useRef(false)
  useEffect(() => {
    previewingRef.current = previewing
  }, [previewing])

  const startSentenceRef = useRef<((index: number, runId: number) => void) | null>(null)

  const playNextBuffer = useCallback(
    function playNext(runId: number) {
      if (activeRunRef.current !== runId) return
      const item = queueRef.current.shift()
      if (!item) {
        playingAudioRef.current = false
        if (doneGeneratingRef.current) {
          const nextIndex = sentenceQueueRef.current.shift()
          if (nextIndex !== undefined) {
            startSentenceRef.current?.(nextIndex, runId)
          } else {
            const wasPreview = previewingRef.current
            setPreviewing(false)
            setPreviewVoiceId(null)
            setStatus("idle")
            if (!wasPreview) setFinished(true)
          }
        }
        return
      }
      try {
        const ctx = ensureAudioGraph()
        const processed = useSettingsStore.getState().smoothAudio
          ? masterChunk(item.audio, item.rate, true)
          : item.audio
        const buffer = ctx.createBuffer(1, processed.length, item.rate)
        buffer.copyToChannel(new Float32Array(processed), 0)
        const src = ctx.createBufferSource()
        src.buffer = buffer
        src.connect(lowShelfRef.current ?? ctx.destination)
        sourceRef.current = src
        playingAudioRef.current = true
        setStatus("speaking")
        src.onended = () => {
          if (activeRunRef.current !== runId) return
          sourceRef.current = null
          if (
            item.pauseMs > 0 &&
            (queueRef.current.length > 0 ||
              !doneGeneratingRef.current ||
              sentenceQueueRef.current.length > 0)
          ) {
            pauseTimerRef.current = setTimeout(() => playNext(runId), item.pauseMs)
          } else {
            playNext(runId)
          }
        }
        void ctx
          .resume()
          .then(() => {
            if (activeRunRef.current !== runId) return
            src.start()
          })
          .catch(() => {
            if (activeRunRef.current !== runId) return
            clearPlayback(true)
            setStatus("error")
            setError("Browser blocked audio playback. Click Play again to allow sound.")
          })
      } catch (e) {
        clearPlayback(true)
        setPreviewing(false)
        setPreviewVoiceId(null)
        setStatus("error")
        setError(e instanceof Error ? e.message : "Could not play synthesized audio.")
      }
    },
    [clearPlayback, ensureAudioGraph],
  )

  const getWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current
    const worker = new Worker("/wav-worker.mjs", { type: "module" })
    worker.onerror = () => {
      worker.terminate()
      workerRef.current = null
      clearPlayback(false)
      setPreviewing(false)
      setPreviewVoiceId(null)
      setStatus("error")
      setError("Studio speech engine crashed. Reload VoiceDesk or switch to Device voice.")
    }
    workerRef.current = worker
    return worker
  }, [clearPlayback])

  const runChunks = useCallback(
    (
      chunks: { text: string; pauseMs: number }[],
      voice: string,
      runId: number,
      onAudio?: (audio: Float32Array, rate: number) => void,
    ) => {
      const worker = getWorker()
      const reqId = ++reqIdRef.current
      const s = useSettingsStore.getState()
      const label = getKokoroVoice(voice).name
      doneGeneratingRef.current = false
      queueRef.current = []

      worker.onmessage = ({ data }: MessageEvent<WorkerMsg>) => {
        if (data.requestId !== reqId || activeRunRef.current !== runId) return
        if (data.kind === "loading") {
          setStatus("loading")
          setLoadingMsg(
            data.loaded
              ? `Loading model · ${(data.loaded / 1e6).toFixed(1)} MB`
              : `Warming up ${label}…`,
          )
          setLoadingFraction(
            data.loaded && data.total ? Math.min(1, data.loaded / data.total) : undefined,
          )
        } else if (data.kind === "ready") {
          setLoadingMsg(`Synthesizing ${label}…`)
          setLoadingFraction(undefined)
        } else if (data.kind === "start") {
          setLoadingMsg(`Synthesizing ${label}…`)
        } else if (data.kind === "audio") {
          onAudio?.(data.audio, data.rate)
          const pauseMs = chunks[data.index]?.pauseMs ?? 0
          queueRef.current.push({ audio: data.audio, rate: data.rate, pauseMs })
          if (!playingAudioRef.current && statusRef.current !== "paused") {
            playNextBuffer(runId)
          }
        } else if (data.kind === "done") {
          doneGeneratingRef.current = true
          if (!playingAudioRef.current && queueRef.current.length === 0) {
            playNextBuffer(runId)
          }
        } else if (data.kind === "error") {
          clearPlayback(false)
          setPreviewing(false)
          setPreviewVoiceId(null)
          setStatus("error")
          setError(
            data.stage === "model"
              ? "Could not load the Studio model. Check storage/connection or switch to Device voice."
              : "Could not synthesize this passage. Try shorter English text or switch to Device voice.",
          )
        }
      }

      worker.postMessage({
        requestId: reqId,
        chunks: chunks.map((c) => c.text),
        device: "wasm",
        speed: s.rate,
        voice,
        bundled,
      })
    },
    [clearPlayback, getWorker, playNextBuffer],
  )

  const startSentence = useCallback(
    (index: number, runId: number) => {
      if (activeRunRef.current !== runId) return
      const s = useSettingsStore.getState()
      const all = sentencesRef.current
      let raw = ""
      let spoken = ""
      let i = index
      while (i < all.length) {
        raw = all[i]
        spoken = pronounce(s.cleanup ? normalizeText(raw, s.rules) : raw, s.dict).trim()
        if (spoken) break
        i++
      }
      if (i >= all.length) {
        setPreviewing(false)
        setPreviewVoiceId(null)
        setStatus("idle")
        setFinished(true)
        return
      }
      if (/[\p{L}]/u.test(spoken.replace(/\p{Script=Latin}/gu, ""))) {
        clearPlayback(true)
        setStatus("error")
        setError(SPEAK_ERROR_NON_ENGLISH)
        return
      }
      activeSentenceRef.current = i
      setSentenceIndex(i)
      sentenceQueueRef.current = Array.from(
        { length: Math.max(0, all.length - i - 1) },
        (_, k) => i + 1 + k,
      )

      const profile = PACING_PROFILES[s.pacing]
      const parts = chunkText([spoken], 180)
      const isParagraphEnd =
        i + 1 < all.length && startsRef.current[i + 1] - startsRef.current[i] - raw.length >= 2
      const chunks = parts.map((part, idx) => {
        const last = idx === parts.length - 1
        let pauseMs = profile.clauseMs
        if (last) {
          if (isParagraphEnd) pauseMs = profile.paragraphMs
          else if (/[?!]["”’)]*$/.test(part)) pauseMs = profile.questionMs
          else pauseMs = profile.sentenceMs
        }
        return { text: part, pauseMs: i === all.length - 1 && last ? 0 : pauseMs }
      })
      runChunks(chunks, s.kokoroVoice, runId)
    },
    [clearPlayback, runChunks],
  )

  useEffect(() => {
    startSentenceRef.current = startSentence
  }, [startSentence])

  const speakFromSentence = useCallback(
    (index: number) => {
      if (!sentencesRef.current.length) return
      const safeIndex = Math.min(Math.max(0, index), sentencesRef.current.length - 1)
      const runId = ++activeRunRef.current
      clearPlayback(true)
      setError("")
      setFinished(false)
      setPreviewing(false)
      setPreviewVoiceId(null)
      setStatus("loading")
      setLoadingMsg(`Synthesizing ${getKokoroVoice(useSettingsStore.getState().kokoroVoice).name}…`)
      try {
        const ctx = ensureAudioGraph()
        void ctx.resume()
      } catch {
        // Error will be surfaced cleanly in playNextBuffer if AudioContext fails.
      }
      startSentence(safeIndex, runId)
    },
    [clearPlayback, ensureAudioGraph, startSentence],
  )

  const previewVoice = useCallback(
    (voiceId: string) => {
      const runId = ++activeRunRef.current
      clearPlayback(true)
      setError("")
      setFinished(false)
      setPreviewing(true)
      setPreviewVoiceId(voiceId)
      sentenceQueueRef.current = []
      try {
        const ctx = ensureAudioGraph()
        void ctx.resume()
      } catch {
        // Handled below in playNextBuffer.
      }
      // Play cached preview instantly if we already synthesized this voice.
      const cached = previewCacheRef.current.get(voiceId)
      if (cached) {
        doneGeneratingRef.current = true
        queueRef.current = [{ audio: cached.audio, rate: cached.rate, pauseMs: 0 }]
        playNextBuffer(runId)
        return
      }
      const label = getKokoroVoice(voiceId).name
      setStatus("loading")
      setLoadingMsg(`Synthesizing ${label} preview…`)
      runChunks([{ text: PREVIEW_TEXT, pauseMs: 0 }], voiceId, runId, (audio, rate) => {
        previewCacheRef.current.set(voiceId, { audio: new Float32Array(audio), rate })
      })
    },
    [clearPlayback, ensureAudioGraph, playNextBuffer, runChunks],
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
    void ctxRef.current?.resume().then(() => {
      if (!playingAudioRef.current && queueRef.current.length > 0) {
        playNextBuffer(activeRunRef.current)
      }
    })
  }, [playNextBuffer])

  const seek = useCallback(
    (index: number) => {
      const safe = Math.min(Math.max(0, index), Math.max(0, sentencesRef.current.length - 1))
      if (statusRef.current === "speaking" || statusRef.current === "loading") {
        speakFromSentence(safe)
      } else {
        stop()
        activeSentenceRef.current = safe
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
      activeRunRef.current++
      clearPlayback(false)
      workerRef.current?.terminate()
      workerRef.current = null
      void ctxRef.current?.close()
    },
    [clearPlayback],
  )

  const displayMsg =
    status === "loading" && loadingMsg
      ? elapsedSec > 0
        ? `${loadingMsg} (${elapsedSec}s)`
        : loadingMsg
      : loadingMsg

  return {
    status,
    loadingMsg: displayMsg,
    loadingFraction,
    elapsedSec,
    currentSentenceIndex,
    error,
    finished,
    previewing,
    previewVoiceId,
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
