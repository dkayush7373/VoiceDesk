"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { Recording } from "@/lib/wav"
import { exportSegments, type Pacing } from "@/lib/exportText"
import { useSettingsStore } from "@/store/useSettingsStore"

export const bundled = process.env.NEXT_PUBLIC_KOKORO_BUNDLED === "true"
type Update =
  | { kind: "loading"; loaded?: number; total?: number }
  | { kind: "ready" | "start" | "done" }
  | { kind: "audio"; index?: number; audio: Float32Array; rate: number }
  | { kind: "error"; stage: string; reason: string }
type Progress = { message: string; fraction?: number }
export type ExportMeta = {
  durationSeconds: number
  sizeBytes: number
  sampleRate: number
  voice: string
}

export function useWav() {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState("")
  const [url, setUrl] = useState("")
  const [meta, setMeta] = useState<ExportMeta | null>(null)
  const current = useRef<Worker | null>(null)
  const release = useCallback(() => {
    current.current?.terminate()
    current.current = null
  }, [])
  useEffect(() => release, [release])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )

  function cancel() {
    release()
    setProgress(null)
  }
  function reset() {
    cancel()
    setError("")
    setUrl("")
    setMeta(null)
  }
  function start(
    text: string,
    device: "wasm" | "webgpu",
    options?: { voice?: string; pacing?: Pacing; smooth?: boolean },
  ) {
    reset()
    const settings = useSettingsStore.getState()
    const voice = options?.voice ?? settings.kokoroVoice
    const pacing = options?.pacing ?? settings.pacing
    const smooth = options?.smooth ?? settings.smoothAudio
    const recording = new Recording()
    let completed = 0
    function fail(message: string) {
      cancel()
      setError(message)
    }
    try {
      const segments = exportSegments(text, settings, pacing)
      const worker = new Worker("/wav-worker.mjs", { type: "module" })
      current.current = worker
      setProgress({ message: "Starting the local speech engine…" })
      worker.onerror = () => {
        if (worker === current.current)
          fail("Speech worker unavailable. Reload VoiceDesk in a modern browser and try again.")
      }
      worker.onmessage = ({ data }: MessageEvent<Update>) => {
        if (worker !== current.current) return
        try {
          switch (data.kind) {
            case "loading": {
              const { loaded, total } = data
              setProgress({
                message: loaded
                  ? "Loading voice model · " + (loaded / 1e6).toFixed(1) + " MB"
                  : "Loading voice model…",
                fraction: loaded && total ? Math.min(1, loaded / total) : undefined,
              })
              break
            }
            case "ready":
              setProgress({ message: "Synthesizing audio…" })
              break
            case "start":
              setProgress({ message: "Generating speech · 0 of " + segments.length, fraction: 0 })
              break
            case "audio": {
              const pauseMs = segments[data.index ?? completed]?.pauseMs ?? 0
              recording.add(data.audio, data.rate, { pauseMs, smooth })
              completed++
              setProgress({
                message: "Generating speech · " + completed + " of " + segments.length,
                fraction: completed / segments.length,
              })
              break
            }
            case "done": {
              if (completed !== segments.length)
                throw new Error("Incomplete recording. Please try again.")
              const blob = recording.finish()
              setMeta({
                durationSeconds: recording.durationSeconds,
                sizeBytes: blob.size,
                sampleRate: recording.sampleRate,
                voice,
              })
              setUrl(URL.createObjectURL(blob))
              cancel()
              break
            }
            case "error":
              fail(
                device === "webgpu"
                  ? "WebGPU could not finish. Switch to CPU and try again."
                  : data.stage === "model"
                    ? "Model unavailable. Check your connection, available memory and browser storage."
                    : "Local generation failed. Try a shorter English passage or another browser.",
              )
          }
        } catch (e) {
          fail(e instanceof Error ? e.message : "Failed to assemble the WAV.")
        }
      }
      worker.postMessage({
        chunks: segments.map((s) => s.text),
        device,
        bundled,
        voice,
        speed: settings.rate,
      })
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to start the speech engine.")
    }
  }
  return { progress, error, url, meta, start, cancel, reset }
}
