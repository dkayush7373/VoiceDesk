export type KokoroVoice = {
  id: string
  name: string
  accent: "US" | "UK"
  lang: "en-US" | "en-GB"
  gender: "Female" | "Male"
  grade: string
  style: string
  bundled: boolean
}

export const KOKORO_VOICES: readonly KokoroVoice[] = [
  { id: "af_heart", name: "Heart", accent: "US", lang: "en-US", gender: "Female", grade: "A", style: "Warm & natural", bundled: true },
  { id: "af_bella", name: "Bella", accent: "US", lang: "en-US", gender: "Female", grade: "A-", style: "Expressive & bright", bundled: true },
  { id: "af_nicole", name: "Nicole", accent: "US", lang: "en-US", gender: "Female", grade: "B-", style: "Soft & intimate", bundled: true },
  { id: "am_michael", name: "Michael", accent: "US", lang: "en-US", gender: "Male", grade: "C+", style: "Steady narrator", bundled: true },
  { id: "am_fenrir", name: "Fenrir", accent: "US", lang: "en-US", gender: "Male", grade: "C+", style: "Rich & engaging", bundled: true },
  { id: "bf_emma", name: "Emma", accent: "UK", lang: "en-GB", gender: "Female", grade: "B-", style: "Clear British", bundled: true },
  { id: "bm_george", name: "George", accent: "UK", lang: "en-GB", gender: "Male", grade: "C", style: "Classic British", bundled: true },
  { id: "af_aoede", name: "Aoede", accent: "US", lang: "en-US", gender: "Female", grade: "C+", style: "Lyrical & calm", bundled: false },
  { id: "af_kore", name: "Kore", accent: "US", lang: "en-US", gender: "Female", grade: "C+", style: "Balanced & smooth", bundled: false },
  { id: "af_sarah", name: "Sarah", accent: "US", lang: "en-US", gender: "Female", grade: "C+", style: "Conversational", bundled: false },
  { id: "am_puck", name: "Puck", accent: "US", lang: "en-US", gender: "Male", grade: "C+", style: "Upbeat & crisp", bundled: false },
  { id: "af_alloy", name: "Alloy", accent: "US", lang: "en-US", gender: "Female", grade: "C", style: "Neutral studio", bundled: false },
  { id: "af_nova", name: "Nova", accent: "US", lang: "en-US", gender: "Female", grade: "C", style: "Clean & modern", bundled: false },
  { id: "af_sky", name: "Sky", accent: "US", lang: "en-US", gender: "Female", grade: "C-", style: "Light & breezy", bundled: false },
  { id: "af_jessica", name: "Jessica", accent: "US", lang: "en-US", gender: "Female", grade: "D", style: "Casual", bundled: false },
  { id: "af_river", name: "River", accent: "US", lang: "en-US", gender: "Female", grade: "D", style: "Relaxed", bundled: false },
  { id: "am_adam", name: "Adam", accent: "US", lang: "en-US", gender: "Male", grade: "F+", style: "Deep bass", bundled: false },
  { id: "am_echo", name: "Echo", accent: "US", lang: "en-US", gender: "Male", grade: "D", style: "Warm low", bundled: false },
  { id: "am_eric", name: "Eric", accent: "US", lang: "en-US", gender: "Male", grade: "D", style: "Friendly", bundled: false },
  { id: "am_liam", name: "Liam", accent: "US", lang: "en-US", gender: "Male", grade: "D", style: "Youthful", bundled: false },
  { id: "am_onyx", name: "Onyx", accent: "US", lang: "en-US", gender: "Male", grade: "D", style: "Broadcast", bundled: false },
  { id: "am_santa", name: "Santa", accent: "US", lang: "en-US", gender: "Male", grade: "D-", style: "Storyteller", bundled: false },
  { id: "bf_isabella", name: "Isabella", accent: "UK", lang: "en-GB", gender: "Female", grade: "C", style: "Polished UK", bundled: false },
  { id: "bf_alice", name: "Alice", accent: "UK", lang: "en-GB", gender: "Female", grade: "D", style: "Gentle UK", bundled: false },
  { id: "bf_lily", name: "Lily", accent: "UK", lang: "en-GB", gender: "Female", grade: "D", style: "Bright UK", bundled: false },
  { id: "bm_fable", name: "Fable", accent: "UK", lang: "en-GB", gender: "Male", grade: "C", style: "Storyteller UK", bundled: false },
  { id: "bm_daniel", name: "Daniel", accent: "UK", lang: "en-GB", gender: "Male", grade: "D", style: "Calm UK", bundled: false },
  { id: "bm_lewis", name: "Lewis", accent: "UK", lang: "en-GB", gender: "Male", grade: "D+", style: "Steady UK", bundled: false },
]

export const BUNDLED_KOKORO_VOICES = new Set(
  KOKORO_VOICES.filter((v) => v.bundled).map((v) => v.id),
)

export function isKokoroVoice(id: unknown): id is string {
  return typeof id === "string" && KOKORO_VOICES.some((v) => v.id === id)
}

export function getKokoroVoice(id: string): KokoroVoice {
  return KOKORO_VOICES.find((v) => v.id === id) ?? KOKORO_VOICES[0]
}
