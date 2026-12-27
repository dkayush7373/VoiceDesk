// The worker runs the official browser bundle. Terminating it cancels both a
// model download and in-progress inference without affecting speechSynthesis.
const modelId = "onnx-community/Kokoro-82M-v1.0-ONNX"
const hub = "https://huggingface.co/" + modelId + "/resolve/main/"
const runtime = new URL("/vendor/kokoro/", self.location.origin).href
const names = new Set([
  "config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/model_quantized.onnx",
])
const nativeFetch = self.fetch.bind(self)

// Only the fixed model filenames can leave this origin. Never forward any
// request body, headers or query parameters supplied by the engine.
function routeAssets(bundled) {
  self.fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : input, self.location.href)
    let path
    if (url.href.startsWith(hub)) {
      const name = url.href.slice(hub.length)
      if (name === "voices/af_heart.bin") path = runtime + "af_heart.bin"
      else if (names.has(name)) path = (bundled ? "/kokoro-model/" : hub) + name
    } else if (url.href === runtime + "ort-wasm-simd-threaded.jsep.wasm") {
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

self.onmessage = async ({ data }) => {
  const { chunks, device, speed, bundled } = data
  let stage = "engine"
  try {
    routeAssets(bundled)
    const { KokoroTTS, env } = await import("/vendor/kokoro/engine.mjs")
    env.wasmPaths = runtime
    stage = "model"
    self.postMessage({ kind: "loading" })
    let last = -1
    const engine = await KokoroTTS.from_pretrained(modelId, {
      dtype: "q8",
      device,
      progress_callback: (info) => {
        if (info.status !== "progress" || info.file !== "onnx/model_quantized.onnx") return
        const mb = Math.floor(info.loaded / 100000) / 10
        if (mb === last) return
        last = mb
        self.postMessage({ kind: "loading", loaded: info.loaded, total: info.total || 92361116 })
      },
    })
    stage = "audio"
    self.postMessage({ kind: "start" })
    for (const text of chunks) {
      const result = await engine.generate(text, { voice: "af_heart", speed })
      if (!result.audio?.length || !result.sampling_rate) throw new Error("Empty speech output")
      // Make a standalone buffer independent of the model's tensor storage.
      const audio = new Float32Array(result.audio)
      self.postMessage({ kind: "audio", audio, rate: result.sampling_rate }, [audio.buffer])
    }
    self.postMessage({ kind: "done" })
  } catch (error) {
    // Do not log the text or internal errors containing it.
    self.postMessage({
      kind: "error",
      stage,
      reason: error instanceof Error ? error.name : "Error",
    })
  }
}
