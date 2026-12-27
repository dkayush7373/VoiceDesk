# VoiceDesk

A local text-to-speech desk for listening to drafts and documents. The editor includes paste, undo after clear, reading estimates, IndexedDB autosave and a sample passage. Reading mode shows the current sentence, with optional focus mode, font and spacing controls. Browser voices are limited to those reported as local by the device.

## Try WAV export

The complete source ZIP includes Kokoro and its English q8 model. Once the app is running, enter an English passage and choose **Export WAV → Generate WAV → Download WAV**. The download icon opens the same dialog on phones. The CPU option uses WebAssembly. WebGPU is optional and device-dependent. The export works independently of any installed speech voices.

Kokoro uses the Heart voice, your speed, pronunciation dictionary and selected cleanup rules. The volume and pitch controls are for browser playback. You can cancel generation, preview the result and download a signed 16-bit mono WAV. The export size limit is 128 MiB. Use shorter passages on low-memory devices. The player meter measures the preview signal.

For Google Antigravity, open the extracted project folder containing package.json and ask the coding assistant to start with [ANTIGRAVITY.md](ANTIGRAVITY.md).

## Run locally

Use Node 24.15 or newer in the 24.x line. The verified environment used Node 24.22.3 and npm 11.19.1. Install from the lockfile and start the development server.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. To use the regular Play button, choose an installed local voice. For WAV export, no system voice is required. Use the production commands below to enable the offline shell. Stop the development server first if using the same port.

```sh
npm run lint
npm run typecheck
npm test
npm audit
npm run build
npm start
```

Development uses Turbopack. Production uses Next's bundled Webpack because the sandbox blocked a Turbopack CSS worker from binding a local port. The build generates the service worker and copies PDF.js and Mammoth assets. Serve over HTTPS or localhost and visit once online. Install through Settings or your browser menu where supported. The cached editor and device voices work independently of optional file readers.

## Model and privacy

The full ZIP contains the 92,361,116-byte q8 model under public/kokoro-model. The dependency installation still needs the npm registry on a fresh computer. The default app makes no third-party request for synthesis with the bundled model. To verify or restore all ten pinned browser and model assets, run `python3 scripts/restore-assets.py` from the project root. In a Git-only checkout the weights are intentionally ignored. Without those files, the export modal discloses the first-use download from Hugging Face.

Cache storage depends on the browser. Open the production app and export once while connected before going offline. Changing builds or clearing browser data may require reloading the engine. Never use network browser voices for confidential drafts. Only explicit Share or Copy actions hand text to another application or the clipboard.

## Reading

- Play starts reading from a user gesture. Use Ctrl/Command + K for commands. Away from text inputs, Space toggles reading, Esc stops, left/right skip sentences and ? opens help. Focused buttons keep their normal Space action.
- Click a sentence to start there. Read from cursor chooses the closest sentence start. The player seeks by sentence. Word highlights appear only for real word events on unchanged text.
- Adjust speed, pitch, volume, voice presets, smart cleanup and dictionary entries. Script suggestions are approximate. Confirm the language when using mixed text. Cleanup uses English conventions and ISO dates.
- Drop TXT, MD, PDF or DOCX files on the editor. Limits are 5 MB, 250,000 extracted characters, 300 PDF pages and 25 MB declared DOCX expansion. Scans need OCR elsewhere. Files stay in the browser.
- History retains up to 20 readings. Settings includes local backups, named presets, wake lock and clearing saved data. Downloads, clipboard contents and explicitly shared text are outside app storage.

## Limits

Device voices differ by operating system, browser and language pack. Network voices are disabled. Install a local voice if the picker is empty. Preview interrupts reading. Background tabs can suspend playback. The sleep timer attenuates successive utterances during its last minute because the browser exposes no continuous gain control for system speech. Voice changes and volume adjustments apply to subsequent chunks. Browser voices cannot produce downloadable audio.

## Verification

See [package audit](docs/package-audit.md) and [verification notes](docs/verification.md). The speech tests use a shared jsdom mock. Use a device with speech installed to listen for quality and platform-specific behavior.

## Screenshots

[Desktop](docs/desktop.png) · [Mobile](docs/mobile.png) · [WAV export](docs/export.png)

See [runtime sources and licenses](docs/runtime.md) for redistribution notes.
