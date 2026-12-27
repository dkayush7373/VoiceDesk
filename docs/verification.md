# Verification notes

The cloud environment had Node v24.22.3 and npm 11.19.1. The local Chromium instance reported zero system voices. Queue behavior, interruptions, cancellation, pause and missing completion events are covered with mocks. Listening on physical devices remains unverified.

Using a production server on port 3100 and isolated Lighthouse 13.9.1, the Phase 4 mobile run scored **97 performance, 100 accessibility and 100 best practices**. This is a lab result for the initial screen. Accessibility also requires manual review.

```sh
npx lighthouse http://localhost:3100 --output json --output-path report.json --only-categories=performance,accessibility,best-practices --chrome-flags="--headless"
```

The automated Chromium exercise imported TXT, MD, DOCX and PDF, rejected a blank PDF with an OCR message, and confirmed the two worker URLs returned JavaScript. A 60,800-character fixture had 1,600 sentences. The reader initially displayed 51 sentence buttons and the draft was restored after offline reload. Counts are debounced and highlighting is restricted to the current sentence. The first run also exposed an uncached icon URL, now included in the service worker manifest.

## WAV release

The production build compiled with Next 16.5.3 and Webpack. The new Lighthouse mobile report measured 100 performance, 100 accessibility and 100 best practices on localhost. Scores can vary across runs. The suite passed 65 tests across five files. The final npm audit reported zero vulnerabilities in the dependency tree.

The optional Python test requires Playwright and Chromium, which were already installed in the verification environment. From the project directory with a production server on port 3300, the check was run with the following command.

```sh
python3 tests/browser_export.py http://localhost:3300 /usr/bin/chromium ../scratch/verified.wav
```

Chromium generated a two-sentence English WAV with 148,800 frames, 24,000 Hz, 16-bit mono and 6.2 seconds of audio. The maximum absolute sample was 18,149. After an offline reload it generated a different recording with 43,200 frames lasting 1.8 seconds. The preview advanced and the analyser showed a nonzero signal for both files. Cancellation returned to the form. The test recorded zero external HTTP requests with bundled assets.

These checks used CPU WebAssembly. WebGPU performance, physical speaker sound quality and real mobile browser behavior remain unverified. The included model run does not test first-use Hugging Face downloads inside a user's browser.
