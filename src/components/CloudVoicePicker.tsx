"use client"
import { useState } from "react"
import { Check, Play, Search, Wifi } from "lucide-react"
import { CLOUD_VOICES } from "@/lib/cloudVoices"
import { languageName } from "@/lib/detectLanguage"
import { useSettingsStore } from "@/store/useSettingsStore"
import { IconButton } from "./Controls"

type GenderFilter = "all" | "Female" | "Male"

export function CloudVoicePicker({
  cloudAvailable,
  onSelect,
  onPreview,
}: {
  cloudAvailable: boolean | null
  onSelect: (voiceId: string) => void
  onPreview: (voiceId: string) => void
}) {
  const { cloudVoice } = useSettingsStore()
  const [query, setQuery] = useState("")
  const [gender, setGender] = useState<GenderFilter>("all")
  const q = query.trim().toLowerCase()

  const list = CLOUD_VOICES.filter((v) => {
    if (gender !== "all" && v.gender !== gender) return false
    if (!q) return true
    return `${v.name} ${languageName(v.lang)} ${v.lang} ${v.locale} ${v.gender} ${v.style}`
      .toLowerCase()
      .includes(q)
  })

  return (
    <div className="voicePicker">
      <label className="row search">
        <Search />
        <input
          placeholder="Search Hindi, Bengali, Chinese, Japanese, French, Kannada…"
          aria-label="Search Cloud HD voices"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="filterPills row">
        {(["all", "Female", "Male"] as GenderFilter[]).map((g) => (
          <button key={g} type="button" aria-pressed={gender === g} onClick={() => setGender(g)}>
            {g === "all" ? `All (${CLOUD_VOICES.length})` : g}
          </button>
        ))}
      </div>
      <div className="voiceGrid">
        {list.map((v) => {
          const active = v.id === cloudVoice
          return (
            <div className={"voiceCard " + (active ? "active" : "")} key={v.id}>
              <button type="button" className="voiceCardMain" onClick={() => onSelect(v.id)}>
                <span className={"voiceMonogram " + (v.gender === "Male" ? "male" : "female")}>
                  {v.lang.toUpperCase()}
                </span>
                <span className="voiceMeta">
                  <span className="voiceNameRow">
                    <strong>
                      {languageName(v.lang)} · {v.name}
                    </strong>
                    {active && <Check className="checkMark" />}
                  </span>
                  <small>
                    {v.locale} · {v.gender} · {v.style}
                  </small>
                  <span className="sourceTag cloudReady">
                    <Wifi /> Cloud HD Neural
                  </span>
                </span>
              </button>
              <IconButton
                label={`Preview ${v.name}`}
                className="cardPreview"
                disabled={cloudAvailable === false}
                onClick={() => onPreview(v.id)}
              >
                <Play fill="currentColor" />
              </IconButton>
            </div>
          )
        })}
      </div>
      {!list.length && <p>No Cloud HD voices match “{query}”.</p>}
    </div>
  )
}
