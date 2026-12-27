"use client"
import { useMemo, useState } from "react"
import { ArrowRightLeft, Languages, Loader2, Play } from "lucide-react"
import { LANGUAGES } from "@/lib/languages"
import { type CloudVoice } from "@/lib/cloudVoices"
import { languageName } from "@/lib/detectLanguage"

export function TranslateDialog({
  text,
  initialTarget,
  cloudVoices,
  cloudAvailable,
  onApply,
}: {
  text: string
  initialTarget?: string
  cloudVoices: readonly CloudVoice[]
  cloudAvailable: boolean | null
  onApply: (translated: string, targetLang: string, autoPlay: boolean) => void
}) {
  const defaultTarget = initialTarget && initialTarget !== "en" ? initialTarget : "hi"
  const [source, setSource] = useState("auto")
  const [target, setTarget] = useState(defaultTarget)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState("")
  const [detectedSource, setDetectedSource] = useState("")

  const extraLanguages = useMemo(() => {
    const curated = new Set(LANGUAGES.map((l) => l.code))
    const codes = new Set<string>()
    for (const v of cloudVoices) {
      if (!curated.has(v.lang)) codes.add(v.lang)
    }
    return Array.from(codes)
      .map((code) => ({ code, name: languageName(code) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [cloudVoices])

  const trimmed = text.trim()
  const tooLong = trimmed.length > 5000
  const canTranslate = !!trimmed && !tooLong && !busy && cloudAvailable !== false

  async function runTranslate() {
    if (!canTranslate) return
    setBusy(true)
    setError("")
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, target, source }),
      })
      const payload = (await res.json().catch(() => null)) as
        | { translated?: string; source_lang?: string; error?: string }
        | null
      if (!res.ok || !payload?.translated) {
        setError(payload?.error || "Translation failed. Please try again.")
        return
      }
      setResult(payload.translated)
      setDetectedSource(payload.source_lang || "")
    } catch {
      setError("Could not reach translation service. Check that the Python bridge is running.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="voicePicker translateDialog">
      {!trimmed && (
        <p className="notice">Type or paste some text in the editor first, then translate it here.</p>
      )}
      {tooLong && (
        <p className="notice" role="alert">
          Your draft is {trimmed.length.toLocaleString("en-US")} characters. Translation supports up
          to 5,000 characters at a time.
        </p>
      )}
      {cloudAvailable === false && (
        <p className="notice" role="alert">
          Python bridge is offline. Start it with: <code>python -m voicedesk_tools serve</code>
        </p>
      )}

      <div className="exportGrid">
        <label>
          From
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="auto">Auto-detect language</option>
            <optgroup label="Featured languages">
              {LANGUAGES.map((entry) => (
                <option key={entry.code} value={entry.code}>
                  {entry.name} · {entry.nativeName}
                </option>
              ))}
            </optgroup>
            {extraLanguages.length > 0 && (
              <optgroup label="More languages">
                {extraLanguages.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {entry.name} ({entry.code.toUpperCase()})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        <label>
          To
          <select
            value={target}
            onChange={(e) => {
              setTarget(e.target.value)
              setResult("")
              setError("")
            }}
          >
            <optgroup label="Featured languages">
              {LANGUAGES.map((entry) => (
                <option key={entry.code} value={entry.code}>
                  {entry.name} · {entry.nativeName}
                </option>
              ))}
            </optgroup>
            {extraLanguages.length > 0 && (
              <optgroup label="More languages (Cloud HD)">
                {extraLanguages.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {entry.name} ({entry.code.toUpperCase()})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
      </div>

      {target === "kok" && (
        <small className="pickerHint">
          Translates to Goan Konkani (<code>gom</code>). Playback uses Devanagari neural voices
          (Marathi / Hindi).
        </small>
      )}
      {target === "pa" && (
        <small className="pickerHint">
          Translates to Punjabi. Cloud HD has no Punjabi voice yet, so playback uses an installed OS
          Punjabi voice pack.
        </small>
      )}

      <button type="button" className="wavPrimary" disabled={!canTranslate} onClick={() => void runTranslate()}>
        {busy ? <Loader2 className="spin" /> : <Languages />}
        {busy ? "Translating…" : `Translate to ${languageName(target)}`}
      </button>

      {error && (
        <p className="notice danger" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="translateResult">
          <div className="row between">
            <small style={{ margin: 0 }}>
              {detectedSource ? `Detected: ${languageName(detectedSource)} → ` : ""}
              {languageName(target)} (editable before applying)
            </small>
          </div>
          <textarea
            aria-label="Translated text"
            value={result}
            onChange={(e) => setResult(e.target.value)}
            rows={5}
          />
          <div className="exportGrid">
            <button
              type="button"
              className="translateSecondary"
              onClick={() => onApply(result, target, false)}
            >
              <ArrowRightLeft />
              Apply &amp; switch voice
            </button>
            <button
              type="button"
              className="wavPrimary"
              style={{ marginTop: 0 }}
              onClick={() => onApply(result, target, true)}
            >
              <Play fill="currentColor" />
              Apply &amp; play now
            </button>
          </div>
        </div>
      )}

      <small className="pickerHint">
        Uses your local Python bridge + online translation. Original text is saved under{" "}
        <strong>Undo</strong> after applying. Keep off for confidential drafts.
      </small>
    </div>
  )
}
