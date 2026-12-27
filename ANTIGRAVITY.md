# VoiceDesk · Google Antigravity handoff

## Prompt for the coding assistant

Open this existing VoiceDesk workspace and act as my senior full-stack mentor. I'm a third-year ISE student. First read this file, README.md, docs/verification.md and docs/package-audit.md. Run the application, confirm the tests below, then explain how text becomes audio in two to four sentences per step. Preserve working features and saved data. Work through routine steps without asking for approval. Only change the product when I ask for a change. Tell me exactly what you ran and which checks remain unverified. Do not publish or upload my text.

## Start here

1. If you have the full ZIP, extract it and open the folder containing package.json. All browser engine assets and model weights are included. Use Node 24.22.3 and npm 11.19.1 or versions that satisfy package.json. Run `node -v`, `npm ci`, then `npm run dev`. Open http://localhost:3000.
2. To test WAV export, enter a short English sentence and click **Export WAV → Generate WAV → Download WAV**. Choose CPU first. The editor's Play button uses installed local speech voices. A disabled Play button on a machine without voices does not block the separate WAV export.
3. Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm audit`. For production, stop the dev server and run `npm run build` and `npm start`. The postbuild script generates the offline shell. Verify offline behavior only after loading the production app and exporting once online.
4. Keep exact package pins and the lockfile. Before changing dependencies, check npm registry metadata, the official API and the audit log. Verify compatibility rather than guessing at version numbers.

## Architecture and behavior to preserve

- Next.js 16 App Router, React 19.2, strict TypeScript, Tailwind v4, shadcn Command, Lucide, Sonner, Zustand and idb. Dark-first layout, accessible dialogs, reduced motion and a mobile settings sheet. No accounts, application backend, analytics or remote text processing.
- Start at `src/app/page.tsx` for the editor, import panel, shortcuts and player. `src/components` includes the reading view, settings, history, export and accessible controls. Browser-only logic runs on the client.
- `useVoices` listens for late voice lists. `useSpeech` handles user-triggered playback, queueing, pauses, cancellation, boundary events, watchdog and interruptions. Only use voices reported as local. Word highlighting must depend on real word events. Keep sentence highlighting available.
- `src/lib` splits sentences and long chunks, detects scripts, normalizes English, applies the pronunciation dictionary and imports TXT, MD, PDF and DOCX. Never render HTML from a document. Keep file limits, cancellation and scanned PDF errors.
- `useLibrary` saves the local draft and last 20 readings in IndexedDB. `useSettingsStore` persists preferences. Preserve backup validation, manual share, clipboard fallback, wake lock and the sleep timer.
- WAV path runs separately. `WavExport.tsx` → `useWav.ts` → `exportText.ts` → `public/wav-worker.mjs` → `wav.ts`. The worker loads Kokoro 1.2.1 and runs the English Heart voice locally. It sends real sample buffers back to the app. The app constructs a single 16-bit mono WAV, creates a temporary object URL and measures the audio preview with a Web Audio analyser. Cancelling or closing terminates the worker.
- Keep the matching runtime in `runtime/kokoro`. The build copies it to `public/vendor/kokoro`. Do not add the Node Kokoro dependency tree. It triggered an unnecessary CUDA download and high-severity npm audit findings. The browser bundle requires neither CUDA nor a cloud TTS API.
- The full ZIP contains `public/kokoro-model`. If that ignored directory is missing after a Git checkout, run `python3 scripts/restore-assets.py` before starting Next to restore the pinned assets. Without the weights, the app discloses a first-use model download. That path accepts only fixed Hugging Face model filenames. Never put text into an external request.
- For a browser acceptance test, see `tests/browser_export.py`. Check cancellation, WAV header and nonzero samples, preview, offline export, storage and mobile layout. Keep the device-voice and neural export tests separate. Do not claim that a physical phone, a particular OS voice or WebGPU was tested without running it.

## What to report

Summarize any changes, the commands and results, the commit SHA if applicable, limitations and the next useful step. If no change is requested, explain the current code and report the verification results.
