"use client"
import { useState, useEffect, useRef } from "react"
import { Download, AudioLines, RotateCcw } from "lucide-react"
import { bundled, useWav } from "@/hooks/useWav"
import { useSettingsStore } from "@/store/useSettingsStore"
import { KOKORO_VOICES, getKokoroVoice } from "@/lib/voices"
import { PACING_PROFILES, type Pacing } from "@/lib/exportText"

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = (seconds % 60).toFixed(1)
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

function safeFileName(name: string) {
  const cleaned = name.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").replace(/\.wav$/i, "")
  return (cleaned || "VoiceDesk") + ".wav"
}

function Preview({
  url,
  filename,
  durationSeconds,
  sizeBytes,
  sampleRate,
}: {
  url: string
  filename: string
  durationSeconds?: number
  sizeBytes?: number
  sampleRate?: number
}) {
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
      {durationSeconds !== undefined && sizeBytes !== undefined && sampleRate !== undefined && (
        <div className="metaStrip">
          <span>{formatDuration(durationSeconds)}</span>
          <span>{formatBytes(sizeBytes)}</span>
          <span>{(sampleRate / 1000).toFixed(0)} kHz · 16-bit mono</span>
        </div>
      )}
      <audio
        controls
        src={url}
        aria-label="Preview exported audio"
        onPlay={(e) => void play(e.currentTarget)}
        onPause={stop}
        onEnded={stop}
      />
      <meter ref={meter} hidden={!measuring} aria-label="Audio peak level" min={0} max={1} />
      <a className="wavPrimary" href={url} download={safeFileName(filename)}>
        <Download />
        Download WAV
      </a>
    </>
  )
}

export function WavExport({ text, stop }: { text: string; stop: () => void }) {
  const { progress, error, url, meta, start, cancel, reset } = useWav()
  const prefs = useSettingsStore()
  const [device, setDevice] = useState<"wasm" | "webgpu">("wasm")
  const [voice, setVoice] = useState(prefs.kokoroVoice)
  const [pacing, setPacing] = useState<Pacing>(prefs.pacing)
  const [smooth, setSmooth] = useState(prefs.smoothAudio)
  const [filename, setFilename] = useState("VoiceDesk")
  const selected = getKokoroVoice(voice)

  return (
    <div className="wavDialog">
      <div className="row">
        <span className="audioIcon">
          <AudioLines />
        </span>
        <div>
          <strong>
            {selected.name} · {selected.accent === "UK" ? "British" : "US"} English ({selected.grade})
          </strong>
          <small>
            Kokoro · {prefs.rate}× speed · {PACING_PROFILES[pacing].label} pacing · 16-bit mono
          </small>
        </div>
      </div>
      <p>
        Studio mastering trims dead air, adds cosine anti-click fades, natural breath pauses, and
        gentle loudness leveling.
      </p>
      {url ? (
        <>
          <strong role="status">Your recording is ready</strong>
          <Preview
            url={url}
            filename={filename}
            durationSeconds={meta?.durationSeconds}
            sizeBytes={meta?.sizeBytes}
            sampleRate={meta?.sampleRate}
          />
          <button className="outline" style={{ width: "100%", marginTop: 10 }} onClick={reset}>
            <RotateCcw />
            Generate another
          </button>
        </>
      ) : (
        <>
          <p>
            {bundled
              ? "The 92.4 MB model and 7 curated voices are included offline."
              : "First use downloads the 92.4 MB model from Hugging Face and caches it locally."}{" "}
            Optional voices cache once (~0.5 MB). Your text stays on this device.
          </p>
          <div className="exportGrid">
            <label>
              Studio voice
              <select disabled={!!progress} value={voice} onChange={(e) => setVoice(e.target.value)}>
                {KOKORO_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.accent} {v.gender[0]} · {v.grade}
                    {v.bundled ? "" : " · cache"})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Breath &amp; pacing
              <select
                disabled={!!progress}
                value={pacing}
                onChange={(e) => setPacing(e.target.value as Pacing)}
              >
                {(Object.keys(PACING_PROFILES) as Pacing[]).map((p) => (
                  <option key={p} value={p}>
                    {PACING_PROFILES[p].label} — {PACING_PROFILES[p].description}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="exportGrid">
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
            <label>
              File name
              <input
                disabled={!!progress}
                value={filename}
                maxLength={80}
                onChange={(e) => setFilename(e.target.value)}
                placeholder="VoiceDesk"
              />
            </label>
          </div>
          <label className="row option" style={{ marginTop: 10 }}>
            <input
              type="checkbox"
              disabled={!!progress}
              checked={smooth}
              onChange={(e) => setSmooth(e.target.checked)}
            />
            Smooth joins, anti-click fades &amp; loudness leveling
          </label>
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
                start(text, device, { voice, pacing, smooth })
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
