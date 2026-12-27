# VoiceDesk package audit

Checked with npm view on 2026-12-21 UTC. Last publish is the publication date of the selected version, since registry modification time can reflect unrelated tags. This list covers project pins and planned phase tools. The lockfile records transitive packages. The two previously disclosed age exceptions are class-variance-authority and its dependency clsx.

| Package | Version | License | Last publish | Docs URL | Why chosen | Alternatives rejected |
|---|---|---|---|---|---|---|
| next | 16.5.3 | MIT | 2026-12-17 | https://nextjs.org/docs/app/getting-started/installation | App Router, next dev/build/start | Pages Router |
| react | 19.2.9 | MIT | 2026-10-14 | https://react.dev/reference/react | useState and effects, requested 19.2 | 19.3 outside requested minor |
| react-dom | 19.2.9 | MIT | 2026-10-14 | https://react.dev/reference/react-dom | DOM renderer matched to React | mismatched renderer |
| radix-ui | 1.9.1 | MIT | 2026-12-17 | https://www.radix-ui.com/primitives/docs/components/dialog | Dialog.Root for keyboard accessible sheets | custom focus trap |
| lucide-react | 1.94.0 | ISC | 2026-12-17 | https://lucide.dev/guide/packages/lucide-react | local SVG icons | icon webfont |
| sonner | 2.0.8 | MIT | 2026-08-09 | https://sonner.emilkowal.ski/ | Toaster and toast | custom notification queue |
| cmdk | 1.1.1 | MIT | 2025-03-14 | https://github.com/pacocoursey/cmdk#readme | Command and search through shadcn | hand-built combobox |
| cn | 0.5.2 | MIT | 2026-11-02 | https://github.com/shadcn-ui/cn#readme | cn utility in shadcn registry | separate tailwind-merge |
| class-variance-authority | 0.7.1 | Apache-2.0 | 2024-11-26 | https://ui.shadcn.com/docs/installation/manual.md | cva styling in shadcn button | handwritten variants |
| clsx | 2.1.1 | MIT | 2024-04-23 | https://github.com/lukeed/clsx#readme | dependency of cva | second class composer |
| zustand | 5.1.0 | MIT | 2026-11-06 | https://zustand.docs.pmnd.rs/reference/middlewares/persist | create and persist | Redux boilerplate |
| idb | 8.0.4 | ISC | 2026-10-06 | https://github.com/jakearchibald/idb#readme | openDB for local drafts and history | synchronous localStorage for files |
| @wrksz/themes | 2.1.2 | MIT | 2026-11-24 | https://github.com/jakubwarkusz/themes#readme | ThemeProvider and useTheme | next-themes |
| tailwindcss | 4.3.5 | MIT | 2026-11-06 | https://tailwindcss.com/docs/installation/framework-guides/nextjs | CSS import, v4 | v3 configuration |
| @tailwindcss/postcss | 4.3.5 | MIT | 2026-11-06 | https://tailwindcss.com/docs/installation/framework-guides/nextjs | Tailwind build plugin | separate CLI |
| postcss | 8.5.35 | MIT | 2026-12-11 | https://tailwindcss.com/docs/installation/framework-guides/nextjs | CSS processing | standalone CSS pipeline |
| tw-animate-css | 1.5.0 | MIT | 2026-12-15 | https://github.com/Wombosvideo/tw-animate-css#readme | motion utilities | JS motion library |
| shadcn | 4.24.1 | MIT | 2026-12-04 | https://ui.shadcn.com/docs/cli.md | add Command and Dialog | deprecated CLI |
| vitest | 5.1.2 | MIT | 2026-11-25 | https://vitest.dev/guide/ | vitest run and spies | Jest |
| vite | 8.4.4 | MIT | 2026-12-15 | https://vite.dev/config/shared-options.html | Vitest peer and path aliases | unsupported Vite 5 |
| jsdom | 31.3.0 | MIT | 2026-12-13 | https://vitest.dev/config/environment | Vitest DOM environment | happy-dom |
| @testing-library/react | 16.3.3 | MIT | 2026-08-27 | https://testing-library.com/docs/react-testing-library/api/ | renderHook, act, render | snapshots |
| @testing-library/dom | 10.4.2 | MIT | 2026-09-13 | https://testing-library.com/docs/react-testing-library/api/ | DOM queries for React tests | private component state |
| typescript | 6.0.3 | Apache-2.0 | 2026-04-16 | https://www.typescriptlang.org/tsconfig/noEmit.html | strict noEmit | 7 outside lint peer range |
| eslint | 10.17.0 | MIT | 2026-12-11 | https://eslint.org | flat config CLI | removed next lint |
| @next/eslint-plugin-next | 16.5.3 | MIT | 2026-12-17 | https://nextjs.org/docs/app/api-reference/config/eslint | Next recommended rules | preset with older ESLint peers |
| typescript-eslint | 8.76.0 | MIT | 2026-12-14 | https://typescript-eslint.io/getting-started/ | recommended and no-explicit-any | plain JS parser |
| eslint-plugin-react-hooks | 7.1.1 | MIT | 2026-04-17 | https://react.dev/reference/eslint-plugin-react-hooks | rules-of-hooks, exhaustive-deps | manual review alone |
| @types/node | 24.19.5 | MIT | 2026-12-10 | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/node | Node 24 definitions | Node 26 declarations |
| @types/react | 19.2.18 | MIT | 2026-07-30 | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react | React 19.2 declarations | 19.3 signatures |
| @types/react-dom | 19.2.7 | MIT | 2026-09-03 | https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react-dom | DOM 19.2 declarations | 19.3 signatures |
| mammoth | 1.13.1 | BSD-2-Clause | 2026-12-05 | https://github.com/mwilliamson/mammoth.js#readme | extractRawText only | HTML conversion |
| pdfjs-dist | 6.5.438 | Apache-2.0 | 2026-11-01 | https://mozilla.github.io/pdf.js/examples/ | getDocument and getTextContent | server OCR |
| lighthouse | 13.9.1 | Apache-2.0 | 2026-12-19 | https://raw.githubusercontent.com/GoogleChrome/lighthouse/main/readme.md | CLI JSON reports | estimated scores |
| kokoro-js | 1.2.1 | Apache-2.0 | 2025-05-03 | https://github.com/hexgrad/kokoro | KokoroTTS.from_pretrained and generate | remote TTS |
| onnxruntime-web | 1.22.0-dev.20250409-89f8206ba4 | MIT | 2025-04-09 | https://onnxruntime.ai/docs/get-started/with-javascript/web.html | JSEP loader and WASM matching the browser bundle | incompatible newer loaders |
| prettier | 3.10.3 | MIT | 2026-12-14 | https://prettier.io/docs/cli | Format source using --write in isolated tools directory | manual formatting |

Lighthouse and Prettier run outside the application. The server copies PDF.js and Mammoth worker resources directly from the pinned packages. The JavaScript module worker is served at /vendor/pdf.worker.mjs. A Turbopack URL query loader was not verified. See [PDF.js worker setup](https://github.com/mozilla/pdf.js/blob/master/examples/learning/helloworld.html) and the [Kokoro model card](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX).

## Browser WAV export

Rechecked kokoro-js 1.2.1 against the npm README, distribution, TypeScript declarations, and the Apache-2.0 model card. The supplied kokoro.web.js exposes KokoroTTS.from_pretrained, progress_callback, generate, and env.wasmPaths. It embeds ONNX Runtime Web 1.22.0-dev.20250409-89f8206ba4, also pinned transitively by Transformers 3.8.1. VoiceDesk serves the matching JSEP runtime files locally. The q8 model card size is 92.4 MB. The fp32 size is 326 MB.

The Node-only onnxruntime-node 1.21.0 postinstall attempted an unnecessary Linux CUDA download in the earlier install. Its [official install script](https://github.com/microsoft/onnxruntime/blob/v1.21.0/js/node/script/install.js) documents ONNXRUNTIME_NODE_INSTALL_CUDA=skip. The retry with that variable succeeded, but the full Node tree reported four high-severity findings involving sharp and tar. We removed the Node tree and ship the publisher’s standalone browser build and matching JSEP files. No Kokoro install command or CUDA workaround is needed for the final project. npm audit then reported zero vulnerabilities in the lockfile. It does not inspect vendored bundles or model weights. [Runtime checks](runtime.md) document the separate integrity checks.
