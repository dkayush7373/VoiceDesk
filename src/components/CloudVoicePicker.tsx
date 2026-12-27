"use client"
import { useMemo, useState } from "react"
import { Check, Play, Search, Wifi } from "lucide-react"
import { type CloudVoice } from "@/lib/cloudVoices"
import { languageName } from "@/lib/detectLanguage"
import { useSettingsStore } from "@/store/useSettingsStore"
import { IconButton } from "./Controls"

type GenderFilter = "all" | "Female" | "Male"

export function CloudVoicePicker({
  voices,
  cloudAvailable,
  onSelect,
  onPreview,
}: {
  voices: readonly CloudVoice[]
  cloudAvailable: boolean | null
  onSelect: (voiceId: string) => void
  onPreview: (voiceId: string) => void
}) {
  const { cloudVoice } = useSettingsStore()
  const [query, setQuery] = useState("")
  const [gender, setGender] = useState<GenderFilter>("all")
  const [langFilter, setLangFilter] = useState("all")
  const q = query.trim().toLowerCase()

  const langOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const v of voices) {
      counts.set(v.lang, (counts.get(v.lang) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .map(([code, count]) => ({ code, name: languageName(code), count }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [voices])

  const list = useMemo(
    () =>
      voices.filter((v) => {
        if (langFilter !== "all" && v.lang !== langFilter) return false
        if (gender !== "all" && v.gender !== gender) return false
        if (!q) return true
        return `${v.name} ${languageName(v.lang)} ${v.lang} ${v.locale} ${v.gender} ${v.style} ${v.id}`
          .toLowerCase()
          .includes(q)
      }),
    [voices, langFilter, gender, q],
  )

  return (
    <div className="voicePicker">
      <label className="row search">
        <Search />
        <input
          placeholder="Search 75 languages — Hindi, Urdu, Nepali, Chinese, Japanese, French…"
          aria-label="Search Cloud HD voices"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="pickerFilters">
        <select
          aria-label="Filter Cloud HD voices by language"
          value={langFilter}
          onChange={(e) => setLangFilter(e.target.value)}
        >
          <option value="all">All languages ({langOptions.length})</option>
          {langOptions.map((opt) => (
            <option key={opt.code} value={opt.code}>
              {opt.name} ({opt.code.toUpperCase()}) · {opt.count}
            </option>
          ))}
        </select>
        <div className="filterPills row">
          {(["all", "Female", "Male"] as GenderFilter[]).map((g) => (
            <button key={g} type="button" aria-pressed={gender === g} onClick={() => setGender(g)}>
              {g === "all" ? `All (${voices.length})` : g}
            </button>
          ))}
        </div>
      </div>
      {(q || langFilter !== "all" || gender !== "all") && (
        <small style={{ margin: 0 }}>
          Showing {list.length} of {voices.length} Cloud HD voices
        </small>
      )}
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
      {!list.length && (
        <p>No Cloud HD voices match your filter{q ? ` “${query}”` : ""}.</p>
      )}
    </div>
  )
}
