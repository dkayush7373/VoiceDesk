"use client"
import { useState } from "react"
import { Globe, HardDrive, Search, Sparkles, Wifi } from "lucide-react"
import { LANGUAGES, type LanguageEntry } from "@/lib/languages"
import { voiceLang } from "@/lib/detectLanguage"
import { useSettingsStore } from "@/store/useSettingsStore"

export function LanguagePicker({
  voices,
  currentLang,
  onSelectLanguage,
  onLoadSample,
}: {
  voices: SpeechSynthesisVoice[]
  currentLang: string | null
  onSelectLanguage: (entry: LanguageEntry) => void
  onLoadSample: (entry: LanguageEntry) => void
}) {
  const { allowOnlineVoices, update } = useSettingsStore()
  const [query, setQuery] = useState("")
  const q = query.trim().toLowerCase()

  const list = LANGUAGES.filter((entry) => {
    if (!q) return true
    return `${entry.name} ${entry.nativeName} ${entry.code} ${entry.script}`
      .toLowerCase()
      .includes(q)
  })

  function countVoices(entry: LanguageEntry) {
    let local = 0
    let online = 0
    for (const v of voices) {
      if (!entry.fallbackLangs.includes(voiceLang(v.lang))) continue
      if (v.localService) local++
      else online++
    }
    return { local, online }
  }

  return (
    <div className="voicePicker">
      <label className="row search">
        <Search />
        <input
          placeholder="Search Hindi, Konkani, Bengali, Chinese, Japanese, French…"
          aria-label="Search languages"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>

      <div className="enhanceBox">
        <div className="row between enhanceRow">
          <span>
            <strong>Allow browser online voices</strong>
            <small style={{ marginTop: 1 }}>
              Unlocks Chrome voices (Hindi, Chinese, Japanese, French, etc.). Sends text to the
              browser speech service — keep off for private drafts.
            </small>
          </span>
          <button
            type="button"
            role="switch"
            aria-label="Allow browser online voices"
            aria-checked={allowOnlineVoices}
            onClick={() => update({ allowOnlineVoices: !allowOnlineVoices })}
          />
        </div>
      </div>

      <div className="voiceGrid">
        {list.map((entry) => {
          const { local, online } = countVoices(entry)
          const active = currentLang === entry.code
          const isFallback = entry.code === "kok" && local === 0 && online === 0
          return (
            <div className={"voiceCard " + (active ? "active" : "")} key={entry.code}>
              <button
                type="button"
                className="voiceCardMain"
                onClick={() => onSelectLanguage(entry)}
              >
                <span className={"voiceMonogram " + (entry.studioAi ? "" : "male")}>
                  {entry.badge}
                </span>
                <span className="voiceMeta">
                  <span className="voiceNameRow">
                    <strong>{entry.name}</strong>
                    <small style={{ margin: 0 }}>{entry.nativeName}</small>
                  </span>
                  <span className="row" style={{ gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                    {entry.studioAi && (
                      <span className="sourceTag offline">
                        <Sparkles /> Studio AI (28)
                      </span>
                    )}
                    {local > 0 && (
                      <span className="sourceTag offline">
                        <HardDrive /> {local} local
                      </span>
                    )}
                    {online > 0 && (
                      <span
                        className={"sourceTag " + (allowOnlineVoices ? "onlineReady" : "cache")}
                      >
                        <Wifi /> {online} {allowOnlineVoices ? "online ready" : "online (off)"}
                      </span>
                    )}
                    {!entry.studioAi && local === 0 && online === 0 && (
                      <span className="sourceTag cache">
                        <Globe />{" "}
                        {isFallback
                          ? "Needs OS pack (or enable HI online)"
                          : "Use Edge or install OS pack"}
                      </span>
                    )}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className="cardSampleBtn"
                onClick={() => onLoadSample(entry)}
              >
                Try sample
              </button>
            </div>
          )
        })}
      </div>

      {!list.length && <p>No languages match “{query}”.</p>}

      <p className="pickerHint">
        Clicking a language that only has an online browser voice enables it automatically (with a
        notice). For <strong>Bengali, Kannada, Tamil, Telugu, Malayalam, Gujarati, Punjabi, or
        Arabic</strong>, open VoiceDesk in <strong>Microsoft Edge</strong> or add free offline
        packs under <strong>Windows Settings → Time &amp; language → Speech → Add voices</strong>.
      </p>
    </div>
  )
}
