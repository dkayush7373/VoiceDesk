"use client"
import { useState, useEffect, useRef } from "react"
import { Download, AudioLines } from "lucide-react"
import { bundled, useWav } from "@/hooks/useWav"
import { useSettingsStore } from "@/store/useSettingsStore"

function Preview({ url }: { url: string }) {
  const meter = useRef<HTMLMeterElement>(null)
  const context = useRef<AudioContext | null>(null)
  const analyser = useRef<AnalyserNode | null>(null)
  const frame = useRef(0)
  const [measuring, measure] = useState(false)
  function stop() {
    cancelAnimationFrame(frame.current)
    if (meter.current) meter.current.value = 0
  }
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      void context.current?.close()
    },
    [],
  )
  async function play(audio: HTMLAudioElement) {
    try {
      if (!context.current) {
        const ctx = new AudioContext()
        context.current = ctx
        const node = ctx.createAnalyser()
        node.fftSize = 512
        ctx.createMediaElementSource(audio).connect(node)
        node.connect(ctx.destination)
        analyser.current = node
      }
      const node = analyser.current
      if (!node) return
      await context.current.resume()
      if (audio.paused || !meter.current) return
      measure(true)
      const data = new Float32Array(node.fftSize)
      function read() {
        if (!meter.current || !node || audio.paused) return
        node.getFloatTimeDomainData(data)
        let peak = 0
        for (const value of data) peak = Math.max(peak, Math.abs(value))
        meter.current.value = peak
        frame.current = requestAnimationFrame(read)
      }
      stop()
      read()
    } catch {
      measure(false)
    }
  }
  return (
    <>
      <audio
        controls
        src={url}
        aria-label="Preview exported audio"
        onPlay={(e) => void play(e.currentTarget)}
        onPause={stop}
        onEnded={stop}
      />
      <meter ref={meter} hidden={!measuring} aria-label="Audio peak level" min={0} max={1} />
      <a className="wavPrimary" href={url} download="VoiceDesk.wav">
        <Download />
        Download WAV
      </a>
    </>
  )
}

export function WavExport({ text, stop }: { text: string; stop: () => void }) {
  const { progress, error, url, start, cancel, reset } = useWav()
  const [device, setDevice] = useState<"wasm" | "webgpu">("wasm")
  const rate = useSettingsStore((s) => s.rate)
  return (
    <div className="wavDialog">
      <div className="row">
        <span className="audioIcon">
          <AudioLines />
        </span>
        <div>
          <strong>Heart · US English</strong>
          <small>Kokoro · {rate}× speed · 16-bit mono</small>
        </div>
      </div>
      <p>
        Export uses its own voice with your speed, cleanup and pronunciation settings. Generating
        audio stops browser playback.
      </p>
      {url ? (
        <>
          <strong role="status">Your recording is ready</strong>
          <Preview url={url} />
          <button
            className="outline"
            style={{ width: "100%", marginTop: 10 }}
            onClick={reset}
          >
            Generate another
          </button>
        </>
      ) : (
        <>
          <p>
            {bundled
              ? "The 92.4 MB model is included with this copy."
              : "First use downloads a 92.4 MB model from Hugging Face. Your browser caches it when storage allows."}{" "}
            Your text stays on this device.
          </p>
          <label>
            Processing
            <select
              disabled={!!progress}
              value={device}
              onChange={(e) => setDevice(e.target.value === "webgpu" ? "webgpu" : "wasm")}
            >
              <option value="wasm">CPU · WebAssembly</option>
              <option value="webgpu" disabled={!("gpu" in navigator)}>
                WebGPU {"gpu" in navigator ? "· optional" : "· unavailable"}
              </option>
            </select>
          </label>
          <small>
            WebGPU can be faster on supported devices. Phones and long passages may take a while.
            Keep this window open.
          </small>
          {error && (
            <p role="alert" className="danger">
              {error}
            </p>
          )}
          {progress ? (
            <div role="status">
              <p>{progress.message}</p>
              <progress aria-label="Export progress" max={1} value={progress.fraction} />
              <button className="outline" onClick={cancel}>
                Cancel export
              </button>
            </div>
          ) : (
            <button
              className="wavPrimary"
              disabled={!text.trim()}
              onClick={() => {
                stop()
                start(text, device)
              }}
            >
              <AudioLines />
              Generate WAV
            </button>
          )}
        </>
      )}
    </div>
  )
}
