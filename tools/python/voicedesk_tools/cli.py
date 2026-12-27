"""Command-line interface for VoiceDesk Python companion tools."""

from __future__ import annotations

import argparse
from dataclasses import asdict
import json
from pathlib import Path
import sys

from .backup_validator import load_and_validate_backup, load_and_validate_dictionary
from .text_tools import prepare_text
from .wav_tools import analyze_wav, master_wav, merge_wavs


def _print_json(payload: object) -> None:
    print(json.dumps(payload, indent=2, ensure_ascii=False))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="voicedesk_tools",
        description="Offline Python audio, text, and backup utilities for VoiceDesk.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_analyze = sub.add_parser("analyze", help="Inspect a 16-bit mono PCM WAV file")
    p_analyze.add_argument("file", help="Path to WAV file")

    p_master = sub.add_parser("master", help="Trim dead air, normalize, and fade a WAV file")
    p_master.add_argument("input", help="Source WAV file")
    p_master.add_argument("output", help="Output mastered WAV file")
    p_master.add_argument("--target-db", type=float, default=-1.0)
    p_master.add_argument("--fade-in", type=float, default=12.0)
    p_master.add_argument("--fade-out", type=float, default=18.0)

    p_merge = sub.add_parser("merge", help="Join multiple WAV exports with pause gaps")
    p_merge.add_argument("output", help="Output merged WAV file")
    p_merge.add_argument("inputs", nargs="+", help="Input WAV files in order")
    p_merge.add_argument("--pause-ms", type=float, default=300.0)
    p_merge.add_argument("--no-smooth", action="store_true")

    p_prep = sub.add_parser("prep", help="Clean, detect script, split, and chunk a text file")
    p_prep.add_argument("file", help="Path to TXT or MD file")
    p_prep.add_argument("--max-chars", type=int, default=180)
    p_prep.add_argument("--rate", type=float, default=1.0)

    p_backup = sub.add_parser("validate-backup", help="Validate a VoiceDesk JSON backup")
    p_backup.add_argument("file", help="Path to voicedesk-backup.json")

    p_dict = sub.add_parser("validate-dict", help="Validate a pronunciation dictionary JSON")
    p_dict.add_argument("file", help="Path to pronunciations.json")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "analyze":
            _print_json(asdict(analyze_wav(args.file)))
        elif args.command == "master":
            report = master_wav(
                args.input,
                args.output,
                target_dbfs=args.target_db,
                fade_in_ms=args.fade_in,
                fade_out_ms=args.fade_out,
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
        elif args.command == "validate-backup":
            res = load_and_validate_backup(args.file)
            _print_json(asdict(res))
            return 0 if res.valid else 1
        elif args.command == "validate-dict":
            res = load_and_validate_dictionary(args.file)
            _print_json(asdict(res))
            return 0 if res.valid else 1
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
