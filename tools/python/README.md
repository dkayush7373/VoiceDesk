# VoiceDesk Python Companion Tools

A **zero-dependency Python 3** toolkit for offline WAV mastering, text preparation, and backup validation. It lives completely separately in `tools/python/` so it never alters or affects the Next.js web application.

## Requirements

- Python 3.10+ (standard library only — no `pip install` needed).

## Commands

Run from `tools/python/` (or set `PYTHONPATH=tools/python`):

```sh
# Inspect an exported WAV (duration, peak/RMS dBFS, clipping, edge silence)
python -m voicedesk_tools analyze ../../docs/VoiceDesk-sample.wav

# Trim dead air, apply anti-click cosine fades, and gently normalize loudness
python -m voicedesk_tools master input.wav output.wav --target-db -1.0

# Merge multiple exported WAV chunks with natural pause gaps
python -m voicedesk_tools merge full.wav part1.wav part2.wav --pause-ms 300

# Prepare text (script detection, normalization, sentence split, clause chunks)
python -m voicedesk_tools prep notes.txt --max-chars 180

# Validate a VoiceDesk JSON backup or pronunciation dictionary
python -m voicedesk_tools validate-backup voicedesk-backup.json
python -m voicedesk_tools validate-dict pronunciations.json
```

## Run tests

```sh
python -m unittest discover -s tools/python/tests -v
```
