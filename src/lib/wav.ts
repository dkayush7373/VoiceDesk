// 16-bit mono PCM in a RIFF container. Keep chunks separate so a long
// recording does not need a second full-length Float32Array.
export function pcm16(samples: Float32Array): ArrayBuffer {
  const data = new ArrayBuffer(samples.length * 2)
  const view = new DataView(data)
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.min(1, Math.max(-1, samples[i]))
    if (!Number.isFinite(sample)) throw new Error("The engine returned invalid audio.")
    view.setInt16(2 * i, Math.round(sample * (sample < 0 ? 32768 : 32767)), true)
  }
  return data
}

// Trim excessive leading/trailing dead air inside a model output chunk and
// apply short raised-cosine fade ramps so chunk joins never click or pop.
export function smoothEdges(
  input: Float32Array,
  rate: number,
  fadeInMs = 12,
  fadeOutMs = 18,
): Float32Array {
  const out = new Float32Array(input)
  const fadeIn = Math.min(Math.floor((rate * fadeInMs) / 1000), Math.floor(out.length / 4))
  const fadeOut = Math.min(Math.floor((rate * fadeOutMs) / 1000), Math.floor(out.length / 4))
  for (let i = 0; i < fadeIn; i++) {
    const gain = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeIn)
    out[i] *= gain
  }
  for (let i = 0; i < fadeOut; i++) {
    const gain = 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeOut)
    out[out.length - 1 - i] *= gain
  }
  return out
}

// Gently level loudness toward -1 dBFS (~0.89) while limiting gain boost on
// very quiet clips and softly rounding peaks so long passages stay consistent.
export function normalizeSamples(input: Float32Array, targetPeak = 0.89): Float32Array {
  let peak = 0
  for (let i = 0; i < input.length; i++) {
    const s = input[i]
    if (!Number.isFinite(s)) throw new Error("The engine returned invalid audio.")
    const abs = Math.abs(s)
    if (abs > peak) peak = abs
  }
  if (peak < 0.01) return new Float32Array(input)
  const gain = Math.min(2.0, targetPeak / peak)
  const out = new Float32Array(input.length)
  for (let i = 0; i < input.length; i++) {
    const scaled = input[i] * gain
    out[i] = Math.abs(scaled) > 0.94 ? Math.tanh(scaled) : scaled
  }
  return out
}

export function trimSilence(input: Float32Array, rate: number, threshold = 0.004): Float32Array {
  let start = 0
  let end = input.length
  const pad = Math.floor(rate * 0.025)
  while (start < end && Math.abs(input[start]) < threshold) start++
  while (end > start && Math.abs(input[end - 1]) < threshold) end--
  if (start >= end) return new Float32Array(input)
  const from = Math.max(0, start - pad)
  const to = Math.min(input.length, end + pad)
  return input.slice(from, to)
}

export function masterChunk(samples: Float32Array, rate: number, smooth = true): Float32Array {
  if (!smooth) return samples
  return smoothEdges(normalizeSamples(trimSilence(samples, rate)), rate)
}

export function wavHeader(rate: number, bytes: number): ArrayBuffer {
  if (
    !Number.isInteger(rate) ||
    rate <= 0 ||
    rate > 384000 ||
    !Number.isInteger(bytes) ||
    bytes < 2 ||
    bytes % 2 ||
    bytes > 0xffffffff - 36
  ) {
    throw new Error("Invalid WAV sample rate or length.")
  }
  const header = new ArrayBuffer(44)
  const view = new DataView(header)
  function tag(at: number, s: string) {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i))
  }
  tag(0, "RIFF")
  view.setUint32(4, bytes + 36, true)
  tag(8, "WAVE")
  tag(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, "data")
  view.setUint32(40, bytes, true)
  return header
}

export class Recording {
  private parts: Blob[] = []
  private size = 0
  private rate = 0
  add(samples: Float32Array, rate: number, options?: { pauseMs?: number; smooth?: boolean }) {
    if (!samples.length || !rate || (this.rate && this.rate !== rate))
      throw new Error("Inconsistent audio stream.")
    const processed = options?.smooth ? masterChunk(samples, rate, true) : samples
    const pauseFrames = options?.pauseMs ? Math.max(0, Math.round((rate * options.pauseMs) / 1000)) : 0
    const nextBytes = processed.length * 2 + pauseFrames * 2
    if (this.size + nextBytes > 128 * 1024 * 1024)
      throw new Error("Audio exceeds 128 MB. Export a shorter selection.")
    this.rate = rate
    const part = new Blob([pcm16(processed)])
    this.parts.push(part)
    this.size += part.size
    if (pauseFrames > 0) {
      const gap = new Blob([new ArrayBuffer(pauseFrames * 2)])
      this.parts.push(gap)
      this.size += gap.size
    }
  }
  get totalBytes() {
    return this.size + 44
  }
  get durationSeconds() {
    return this.rate ? this.size / 2 / this.rate : 0
  }
  get sampleRate() {
    return this.rate
  }
  finish() {
    return new Blob([wavHeader(this.rate, this.size), ...this.parts], { type: "audio/wav" })
  }
}
