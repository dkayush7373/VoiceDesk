"use client"
import { useState } from "react"
import { Check, CloudDownload, HardDrive, Loader2, Play, Search } from "lucide-react"
import { KOKORO_VOICES } from "@/lib/voices"
import { useSettingsStore } from "@/store/useSettingsStore"
import { IconButton } from "./Controls"

type Filter = "all" | "bundled" | "US" | "UK" | "Female" | "Male"

export function StudioVoicePicker({
  onPreview,
  onSelect,
  busyVoiceId,
}: {
  onPreview: (voiceId: string) => void
  onSelect?: () => void
  busyVoiceId?: string | null
}) {
  const { kokoroVoice, update } = useSettingsStore()
  const [filter, setFilter] = useState<Filter>("all")
  const [query, setQuery] = useState("")

  const q = query.trim().toLowerCase()
  const list = KOKORO_VOICES.filter((v) => {
    if (filter === "bundled" && !v.bundled) return false
    if ((filter === "US" || filter === "UK") && v.accent !== filter) return false
    if ((filter === "Female" || filter === "Male") && v.gender !== filter) return false
    if (!q) return true
    return `${v.name} ${v.style} ${v.accent} ${v.gender} ${v.grade}`.toLowerCase().includes(q)
  })

  const filters: [Filter, string][] = [
    ["all", "All (28)"],
    ["bundled", "Offline (7)"],
    ["US", "US"],
    ["UK", "UK"],
    ["Female", "Female"],
    ["Male", "Male"],
  ]

  return (
    <div className="voicePicker">
      <label className="row search">
        <Search />
        <input
          placeholder="Search voice, accent, or style…"
          aria-label="Search studio voices"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="filterPills row">
        {filters.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="pickerHint">
        <strong>7 offline voices</strong> are built right into VoiceDesk. Optional voices download
        ~0.5 MB once from Hugging Face and cache in your browser.
      </p>
      <div className="voiceGrid">
        {list.map((v) => {
          const active = v.id === kokoroVoice
          return (
            <div className={"voiceCard " + (active ? "active" : "")} key={v.id}>
              <button
                type="button"
                className="voiceCardMain"
                onClick={() => {
                  update({ kokoroVoice: v.id, engine: "neural" })
                  onSelect?.()
                }}
              >
                <span className={"voiceMonogram " + (v.gender === "Male" ? "male" : "female")}>
                  {v.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="voiceMeta">
                  <span className="voiceNameRow">
                    <strong>{v.name}</strong>
                    <span className="badge grade">{v.grade}</span>
                    {active && <Check className="checkMark" />}
                  </span>
                  <small>
                    {v.accent} · {v.gender} · {v.style}
                  </small>
                  <span className={"sourceTag " + (v.bundled ? "offline" : "cache")}>
                    {v.bundled ? <HardDrive /> : <CloudDownload />}
                    {v.bundled ? "Offline ready" : "Cache on use"}
                  </span>
                </span>
              </button>
              <IconButton
                label={`Preview ${v.name}`}
                className="cardPreview"
                onClick={() => onPreview(v.id)}
              >
                {busyVoiceId === v.id ? (
                  <Loader2 className="spin" />
                ) : (
                  <Play fill="currentColor" />
                )}
              </IconButton>
            </div>
          )
        })}
      </div>
      {!list.length && <p>No voices match that filter.</p>}
    </div>
  )
}
