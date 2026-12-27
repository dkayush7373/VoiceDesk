"use client"
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { useReducedMotion } from "@/hooks/useVoices"
import { useSettingsStore } from "@/store/useSettingsStore"

export default function Reader({
  sentences,
  currentSentenceIndex: index,
  currentWordRange: word = null,
  play,
}: {
  sentences: string[]
  currentSentenceIndex: number
  currentWordRange?: [number, number] | null
  play: (i: number) => void
}) {
  const { font, spacing, focus } = useSettingsStore()
  const manual = useRef(0)
  const current = useRef<HTMLButtonElement>(null)
  const reduced = useReducedMotion()
  const [center, setCenter] = useState(index)
  const start = Math.max(0, center - 50)
  useEffect(() => {
    setCenter(index)
  }, [index])
  useEffect(() => {
    if (Date.now() > manual.current)
      current.current?.scrollIntoView({
        block: "nearest",
        behavior: reduced ? "instant" : "smooth",
      })
  }, [index, center, reduced])
  function hold() {
    manual.current = Date.now() + 5000
  }
  return (
    <div
      className={"reader " + (focus ? "focus" : "")}
      style={{ fontSize: font, lineHeight: spacing } as CSSProperties}
      onTouchStart={hold}
      onWheel={hold}
      onPointerDown={hold}
      onKeyDown={hold}
    >
      {start > 0 && <button onClick={() => setCenter(start - 1)}>Earlier sentences</button>}
      {sentences.slice(start, center + 51).map((text, offset) => {
        const i = start + offset
        const active = i === index
        return (
          <button
            className="sentence"
            key={i}
            ref={active ? current : null}
            aria-current={active}
            onClick={() => play(i)}
          >
            {active && word ? (
              <>
                {text.slice(0, word[0])}
                <mark>{text.slice(...word)}</mark>
                {text.slice(word[1])}
              </>
            ) : (
              text
            )}
          </button>
        )
      })}
      {center + 51 < sentences.length && (
        <button onClick={() => setCenter(center + 51)}>Later sentences</button>
      )}
    </div>
  )
}
