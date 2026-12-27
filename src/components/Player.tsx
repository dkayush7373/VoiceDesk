import { Headphones, Loader2, Pause, Play, SkipBack, SkipForward, Sparkles, Square, Wifi } from "lucide-react"
import type { ReactNode } from "react"
import { IconButton } from "./Controls"
import { Waveform } from "./Waveform"

export type ActivePlayer = {
  status: string
  currentSentenceIndex: number
  error: string
  previewing: boolean
  finished: boolean
  progress: number
  loadingMsg?: string
  previous: () => void
  next: () => void
  stop: () => void
  seek: (i: number) => void
  getAnalyser?: () => AnalyserNode | null
}

export function Player({
  s,
  engine,
  voiceLabel,
  total,
  toggle,
  disabled,
  blockedReason,
  children,
}: {
  s: ActivePlayer
  engine: "neural" | "cloud" | "device"
  voiceLabel: string
  total: number
  toggle: () => void
  disabled: boolean
  blockedReason?: string
  children: ReactNode
}) {
  const { status, currentSentenceIndex: i } = s
  const playing = status === "speaking"
  const loading = status === "loading"
  const paused = status === "paused"
  const label = playing ? "Pause" : paused ? "Resume" : loading ? "Cancel loading" : "Play"
  const statusText =
    s.error ||
    (s.previewing && (playing || loading)
      ? loading
        ? s.loadingMsg || "Loading preview…"
        : "Voice preview"
      : loading
        ? s.loadingMsg || "Warming up Studio AI…"
        : playing
          ? engine === "neural" || engine === "cloud"
            ? `${voiceLabel} · Speaking`
            : "Reading aloud"
          : paused
            ? "Paused"
            : status === "unsupported"
              ? "Speech unsupported"
              : status === "loading-voices"
                ? "Finding voices…"
                : !total
                  ? "Add text to begin"
                  : blockedReason
                    ? blockedReason
                    : engine === "device" && disabled
                      ? "Voice unavailable"
                      : s.finished
                        ? "Finished"
                        : `Ready · ${voiceLabel}`)

  return (
    <footer className="dockWrap">
      <div className="player">
        <input
          className="seek"
          type="range"
          aria-label="Seek by sentence"
          min={0}
          max={total || 1}
          value={s.finished ? total : i}
          disabled={total < 2 || s.previewing}
          onChange={(e) => s.seek(Math.min(e.target.valueAsNumber, total - 1))}
          style={{ backgroundSize: s.progress * 100 + "% 4px, 100% 4px" }}
        />
        <div className="row now">
          <span className="audioIcon">
            {engine === "neural" ? <Sparkles /> : engine === "cloud" ? <Wifi /> : <Headphones />}
          </span>
          <div>
            <strong role="status">{statusText}</strong>
            <small>
              Sentence {total ? i + 1 : 0} of {total}
            </small>
          </div>
          <Waveform active={playing} loading={loading} getAnalyser={s.getAnalyser} />
        </div>
        <div className="row transport">
          <IconButton
            label="Previous sentence"
            disabled={disabled || i === 0 || s.previewing}
            onClick={s.previous}
          >
            <SkipBack fill="currentColor" />
          </IconButton>
          <IconButton
            label={label}
            className={"play " + (playing ? "pulse" : "")}
            disabled={disabled && !playing && !paused && !loading}
            onClick={toggle}
          >
            {loading ? (
              <Loader2 className="spin" />
            ) : playing ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
          </IconButton>
          <IconButton
            label="Next sentence"
            disabled={disabled || i >= total - 1 || s.previewing}
            onClick={s.next}
          >
            <SkipForward fill="currentColor" />
          </IconButton>
          <IconButton
            label="Stop"
            className="stop"
            disabled={!playing && !paused && !loading}
            onClick={s.stop}
          >
            <Square fill="currentColor" />
          </IconButton>
        </div>
        <div className="row playerTools">
          <span className="engineBadge">
            {engine === "neural" ? "Studio AI" : engine === "cloud" ? "Cloud HD" : "Device"}
          </span>
          {children}
        </div>
      </div>
    </footer>
  )
}
