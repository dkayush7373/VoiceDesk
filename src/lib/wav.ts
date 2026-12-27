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
  add(samples: Float32Array, rate: number) {
    if (!samples.length || !rate || (this.rate && this.rate !== rate))
      throw new Error("Inconsistent audio stream.")
    if (this.size + samples.byteLength / 2 > 128 * 1024 * 1024)
      throw new Error("Audio exceeds 128 MB. Export a shorter selection.")
    this.rate = rate
    const part = new Blob([pcm16(samples)])
    this.parts.push(part)
    this.size += part.size
  }
  finish() {
    return new Blob([wavHeader(this.rate, this.size), ...this.parts], { type: "audio/wav" })
  }
}
