"use client"
import { create } from "zustand"
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware"
import { defaults, isDictionary, type Dictionary } from "@/lib/normalize"
import { isKokoroVoice } from "@/lib/voices"
import { isCloudVoice } from "@/lib/cloudVoices"
import type { Pacing } from "@/lib/exportText"

export type EngineMode = "neural" | "cloud" | "device"
export type Preset = { name: string; voice: string; rate: number; pitch: number }

const VALID_PACINGS = new Set<Pacing>(["tight", "natural", "relaxed", "audiobook"])

export const initial = {
  engine: "neural" as EngineMode,
  kokoroVoice: "af_heart",
  cloudVoice: "en-US-AvaMultilingualNeural",
  pacing: "natural" as Pacing,
  smoothAudio: true,
  warmth: true,
  allowOnlineVoices: false,
  voice: "",
  rate: 1,
  pitch: 1,
  volume: 1,
  font: 22,
  spacing: 1.8,
  focus: false,
  cleanup: true,
  rules: defaults,
  dict: {} as Dictionary,
  presets: [] as Preset[],
  wake: false,
}
export type Settings = typeof initial
export const inRange = (v: unknown, min: number, max: number) =>
  typeof v === "number" && v >= min && v <= max

export function isPacing(v: unknown): v is Pacing {
  return typeof v === "string" && VALID_PACINGS.has(v as Pacing)
}

export function validSettings(v: unknown): v is Settings {
  if (!v || typeof v !== "object") return false
  const s = v as Settings
  return (
    Object.keys(v).length === Object.keys(initial).length &&
    (s.engine === "neural" || s.engine === "cloud" || s.engine === "device") &&
    isKokoroVoice(s.kokoroVoice) &&
    isCloudVoice(s.cloudVoice) &&
    isPacing(s.pacing) &&
    typeof s.smoothAudio === "boolean" &&
    typeof s.warmth === "boolean" &&
    typeof s.allowOnlineVoices === "boolean" &&
    typeof s.voice === "string" &&
    inRange(s.rate, 0.5, 2) &&
    inRange(s.pitch, 0, 2) &&
    inRange(s.volume, 0, 1) &&
    inRange(s.font, 16, 40) &&
    inRange(s.spacing, 1.3, 2.5) &&
    [s.focus, s.cleanup, s.wake].every((b) => typeof b === "boolean") &&
    isDictionary(s.dict) &&
    !!s.rules &&
    Object.keys(s.rules).length === Object.keys(defaults).length &&
    (Object.keys(defaults) as (keyof typeof defaults)[]).every(
      (k) => typeof s.rules[k] === "boolean",
    ) &&
    Array.isArray(s.presets) &&
    s.presets.every(
      (p) =>
        p &&
        typeof p.name === "string" &&
        typeof p.voice === "string" &&
        inRange(p.rate, 0.5, 2) &&
        inRange(p.pitch, 0, 2),
    )
  )
}

// Upgrade previously saved v1 settings objects cleanly instead of discarding them.
export function migrateSettings(v: unknown): Settings | null {
  if (!v || typeof v !== "object") return null
  const merged = { ...initial, ...(v as Record<string, unknown>) }
  return validSettings(merged) ? merged : null
}

export const useStorageWarning = create<boolean>(() => false)
export function safeStorage(get = () => window.localStorage): StateStorage {
  const warn = () => useStorageWarning.setState(true)
  return {
    getItem(key) {
      try {
        const raw = get().getItem(key)
        if (!raw) return null
        const parsed = JSON.parse(raw) as { state?: unknown; version?: number }
        if (validSettings(parsed?.state)) return raw
        const migrated = migrateSettings(parsed?.state)
        if (migrated) return JSON.stringify({ ...parsed, state: migrated })
        warn()
      } catch {
        warn()
      }
      return null
    },
    setItem(key, value) {
      try {
        get().setItem(key, value)
      } catch {
        warn()
      }
    },
    removeItem(key) {
      try {
        get().removeItem(key)
      } catch {
        warn()
      }
    },
  }
}
type Store = Settings & { update: (patch: Partial<Settings>) => void }
export const useSettingsStore = create<Store>()(
  persist((set) => ({ ...initial, update: (patch) => set(patch) }), {
    name: "voicedesk-settings",
    storage: createJSONStorage(() => safeStorage()),
    skipHydration: true,
  }),
)
