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
  Volume2,
  X,
  Gauge,
  AudioLines,
  Headphones,
} from "lucide-react"
import { useSettingsStore } from "@/store/useSettingsStore"
import { voiceLang } from "@/lib/detectLanguage"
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
const presets = [
  ["Normal", 1, 1],
  ["Slow & clear", 0.75, 1],
  ["Fast", 1.5, 1],
  ["Podcast", 0.95, 0.85],
] as const
export function VoicePanel({
  speech,
  open,
  children,
}: {
  speech: Speech
  open: (id: string) => void
  children?: ReactNode
}) {
  const { rate, pitch, volume, selectedVoice, status } = speech
  const { update } = useSettingsStore()
  return (
    <aside className="panel">
      <div className="row between panelTitle">
        <h2>
          <SlidersHorizontal /> Voice settings
        </h2>
        <IconButton
          label="Reset voice settings"
          onClick={() => update({ rate: 1, pitch: 1, volume: 1, voice: "" })}
        >
          <RotateCcw />
        </IconButton>
      </div>
      <div className="panelBody">
        <div>
          <div className="fieldLabel">Voice</div>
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
                  {selectedVoice?.name ??
                    (status === "loading-voices" ? "Finding voices…" : "System default")}
                </strong>
                <small>
                  {selectedVoice
                    ? selectedVoice.lang + " · Local" + (selectedVoice.default ? " · Default" : "")
                    : status === "unsupported"
                      ? "Speech unavailable"
                      : status === "loading-voices"
                        ? "Checking device"
                        : "No local voice found"}
                </small>
              </span>
              <ChevronDown />
            </button>
            <IconButton
              label="Preview voice (stops current reading)"
              className="listen"
              disabled={!selectedVoice}
              onClick={() => selectedVoice && speech.previewVoice(selectedVoice)}
            >
              <Play fill="currentColor" />
            </IconButton>
          </div>
        </div>
        <div>
          <div className="fieldLabel">Presets</div>
          <div className="pills">
            {presets.map(([name, r, p]) => (
              <button
                key={name}
                aria-pressed={r === rate && p === pitch}
                onClick={() => update({ rate: r, pitch: p })}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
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
  const { update } = useSettingsStore()
  const filtered = speech.voices.filter((v) =>
    (v.name + " " + v.lang).toLowerCase().includes(query.toLowerCase()),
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
      <p>
        Preview stops the current reading. Only device voices can read private text. The first
        matching local voice is used if your default is unavailable.
      </p>
      {!speech.voices.length ? (
        <p className="notice">
          No voices detected. Install a speech voice in your device’s language settings, then reopen
          VoiceDesk.
        </p>
      ) : !filtered.length ? (
        <p>No matches.</p>
      ) : null}
      {Array.from(new Set(filtered.map((v) => v.lang)))
        .sort()
        .map((group) => (
          <section key={group}>
            <h3>{group}</h3>
            {filtered
              .filter((v) => v.lang === group)
              .map((v) => (
                <div className="row" key={v.voiceURI}>
                  <button
                    className="listItem"
                    disabled={!v.localService || (!!lang && voiceLang(v.lang) !== lang)}
                    onClick={() => {
                      speech.stop()
                      update({ voice: v.voiceURI })
                      close()
                    }}
                  >
                    {v.localService ? <Monitor /> : <Globe />}
                    {v.name} · {v.localService ? "Local" : "Network"}
                    {speech.selectedVoice === v && <Check />}
                  </button>
                  <IconButton
                    label={"Preview " + v.name}
                    disabled={!v.localService}
                    onClick={() => speech.previewVoice(v)}
                  >
                    <Play />
                  </IconButton>
                </div>
              ))}
          </section>
        ))}
    </>
  )
}
