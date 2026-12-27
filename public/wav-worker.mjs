// The worker runs the official Kokoro browser bundle. Terminating it cancels
// both a model download and in-progress inference without affecting speechSynthesis.
const modelId = "onnx-community/Kokoro-82M-v1.0-ONNX"
const hub = "https://huggingface.co/" + modelId + "/resolve/main/"
const runtime = new URL("/vendor/kokoro/", self.location.origin).href
const modelFiles = new Set([
  "config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/model_quantized.onnx",
])
const bundledVoices = new Set([
  "af_heart",
  "af_bella",
  "af_nicole",
  "am_michael",
  "am_fenrir",
  "bf_emma",
  "bm_george",
])
const allowedVoices = new Set([
  ...bundledVoices,
  "af_alloy",
  "af_aoede",
  "af_jessica",
  "af_kore",
  "af_nova",
  "af_river",
  "af_sarah",
  "af_sky",
  "am_adam",
  "am_echo",
  "am_eric",
  "am_liam",
  "am_onyx",
  "am_puck",
  "am_santa",
  "bf_alice",
  "bf_isabella",
  "bf_lily",
  "bm_daniel",
  "bm_fable",
  "bm_lewis",
])
const nativeFetch = self.fetch.bind(self)

let enginePromise = null
let activeDevice = null
let routed = false
let latestRequestId = 0

// Only fixed model and voice filenames can leave this origin. Never forward any
// request body, headers, or query parameters supplied by the engine.
function routeAssets(bundled) {
  if (routed) return
  routed = true
  self.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : input, self.location.href)
    let path
    if (url.href.startsWith(hub)) {
      const name = url.href.slice(hub.length)
      if (name.startsWith("voices/") && name.endsWith(".bin")) {
        const id = name.slice("voices/".length, -".bin".length)
        if (allowedVoices.has(id)) {
          path = bundledVoices.has(id) ? runtime + id + ".bin" : hub + name
        }
      } else if (modelFiles.has(name)) {
        path = (bundled ? "/kokoro-model/" : hub) + name
      }
    } else if (url.href === runtime + "ort-wasm-simd-threaded.jsep.wasm") {
      path = url.href
    } else if (url.href === runtime + "ort-wasm-simd-threaded.jsep.mjs") {
      path = url.href
    } else if (url.origin === self.location.origin && url.pathname.startsWith("/models/")) {
      return new Response(null, { status: 404 })
    }
    if (!path) throw new Error("Unexpected engine asset")
    const response = await nativeFetch(path, { credentials: "omit", referrerPolicy: "no-referrer" })
    if (!response.ok) throw new Error("Asset unavailable: " + response.status)
    return response
  }
}

async function getEngine(device, bundled, requestId) {
  if (enginePromise && activeDevice === device) return enginePromise
  activeDevice = device
  routeAssets(bundled)
  enginePromise = (async () => {
    const { KokoroTTS, env } = await import("/vendor/kokoro/engine.mjs")
    env.wasmPaths = runtime
    self.postMessage({
      kind: "loading",
      requestId,
      isolated: Boolean(self.crossOriginIsolated),
    })
    let last = -1
    const engine = await KokoroTTS.from_pretrained(modelId, {
      dtype: "q8",
      device,
      progress_callback: (info) => {
        if (info.status !== "progress" || info.file !== "onnx/model_quantized.onnx") return
        const mb = Math.floor(info.loaded / 100000) / 10
        if (mb === last) return
        last = mb
        self.postMessage({
          kind: "loading",
          requestId,
          loaded: info.loaded,
          total: info.total || 92361116,
        })
      },
    })
    self.postMessage({
      kind: "ready",
      requestId,
      device,
      isolated: Boolean(self.crossOriginIsolated),
    })
    return engine
  })().catch((error) => {
    enginePromise = null
    activeDevice = null
    throw error
  })
  return enginePromise
}

// Keep a simple pending queue that always skips superseded jobs immediately.
let running = false
let pendingJob = null

async function processJob(data) {
  const {
    chunks,
    device = "wasm",
    speed = 1,
    bundled = true,
    voice = "af_heart",
    requestId = 0,
  } = data
  const safeVoice = allowedVoices.has(voice) ? voice : "af_heart"
  let stage = "engine"
  try {
    stage = "model"
    const engine = await getEngine(device, bundled, requestId)
    if (requestId !== latestRequestId) return
    stage = "audio"
    self.postMessage({ kind: "start", requestId })
    for (let i = 0; i < chunks.length; i++) {
      if (requestId !== latestRequestId) return
      const text = chunks[i]
      const result = await engine.generate(text, { voice: safeVoice, speed })
      if (requestId !== latestRequestId) return
      if (!result.audio?.length || !result.sampling_rate) throw new Error("Empty speech output")
      const audio = new Float32Array(result.audio)
      self.postMessage(
        { kind: "audio", requestId, index: i, audio, rate: result.sampling_rate },
        [audio.buffer],
      )
    }
    if (requestId === latestRequestId) {
      self.postMessage({ kind: "done", requestId })
    }
  } catch (error) {
    if (requestId !== latestRequestId) return
    self.postMessage({
      kind: "error",
      requestId,
      stage,
      reason: error instanceof Error ? error.name : "Error",
    })
  }
}

async function drain() {
  if (running) return
  running = true
  try {
    while (pendingJob) {
      const job = pendingJob
      pendingJob = null
      if (job.requestId === latestRequestId) {
        await processJob(job)
      }
    }
  } finally {
    running = false
  }
}

self.onmessage = ({ data }) => {
  if (data?.kind === "cancel") {
    latestRequestId = Math.max(latestRequestId, (data.requestId ?? latestRequestId) + 1)
    pendingJob = null
    return
  }
  const reqId = typeof data?.requestId === "number" ? data.requestId : latestRequestId + 1
  latestRequestId = reqId
  pendingJob = { ...data, requestId: reqId }
  void drain()
}
