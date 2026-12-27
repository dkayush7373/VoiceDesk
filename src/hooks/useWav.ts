"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { Recording } from "@/lib/wav"
import { exportChunks } from "@/lib/exportText"
import { useSettingsStore } from "@/store/useSettingsStore"

export const bundled = process.env.NEXT_PUBLIC_KOKORO_BUNDLED === "true"
type Update =
  | { kind: "loading"; loaded?: number; total?: number }
  | { kind: "start" | "done" }
  | { kind: "audio"; audio: Float32Array; rate: number }
  | { kind: "error"; stage: string; reason: string }
type Progress = { message: string; fraction?: number }
export function useWav() {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState("")
  const [url, setUrl] = useState("")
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
  }
  function start(text: string, device: "wasm" | "webgpu") {
    reset()
    const settings = useSettingsStore.getState()
    const recording = new Recording()
    let completed = 0
    function fail(message: string) {
      cancel()
      setError(message)
    }
    try {
      const chunks = exportChunks(text, settings)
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
            case "start":
              setProgress({ message: "Generating speech · 0 of " + chunks.length, fraction: 0 })
              break
            case "audio":
              recording.add(data.audio, data.rate)
              completed++
              setProgress({
                message: "Generating speech · " + completed + " of " + chunks.length,
                fraction: completed / chunks.length,
              })
              break
            case "done":
              if (completed !== chunks.length)
                throw new Error("Incomplete recording. Please try again.")
              setUrl(URL.createObjectURL(recording.finish()))
              cancel()
              break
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
      worker.postMessage({ chunks, device, bundled, speed: settings.rate })
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to start the speech engine.")
    }
  }
  return { progress, error, url, start, cancel, reset }
}
