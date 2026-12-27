"""Command-line interface for VoiceDesk Python companion tools."""

from __future__ import annotations

import argparse
from dataclasses import asdict
import json
from pathlib import Path
import sys

from .audiobook import build_audiobook, export_chapter_bundle
from .backup_validator import load_and_validate_backup, load_and_validate_dictionary
from .dsp_effects import ascii_waveform, enhance_wav, generate_test_tone
from .readability import analyze_readability, format_readability_markdown
from .srt_tools import PACING_PAUSES_MS, write_subtitles
from .text_tools import prepare_text
from .wav_tools import analyze_wav, master_wav, merge_wavs


def _print_json(payload: object) -> None:
    print(json.dumps(payload, indent=2, ensure_ascii=False))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="voicedesk_tools",
        description="Offline Python audio, subtitle, audiobook, readability, and GUI tools for VoiceDesk.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_analyze = sub.add_parser("analyze", help="Inspect a 16-bit mono PCM WAV file")
    p_analyze.add_argument("file", help="Path to WAV file")

    p_wave = sub.add_parser("waveform", help="Print an ASCII sparkline waveform for a WAV file")
    p_wave.add_argument("file", help="Path to WAV file")
    p_wave.add_argument("--width", type=int, default=64)

    p_tone = sub.add_parser("test-tone", help="Generate a smooth test sine WAV file")
    p_tone.add_argument("output", help="Destination WAV file")
    p_tone.add_argument("--freq", type=float, default=440.0)
    p_tone.add_argument("--seconds", type=float, default=1.0)
    p_tone.add_argument("--rate", type=int, default=24000)

    p_master = sub.add_parser("master", help="Trim dead air, normalize, and fade a WAV file")
    p_master.add_argument("input", help="Source WAV file")
    p_master.add_argument("output", help="Output mastered WAV file")
    p_master.add_argument("--target-db", type=float, default=-1.0)
    p_master.add_argument("--fade-in", type=float, default=12.0)
    p_master.add_argument("--fade-out", type=float, default=18.0)

    p_enhance = sub.add_parser("enhance", help="Apply DC removal, warmth EQ, optional gate, and leveling")
    p_enhance.add_argument("input", help="Source WAV file")
    p_enhance.add_argument("output", help="Output enhanced WAV file")
    p_enhance.add_argument("--no-warmth", action="store_true")
    p_enhance.add_argument("--gate", action="store_true")
    p_enhance.add_argument("--target-db", type=float, default=-1.0)

    p_merge = sub.add_parser("merge", help="Join multiple WAV exports with pause gaps")
    p_merge.add_argument("output", help="Output merged WAV file")
    p_merge.add_argument("inputs", nargs="+", help="Input WAV files in order")
    p_merge.add_argument("--pause-ms", type=float, default=300.0)
    p_merge.add_argument("--no-smooth", action="store_true")

    p_prep = sub.add_parser("prep", help="Clean, detect script, split, and chunk a text file")
    p_prep.add_argument("file", help="Path to TXT or MD file")
    p_prep.add_argument("--max-chars", type=int, default=180)
    p_prep.add_argument("--rate", type=float, default=1.0)

    p_read = sub.add_parser("readability", help="Score readability and lint speech risks")
    p_read.add_argument("file", help="Path to TXT or MD file")
    p_read.add_argument("--json", action="store_true")

    p_subs = sub.add_parser("subtitles", help="Generate SRT, VTT, LRC, or Markdown transcript")
    p_subs.add_argument("input", help="Source TXT or MD file")
    p_subs.add_argument("output", help="Output caption file")
    p_subs.add_argument("--format", choices=("srt", "vtt", "lrc", "md"), default="srt")
    p_subs.add_argument("--pacing", choices=tuple(PACING_PAUSES_MS.keys()), default="natural")
    p_subs.add_argument("--rate", type=float, default=1.0)
    p_subs.add_argument("--duration-ms", type=int, default=None)
    p_subs.add_argument("--max-chars", type=int, default=84)

    p_split = sub.add_parser("split-chapters", help="Split a book draft into chapter TXT files + manifest")
    p_split.add_argument("input", help="Source book TXT or MD file")
    p_split.add_argument("output_dir", help="Destination folder")
    p_split.add_argument("--max-chars", type=int, default=180)
    p_split.add_argument("--rate", type=float, default=1.0)

    p_book = sub.add_parser("build-audiobook", help="Stitch chapter WAVs into a mastered audiobook + index")
    p_book.add_argument("output", help="Output audiobook WAV file")
    p_book.add_argument("inputs", nargs="+", help="Chapter WAV files in order")
    p_book.add_argument("--chapter-pause-ms", type=float, default=1200.0)
    p_book.add_argument("--target-db", type=float, default=-1.0)

    p_backup = sub.add_parser("validate-backup", help="Validate a VoiceDesk JSON backup")
    p_backup.add_argument("file", help="Path to voicedesk-backup.json")

    p_dict = sub.add_parser("validate-dict", help="Validate a pronunciation dictionary JSON")
    p_dict.add_argument("file", help="Path to pronunciations.json")

    sub.add_parser("gui", help="Launch the offline Tkinter Studio Companion desktop window")

    p_serve = sub.add_parser("serve", help="Run the localhost-only neural TTS bridge for all languages")
    p_serve.add_argument("--port", type=int, default=8765)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "analyze":
            _print_json(asdict(analyze_wav(args.file)))
        elif args.command == "waveform":
            print(ascii_waveform(args.file, width=args.width))
        elif args.command == "test-tone":
            _print_json(
                asdict(
                    generate_test_tone(
                        args.output,
                        frequency_hz=args.freq,
                        duration_seconds=args.seconds,
                        sample_rate=args.rate,
                    )
                )
            )
        elif args.command == "master":
            report = master_wav(
                args.input,
                args.output,
                target_dbfs=args.target_db,
                fade_in_ms=args.fade_in,
                fade_out_ms=args.fade_out,
            )
            _print_json(asdict(report))
        elif args.command == "enhance":
            report = enhance_wav(
                args.input,
                args.output,
                warmth=not args.no_warmth,
                gate=args.gate,
                target_dbfs=args.target_db,
            )
            _print_json(asdict(report))
        elif args.command == "merge":
            report = merge_wavs(
                args.inputs,
                args.output,
                pause_ms=args.pause_ms,
                smooth=not args.no_smooth,
            )
            _print_json(asdict(report))
        elif args.command == "prep":
            text = Path(args.file).read_text(encoding="utf-8")
            _print_json(asdict(prepare_text(text, max_chars=args.max_chars, rate=args.rate)))
        elif args.command == "readability":
            text = Path(args.file).read_text(encoding="utf-8")
            report = analyze_readability(text)
            if args.json:
                _print_json(asdict(report))
            else:
                print(format_readability_markdown(report))
        elif args.command == "subtitles":
            text = Path(args.input).read_text(encoding="utf-8")
            count = write_subtitles(
                text,
                args.output,
                fmt=args.format,
                pacing=args.pacing,
                rate=args.rate,
                total_duration_ms=args.duration_ms,
                max_chars=args.max_chars,
                title=Path(args.input).stem,
            )
            _print_json({"output": args.output, "format": args.format, "cues": count})
        elif args.command == "split-chapters":
            text = Path(args.input).read_text(encoding="utf-8")
            _print_json(
                export_chapter_bundle(text, args.output_dir, max_chars=args.max_chars, rate=args.rate)
            )
        elif args.command == "build-audiobook":
            _print_json(
                build_audiobook(
                    args.inputs,
                    args.output,
                    chapter_pause_ms=args.chapter_pause_ms,
                    target_dbfs=args.target_db,
                )
            )
        elif args.command == "validate-backup":
            res = load_and_validate_backup(args.file)
            _print_json(asdict(res))
            return 0 if res.valid else 1
        elif args.command == "validate-dict":
            res = load_and_validate_dictionary(args.file)
            _print_json(asdict(res))
            return 0 if res.valid else 1
        elif args.command == "gui":
            from .gui import launch_gui

            launch_gui()
        elif args.command == "serve":
            from .neural_server import run_server

            print(f"VoiceDesk Neural TTS Bridge listening on http://127.0.0.1:{args.port}")
            run_server(host="127.0.0.1", port=args.port)
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
