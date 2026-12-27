"use client"
import { useState, type ReactNode, type ComponentProps } from "react"
import { Dialog } from "radix-ui"
import {
  Check,
  ChevronDown,
  Globe,
  Monitor,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  Wifi,
  X,
  Gauge,
  AudioLines,
  Headphones,
} from "lucide-react"
import { useSettingsStore } from "@/store/useSettingsStore"
import { languageName, voiceLang } from "@/lib/detectLanguage"
import { fallbackCodesFor } from "@/lib/languages"
import { getKokoroVoice } from "@/lib/voices"
import { CLOUD_VOICES, type CloudVoice } from "@/lib/cloudVoices"
import { PACING_PROFILES, type Pacing } from "@/lib/exportText"
import type { useSpeech } from "@/hooks/useSpeech"
export type Speech = ReturnType<typeof useSpeech>

export function IconButton({
  label,
  children,
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      {children}
    </button>
  )
}

export function Modal({
  title,
  close,
  children,
  sheet = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  sheet?: boolean
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content aria-describedby={undefined} className={"modal " + (sheet ? "sheet" : "")}>
          <div className="row between">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Slider({
  label,
  icon,
  value,
  display,
  min,
  max,
  step,
  change,
}: {
  label: string
  icon?: ReactNode
  value: number
  display: string
  min: number
  max: number
  step: number
  change: (n: number) => void
}) {
  return (
    <label className="slider">
      <span className="row">
        {icon}
        {label}
        <output>{display}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={display}
        onChange={(e) => change(e.target.valueAsNumber)}
        style={{ backgroundSize: ((value - min) / (max - min)) * 100 + "% 4px, 100% 4px" }}
      />
    </label>
  )
}

const devicePresets = [
  ["Normal", 1, 1],
  ["Slow", 0.78, 1],
  ["Fast", 1.45, 1],
  ["Podcast", 0.95, 0.88],
] as const

const neuralPresets: [string, number, Pacing][] = [
  ["Natural", 1, "natural"],
  ["Story", 0.92, "audiobook"],
  ["Clear", 0.8, "relaxed"],
  ["Digest", 1.3, "tight"],
]

export function VoicePanel({
  speech,
  cloudVoice,
  cloudAvailable,
  onPreviewNeural,
  onPreviewCloud,
  open,
  children,
}: {
  speech: Speech
  cloudVoice: CloudVoice
  cloudAvailable: boolean | null
  onPreviewNeural: (voiceId: string) => void
  onPreviewCloud: (voiceId: string) => void
  open: (id: string) => void
  children?: ReactNode
}) {
  const prefs = useSettingsStore()
  const { update, engine, kokoroVoice, pacing, smoothAudio, warmth, allowOnlineVoices, rate, pitch, volume } = prefs
  const activeNeural = getKokoroVoice(kokoroVoice)
  const isNeural = engine === "neural"
  const isCloud = engine === "cloud"

  return (
    <aside className="panel">
      <div className="row between panelTitle">
        <h2>
          <SlidersHorizontal /> Voice Studio
        </h2>
        <IconButton
          label="Reset voice settings"
          onClick={() =>
            update({
              rate: 1,
              pitch: 1,
              volume: 1,
              voice: "",
              kokoroVoice: "af_heart",
              pacing: "natural",
              smoothAudio: true,
              warmth: true,
            })
          }
        >
          <RotateCcw />
        </IconButton>
      </div>
      <div className="panelBody">
        <div className="engineSwitch three" role="group" aria-label="Speech engine">
          <button
            type="button"
            aria-pressed={isNeural}
            onClick={() => update({ engine: "neural" })}
          >
            <Sparkles />
            Studio
          </button>
          <button
            type="button"
            aria-pressed={isCloud}
            onClick={() => update({ engine: "cloud" })}
          >
            <Wifi />
            Cloud HD
          </button>
          <button
            type="button"
            aria-pressed={!isNeural && !isCloud}
            onClick={() => update({ engine: "device" })}
          >
            <Monitor />
            Device
          </button>
        </div>

        <div>
          <div className="fieldLabel">
            {isNeural
              ? "Offline AI voice (English)"
              : isCloud
                ? "Cloud HD neural voice (20+ languages)"
                : "Device voice (OS / browser)"}
          </div>
          {isNeural ? (
            <div className="row">
              <button
                className="voice"
                onClick={() => open("Studio voices")}
                aria-label="Choose studio voice"
              >
                <span className="avatar">{activeNeural.name.slice(0, 2).toUpperCase()}</span>
                <span>
                  <strong>
                    {activeNeural.name} · {activeNeural.grade}
                  </strong>
                  <small>
                    {activeNeural.accent} {activeNeural.gender} · {activeNeural.style}
                  </small>
                </span>
                <ChevronDown />
              </button>
              <IconButton
                label={`Preview ${activeNeural.name}`}
                className="listen"
                onClick={() => onPreviewNeural(activeNeural.id)}
              >
                <Play fill="currentColor" />
              </IconButton>
            </div>
          ) : isCloud ? (
            <div className="row">
              <select
                aria-label="Cloud HD voice"
                value={cloudVoice.id}
                onChange={(e) => update({ cloudVoice: e.target.value, engine: "cloud" })}
                style={{ flex: 1 }}
              >
                {CLOUD_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {languageName(v.lang)} · {v.name} ({v.locale} {v.gender[0]})
                  </option>
                ))}
              </select>
              <IconButton
                label={`Preview ${cloudVoice.name}`}
                className="listen"
                disabled={cloudAvailable === false}
                onClick={() => onPreviewCloud(cloudVoice.id)}
              >
                <Play fill="currentColor" />
              </IconButton>
            </div>
          ) : (
            <div className="row">
              <button
                className="voice"
                onClick={() => open("Choose voice")}
                aria-label="Choose voice"
              >
                <span className="avatar">
                  <Headphones />
                </span>
                <span>
                  <strong>
                    {speech.selectedVoice?.name ??
                      (speech.status === "loading-voices" ? "Finding voices…" : "System default")}
                  </strong>
                  <small>
                    {speech.selectedVoice
                      ? languageName(voiceLang(speech.selectedVoice.lang)) +
                        " · " +
                        speech.selectedVoice.lang +
                        (speech.selectedVoice.localService ? " · Local" : " · Online")
                      : speech.status === "unsupported"
                        ? "Speech unavailable"
                        : speech.status === "loading-voices"
                          ? "Checking device"
                          : "No voice found"}
                  </small>
                </span>
                <ChevronDown />
              </button>
              <IconButton
                label="Preview voice (stops current reading)"
                className="listen"
                disabled={!speech.selectedVoice}
                onClick={() => speech.selectedVoice && speech.previewVoice(speech.selectedVoice)}
              >
                <Play fill="currentColor" />
              </IconButton>
            </div>
          )}
        </div>

        <div>
          <div className="fieldLabel">Presets</div>
          <div className="pills">
            {isNeural || isCloud
              ? neuralPresets.map(([name, r, p]) => (
                  <button
                    key={name}
                    aria-pressed={Math.abs(r - rate) < 0.01 && p === pacing}
                    onClick={() => update({ rate: r, pacing: p })}
                  >
                    {name}
                  </button>
                ))
              : devicePresets.map(([name, r, p]) => (
                  <button
                    key={name}
                    aria-pressed={Math.abs(r - rate) < 0.01 && Math.abs(p - pitch) < 0.01}
                    onClick={() => update({ rate: r, pitch: p })}
                  >
                    {name}
                  </button>
                ))}
          </div>
        </div>

        {!isNeural && (
          <div className="enhanceBox">
            <div className="row between enhanceRow">
              <span>Allow browser online voices</span>
              <button
                type="button"
                role="switch"
                aria-label="Allow browser online voices"
                aria-checked={allowOnlineVoices}
                onClick={() => update({ allowOnlineVoices: !allowOnlineVoices })}
              />
            </div>
            {allowOnlineVoices && (
              <small style={{ margin: 0, color: "var(--warn)" }}>
                Online voices send text to Chrome/Google. Keep off for confidential drafts.
              </small>
            )}
          </div>
        )}

        {(isNeural || isCloud) && (
          <div>
            <div className="fieldLabel">Breath &amp; pacing</div>
            <div className="pills">
              {(Object.keys(PACING_PROFILES) as Pacing[]).map((key) => (
                <button
                  key={key}
                  title={PACING_PROFILES[key].description}
                  aria-pressed={pacing === key}
                  onClick={() => update({ pacing: key })}
                >
                  {PACING_PROFILES[key].label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="sliders">
          <Slider
            label="Speed"
            icon={<Gauge />}
            value={rate}
            display={rate.toFixed(2).replace(/0$/, "") + "×"}
            min={0.5}
            max={2}
            step={0.05}
            change={(rate) => update({ rate })}
          />
          {!isNeural && !isCloud && (
            <Slider
              label="Pitch"
              icon={<AudioLines />}
              value={pitch}
              display={pitch.toFixed(2).replace(/0$/, "")}
              min={0}
              max={2}
              step={0.05}
              change={(pitch) => update({ pitch })}
            />
          )}
          <Slider
            label="Volume"
            icon={<Volume2 />}
            value={volume}
            display={Math.round(volume * 100) + "%"}
            min={0}
            max={1}
            step={0.01}
            change={(volume) => update({ volume })}
          />
        </div>

        {isCloud && (
          <div className="enhanceBox">
            <small style={{ margin: 0, color: cloudAvailable === false ? "#fc8585" : "var(--warn)" }}>
              {cloudAvailable === false
                ? "Python bridge offline. Run: python -m voicedesk_tools serve"
                : "Cloud HD via local Python bridge (127.0.0.1:8765). Sends spoken text to Microsoft Speech — keep Studio for private drafts."}
            </small>
          </div>
        )}

        {!isNeural && !isCloud && (
          <div className="enhanceBox">
            <div className="row between enhanceRow">
              <span>Allow browser online voices</span>
              <button
                type="button"
                role="switch"
                aria-label="Allow browser online voices"
                aria-checked={allowOnlineVoices}
                onClick={() => update({ allowOnlineVoices: !allowOnlineVoices })}
              />
            </div>
            {allowOnlineVoices && (
              <small style={{ margin: 0, color: "var(--warn)" }}>
                Online voices send text to Chrome/Google. Keep off for confidential drafts.
              </small>
            )}
          </div>
        )}

        {isNeural && (
          <div className="enhanceBox">
            <div className="row between enhanceRow">
              <span>Smooth joins &amp; leveling</span>
              <button
                type="button"
                role="switch"
                aria-label="Smooth joins and leveling"
                aria-checked={smoothAudio}
                onClick={() => update({ smoothAudio: !smoothAudio })}
              />
            </div>
            <div className="row between enhanceRow">
              <span>Studio warmth EQ</span>
              <button
                type="button"
                role="switch"
                aria-label="Studio warmth EQ"
                aria-checked={warmth}
                onClick={() => update({ warmth: !warmth })}
              />
            </div>
          </div>
        )}

        {children}
      </div>
    </aside>
  )
}

export function VoiceList({
  speech,
  close,
  lang,
}: {
  speech: Speech
  close: () => void
  lang: string | null
}) {
  const [query, set] = useState("")
  const { update, allowOnlineVoices } = useSettingsStore()
  const allowedLangs = lang ? fallbackCodesFor(lang) : []
  const filtered = speech.voices.filter((v) =>
    (v.name + " " + v.lang + " " + languageName(voiceLang(v.lang)))
      .toLowerCase()
      .includes(query.toLowerCase()),
  )
  return (
    <>
      <label className="row search">
        <Search />
        <input
          placeholder="Search voice or language"
          aria-label="Search voices"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="enhanceBox" style={{ marginTop: 10 }}>
        <div className="row between enhanceRow">
          <span>
            Allow online voices (Hindi, Chinese, Japanese, French…)
          </span>
          <button
            type="button"
            role="switch"
            aria-label="Allow online browser voices"
            aria-checked={allowOnlineVoices}
            onClick={() => update({ allowOnlineVoices: !allowOnlineVoices })}
          />
        </div>
      </div>
      <p>
        Local voices keep drafts strictly offline. Online browser voices unlock extra languages via
        your browser speech service.
      </p>
      {speech.voices.length > 0 && lang && allowedLangs.length > 0 && !speech.voices.some((v) => allowedLangs.includes(voiceLang(v.lang))) && (
        <p className="notice">
          This browser has no {languageName(lang)} voice installed. Open VoiceDesk in Microsoft Edge
          or install the {languageName(lang)} speech pack in your OS settings.
        </p>
      )}
      {!speech.voices.length ? (
        <p className="notice">
          No local voices detected. Switch to <strong>Studio AI</strong> for built-in neural voices,
          or install a language pack in your OS settings.
        </p>
      ) : !filtered.length ? (
        <p>No matches.</p>
      ) : null}
      {Array.from(new Set(filtered.map((v) => v.lang)))
        .sort((a, b) => {
          const aMatch = allowedLangs.includes(voiceLang(a)) ? 0 : 1
          const bMatch = allowedLangs.includes(voiceLang(b)) ? 0 : 1
          if (aMatch !== bMatch) return aMatch - bMatch
          return a.localeCompare(b)
        })
        .map((group) => (
          <section key={group}>
            <h3>
              {languageName(voiceLang(group))} · {group}
            </h3>
            {filtered
              .filter((v) => v.lang === group)
              .map((v) => {
                const blockedByPrivacy = !v.localService && !allowOnlineVoices
                const wrongLang = !!lang && !allowedLangs.includes(voiceLang(v.lang))
                return (
                  <div className="row" key={v.voiceURI}>
                    <button
                      className="listItem"
                      disabled={blockedByPrivacy || wrongLang}
                      onClick={() => {
                        speech.stop()
                        update({ voice: v.voiceURI, engine: "device" })
                        close()
                      }}
                    >
                      {v.localService ? <Monitor /> : <Globe />}
                      {v.name} · {v.localService ? "Local" : "Online"}
                      {speech.selectedVoice === v && <Check />}
                    </button>
                    <IconButton
                      label={"Preview " + v.name}
                      disabled={blockedByPrivacy}
                      onClick={() => speech.previewVoice(v)}
                    >
                      <Play />
                    </IconButton>
                  </div>
                )
              })}
          </section>
        ))}
    </>
  )
}
