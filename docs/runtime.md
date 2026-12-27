# Speech runtime provenance

VoiceDesk uses unmodified browser distributions. Their checksums are in [scripts/assets.json](../scripts/assets.json). The project is set up to serve them from its own origin.

| Asset | Exact source | License |
| --- | --- | --- |
| engine.mjs and af_heart.bin | [kokoro-js 1.2.1](https://www.npmjs.com/package/kokoro-js/v/1.2.1), dist/kokoro.web.js and voices/af_heart.bin | [Apache-2.0](../runtime/kokoro/LICENSE-kokoro.txt) |
| ort-wasm-simd-threaded.jsep.mjs and .wasm | [onnxruntime-web 1.22.0-dev.20250409-89f8206ba4](https://github.com/microsoft/onnxruntime/tree/89f8206ba4f1c22c39e0297fb55272e8ce8cd7d0), dist folder | [MIT](../runtime/kokoro/LICENSE-onnxruntime.txt) |
| config.json, tokenizer.json, tokenizer_config.json and onnx/model_quantized.onnx | [onnx-community/Kokoro-82M-v1.0-ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), derived from [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | [Apache-2.0](../runtime/kokoro/LICENSE-kokoro.txt) per model card |

The model SHA-256 matches the Hugging Face LFS object ID. Keep the upstream licenses with the files. Review [ONNX third-party notices](https://github.com/microsoft/onnxruntime/blob/89f8206ba4f1c22c39e0297fb55272e8ce8cd7d0/ThirdPartyNotices.txt) and upstream bundled code including the [phonemizer](https://github.com/xenova/phonemizer.js) before public redistribution. Checksums establish that the artifacts match this distribution. They are not a security or licensing audit.

Run `python3 scripts/restore-assets.py` to verify existing files. Missing runtime files are restored from the exact npm archives after integrity checks without running any install script. Missing model files come from the public Hugging Face repository. If a checksum differs, the tool stops instead of overwriting it.

The audio library's save helper cannot be used in its Web Worker context. VoiceDesk receives generated float samples from the worker and builds one PCM WAV in the browser. There is no browser speech recording, audio capture permission or server conversion.
