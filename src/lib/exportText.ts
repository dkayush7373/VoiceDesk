import { chunkText } from "./chunkText"
import { splitSentences } from "./splitSentences"
import { pronounce, normalizeText } from "./normalize"
import type { Settings } from "@/store/useSettingsStore"

export type Pacing = "tight" | "natural" | "relaxed" | "audiobook"
export type PacingProfile = {
  label: string
  description: string
  clauseMs: number
  sentenceMs: number
  questionMs: number
  paragraphMs: number
}

export const PACING_PROFILES: Record<Pacing, PacingProfile> = {
  tight: { label: "Tight", description: "Fast & punchy", clauseMs: 70, sentenceMs: 160, questionMs: 220, paragraphMs: 320 },
  natural: { label: "Natural", description: "Balanced breath", clauseMs: 120, sentenceMs: 280, questionMs: 350, paragraphMs: 540 },
  relaxed: { label: "Relaxed", description: "Calm & unhurried", clauseMs: 170, sentenceMs: 380, questionMs: 460, paragraphMs: 720 },
  audiobook: { label: "Audiobook", description: "Expressive pauses", clauseMs: 220, sentenceMs: 480, questionMs: 580, paragraphMs: 920 },
}

export type ExportSegment = {
  text: string
  pauseMs: number
}

function pauseAfter(text: string, isParagraphEnd: boolean, pacing: Pacing): number {
  const profile = PACING_PROFILES[pacing]
  if (isParagraphEnd) return profile.paragraphMs
  if (/[?!]["”’)]*$/.test(text)) return profile.questionMs
  if (/[.…]["”’)]*$/.test(text)) return profile.sentenceMs
  if (/[,;:—–]$/.test(text)) return profile.clauseMs
  return profile.clauseMs
}

export function exportSegments(
  text: string,
  prefs: Pick<Settings, "cleanup" | "dict" | "rules">,
  pacing: Pacing = "natural",
): ExportSegment[] {
  const spoken = pronounce(prefs.cleanup ? normalizeText(text, prefs.rules) : text, prefs.dict)
  if (!/[\p{L}\p{N}]/u.test(spoken)) throw new Error("Add words or numbers before exporting.")
  if (/[\p{L}]/u.test(spoken.replace(/\p{Script=Latin}/gu, "")))
    throw new Error("Studio Kokoro voices support English. Switch to Device voice for other scripts.")

  const paragraphs = spoken
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

  const segments: ExportSegment[] = []
  paragraphs.forEach((paragraph, pIndex) => {
    const isLastParagraph = pIndex === paragraphs.length - 1
    const sentences = splitSentences(paragraph)
    sentences.forEach((sentence, sIndex) => {
      const isLastSentence = sIndex === sentences.length - 1
      const parts = chunkText([sentence], 180)
      if (parts.some((s) => s.length > 180))
        throw new Error("A word or URL exceeds 180 characters. Shorten it or enable URL cleanup.")
      parts.forEach((part, cIndex) => {
        const isLastChunk = cIndex === parts.length - 1
        const isLastOverall = isLastParagraph && isLastSentence && isLastChunk
        segments.push({
          text: part,
          pauseMs: isLastOverall ? 0 : pauseAfter(part, isLastSentence && isLastChunk, pacing),
        })
      })
    })
  })
  return segments
}

export function exportChunks(text: string, prefs: Pick<Settings, "cleanup" | "dict" | "rules">) {
  return exportSegments(text, prefs, "natural").map((s) => s.text)
}
