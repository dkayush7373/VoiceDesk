"use client"
import { useEffect, useRef } from "react"

const BAR_COUNT = 18

export function Waveform({
  active,
  loading,
  getAnalyser,
}: {
  active: boolean
  loading?: boolean
  getAnalyser?: () => AnalyserNode | null
}) {
  const barsRef = useRef<(HTMLSpanElement | null)[]>([])

  useEffect(() => {
    if (!active && !loading) {
      barsRef.current.forEach((bar) => {
        if (bar) bar.style.transform = "scaleY(0.18)"
      })
      return
    }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      barsRef.current.forEach((bar, i) => {
        if (bar) bar.style.transform = `scaleY(${0.35 + ((i * 17) % 5) * 0.1})`
      })
      return
    }
    let raf = 0
    const freq = new Uint8Array(64)
    let phase = 0
    function tick() {
      phase += 0.14
      const analyser = getAnalyser?.()
      if (analyser && active) {
        analyser.getByteFrequencyData(freq)
        for (let i = 0; i < BAR_COUNT; i++) {
          const bin = Math.min(freq.length - 1, Math.floor((i / BAR_COUNT) * 38))
          const energy = freq[bin] / 255
          const fallback = 0.16 + 0.08 * Math.sin(phase + i * 0.6)
          const level = Math.max(0.16, Math.min(1, energy * 1.15 + fallback * 0.25))
          const bar = barsRef.current[i]
          if (bar) bar.style.transform = `scaleY(${level.toFixed(3)})`
        }
      } else {
        for (let i = 0; i < BAR_COUNT; i++) {
          const wave = 0.22 + 0.42 * Math.abs(Math.sin(phase * (loading ? 0.75 : 1.05) + i * 0.42))
          const bar = barsRef.current[i]
          if (bar) bar.style.transform = `scaleY(${wave.toFixed(3)})`
        }
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [active, loading, getAnalyser])

  return (
    <div
      className={"waveform " + (active ? "live" : loading ? "loading" : "")}
      aria-hidden
    >
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            barsRef.current[i] = el
          }}
        />
      ))}
    </div>
  )
}
