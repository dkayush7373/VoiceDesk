# VoiceDesk Python Studio Companion

A **zero-dependency Python 3** companion toolkit (CLI + offline desktop GUI) for VoiceDesk. It lives completely inside `tools/python/` so it never alters or interferes with the Next.js web application.

## Requirements

- Python 3.10+ (standard library only — **no `pip install`** needed).
- Optional: `tkinter` (bundled with standard Windows/macOS Python) for the desktop GUI.

## Launch Desktop Companion GUI

```sh
PYTHONPATH=tools/python python -m voicedesk_tools gui
```

Includes four tabs: **Readability & Lint**, **Subtitles (SRT/VTT/LRC)**, **WAV Mastering** (warmth EQ, noise gate, ASCII waveform), and **Backup Validator**.

## CLI Commands

Run from `tools/python/` (or set `PYTHONPATH=tools/python`):

```sh
# Inspect an exported WAV (duration, peak/RMS dBFS, clipping, edge silence)
python -m voicedesk_tools analyze ../../docs/VoiceDesk-sample.wav

# Render an ASCII amplitude sparkline
python -m voicedesk_tools waveform ../../docs/VoiceDesk-sample.wav --width 60

# Generate a smooth cosine-faded sine test WAV
python -m voicedesk_tools test-tone tone.wav --freq 440 --seconds 1.5

# Trim dead air, apply cosine fades, and gently normalize loudness
python -m voicedesk_tools master input.wav output.wav --target-db -1.0

# Full DSP chain: DC removal + soft noise gate + warmth EQ + normalization
python -m voicedesk_tools enhance input.wav studio.wav --gate

# Merge multiple exported WAV chunks with natural pause gaps
python -m voicedesk_tools merge full.wav part1.wav part2.wav --pause-ms 300

# Prepare text (script detection, normalization, sentence split, clause chunks)
python -m voicedesk_tools prep notes.txt --max-chars 180

# Score readability (Flesch / Grade level), WAV size estimates, and speech warnings
python -m voicedesk_tools readability draft.md

# Export SRT, WebVTT, LRC, or timestamped Markdown subtitles (optionally matched to WAV duration)
python -m voicedesk_tools subtitles draft.txt captions.srt --format srt --duration-ms 6200

# Split a multi-chapter book into numbered chapter TXT files + manifest.json
python -m voicedesk_tools split-chapters book.md chapters_out/

# Stitch chapter WAVs into one mastered audiobook + YouTube/Podcast chapter timestamps
python -m voicedesk_tools build-audiobook audiobook.wav 01-intro.wav 02-chapter.wav

# Validate a VoiceDesk JSON backup or pronunciation dictionary
python -m voicedesk_tools validate-backup voicedesk-backup.json
python -m voicedesk_tools validate-dict pronunciations.json
```

## Run tests

```sh
python -m unittest discover -s tools/python/tests -v
```
