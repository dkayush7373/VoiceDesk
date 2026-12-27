import { Install } from "./Install"
import { useState } from "react"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTheme } from "@wrksz/themes/client"
import { useSettingsStore, initial, validSettings } from "@/store/useSettingsStore"
import { saveJSON, readJSON } from "@/lib/files"
import { validEntry } from "@/lib/library"
import type { useLibrary } from "@/hooks/useLibrary"
import { IconButton, type Speech } from "./Controls"
type Lib = ReturnType<typeof useLibrary>
export function History({ lib, close }: { lib: Lib; close: () => void }) {
  return (
    <>
      {!lib.history.length && (
        <p>Recent readings appear here when you play text, import a document, or switch drafts.</p>
      )}
      {lib.history.map((entry, i) => (
        <div className="row" key={i}>
          <button
            className="listItem"
            onClick={() => {
              lib.restore(entry)
              close()
            }}
          >
            <span>
              {entry.text.slice(0, 40)}
              <small>Resume at sentence {entry.index + 1}</small>
            </span>
          </button>
          <IconButton
            label={"Delete reading " + (i + 1)}
            onClick={() => lib.setHistory(lib.history.filter((h) => h !== entry))}
          >
            <Trash2 />
          </IconButton>
        </div>
      ))}
      {!!lib.history.length && (
        <button className="outline" onClick={() => lib.setHistory([])}>
          Clear history
        </button>
      )}
    </>
  )
}
export function Settings({
  lib,
  speech,
  open,
  clear,
}: {
  lib: Lib
  speech: Speech
  open: (id: string) => void
  clear: () => void
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const { update, ...settings } = useSettingsStore()
  const [name, set] = useState("")
  const [confirm, ask] = useState(false)
  const { presets, rate, pitch } = settings
  async function restore(file: File) {
    try {
      const data = await readJSON(file, 64000000)
      if (!data || typeof data !== "object") throw Error()
      const v = data as Record<string, unknown>
      if (
        v.version !== 1 ||
        !validSettings(v.settings) ||
        !validEntry(v.draft) ||
        !Array.isArray(v.history) ||
        v.history.length > 20 ||
        !v.history.every(validEntry) ||
        (v.theme !== "dark" && v.theme !== "light")
      )
        throw Error()
      speech.stop()
      lib.restore(v.draft, v.history)
      update(v.settings)
      setTheme(v.theme)
      open("")
      toast.success("Backup restored")
    } catch {
      toast.error("Invalid VoiceDesk backup. Your data has been kept.")
    }
  }
  return (
    <>
      <button
        className="listItem"
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      >
        Theme · {resolvedTheme}
      </button>
      <button className="listItem" onClick={() => open("Choose voice")}>
        Default voice · {speech.selectedVoice?.name ?? "Choose voice"}
      </button>
      <button className="listItem" onClick={() => open("Voice settings")}>
        Reading controls · {rate}×
      </button>
      <button className="listItem" onClick={() => open("Smart cleanup")}>
        Cleanup and pronunciation
      </button>
      <label className="row option">
        <input
          type="checkbox"
          disabled={!navigator.wakeLock}
          checked={settings.wake}
          onChange={(e) => update({ wake: e.target.checked })}
        />
        Keep screen on while reading {!navigator.wakeLock && "(unavailable)"}
      </label>
      <h3>My voice presets</h3>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || !speech.selectedVoice) return
          update({
            presets: [
              { name: name.trim(), voice: speech.selectedVoice.voiceURI, rate, pitch },
              ...presets.filter((p) => p.name !== name.trim()),
            ],
          })
          set("")
          toast.success("Preset saved")
        }}
      >
        <input
          placeholder="Preset name"
          aria-label="Preset name"
          value={name}
          required
          maxLength={60}
          onChange={(e) => set(e.target.value)}
        />
        <button className="outline" disabled={!speech.selectedVoice}>
          Save
        </button>
      </form>
      {presets.map((p, i) => (
        <div className="row" key={i}>
          <button
            className="listItem"
            onClick={() => {
              if (!speech.voices.some((v) => v.localService && v.voiceURI === p.voice))
                return toast.error("This voice is unavailable on your device.")
              update({ voice: p.voice, rate: p.rate, pitch: p.pitch })
              open("")
            }}
          >
            {p.name} · {p.rate}×
          </button>
          <IconButton
            label={"Delete " + p.name}
            onClick={() => update({ presets: presets.filter((x) => x !== p) })}
          >
            <Trash2 />
          </IconButton>
        </div>
      ))}
      <Install />
      <h3>Local data</h3>
      <button
        className="listItem"
        onClick={() =>
          saveJSON(
            {
              version: 1,
              settings,
              theme: resolvedTheme,
              draft: { text: lib.text, index: lib.index },
              history: lib.history,
            },
            "voicedesk-backup",
          )
        }
      >
        Download JSON backup
      </button>
      <label>
        Replace all data from backup
        <input
          type="file"
          accept=".json"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ""
            if (f) void restore(f)
          }}
        />
      </label>
      <button
        className="listItem danger"
        onClick={() => {
          if (!confirm) return ask(true)
          clear()
          update(initial)
          setTheme("dark")
          void lib.clear()
          open("")
        }}
      >
        {confirm ? "Confirm permanent deletion" : "Clear all local data"}
      </button>
    </>
  )
}
