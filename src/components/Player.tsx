import { Headphones, Pause, Play, SkipBack, SkipForward, Square } from "lucide-react"
import type { ReactNode } from "react"
import { IconButton, type Speech } from "./Controls"
export function Player({
  s,
  total,
  toggle,
  disabled,
  children,
}: {
  s: Speech
  total: number
  toggle: () => void
  disabled: boolean
  children: ReactNode
}) {
  const { status, currentSentenceIndex: i } = s
  const playing = status === "speaking",
    paused = status === "paused"
  const label = playing ? "Pause" : paused ? "Resume" : "Play"
  const statusText =
    s.error ||
    (s.previewing
      ? "Voice preview"
      : playing
        ? "Reading aloud"
        : paused
          ? "Paused"
          : status === "unsupported"
            ? "Speech unsupported"
            : status === "loading-voices"
              ? "Finding voices…"
              : !total
                ? "Add text to begin"
                : !s.selectedVoice
                  ? "Local voice needed"
                  : s.finished
                    ? "Finished"
                    : "Ready to play")
  return (
    <footer>
      <div className="player wrap">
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
            <Headphones />
          </span>
          <div>
            <strong role="status">{statusText}</strong>
            <small>
              Sentence {total ? i + 1 : 0} of {total}
            </small>
          </div>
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
            disabled={disabled && !playing && !paused}
            onClick={toggle}
          >
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </IconButton>
          <IconButton
            label="Next sentence"
            disabled={disabled || i >= total - 1 || s.previewing}
            onClick={s.next}
          >
            <SkipForward fill="currentColor" />
          </IconButton>
          <IconButton label="Stop" className="stop" disabled={!playing && !paused} onClick={s.stop}>
            <Square fill="currentColor" />
          </IconButton>
        </div>
        <div className="row playerTools">{children}</div>
      </div>
    </footer>
  )
}
