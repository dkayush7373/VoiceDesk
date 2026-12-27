"use client"
import { useEffect, useRef, useState } from "react"
import { Palette } from "lucide-react"

export type PaletteId = "coral" | "aurora" | "amber" | "rose"

export const PALETTES: readonly { id: PaletteId; label: string; swatch: string }[] = [
  { id: "coral", label: "Coral", swatch: "linear-gradient(135deg, #ff7e67, #c93b7b)" },
  { id: "aurora", label: "Aurora", swatch: "linear-gradient(135deg, #38bdf8, #818cf8)" },
  { id: "amber", label: "Amber", swatch: "linear-gradient(135deg, #fbbf24, #ea580c)" },
  { id: "rose", label: "Rose", swatch: "linear-gradient(135deg, #fb7185, #a855f7)" },
]

const KEY = "voicedesk-palette"

export function applyPalette(id: PaletteId) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.palette = id
  }
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function PalettePicker() {
  const [palette, setPalette] = useState<PaletteId>("coral")
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY) as PaletteId | null
      if (saved && PALETTES.some((p) => p.id === saved)) {
        setPalette(saved)
        document.documentElement.dataset.palette = saved
        return
      }
    } catch {
      // Ignore storage errors.
    }
    document.documentElement.dataset.palette = "coral"
  }, [])

  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  function pick(id: PaletteId) {
    setPalette(id)
    applyPalette(id)
    setOpen(false)
  }

  return (
    <div className="paletteMenu" ref={rootRef}>
      <button
        type="button"
        aria-label="Color theme"
        title="Color theme"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Palette />
        <span
          className="paletteDotCurrent"
          style={{ background: PALETTES.find((p) => p.id === palette)?.swatch }}
          aria-hidden
        />
      </button>
      {open && (
        <div className="palettePop" role="menu" aria-label="Choose color theme">
          {PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitemradio"
              aria-checked={palette === p.id}
              className={"paletteOption " + (palette === p.id ? "active" : "")}
              onClick={() => pick(p.id)}
            >
              <span className="paletteSwatch" style={{ background: p.swatch }} aria-hidden />
              <span>{p.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
