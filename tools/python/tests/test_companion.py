"""Unit tests for VoiceDesk Python Studio Companion modules."""

from __future__ import annotations

from array import array
import json
from pathlib import Path
import sys
import tempfile
import unittest

TOOLS_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = TOOLS_ROOT.parents[1]
sys.path.insert(0, str(TOOLS_ROOT))

from voicedesk_tools import (  # noqa: E402
    analyze_readability,
    apply_soft_noise_gate,
    apply_warmth_eq,
    ascii_waveform,
    build_audiobook,
    build_cues,
    count_syllables,
    enhance_wav,
    export_chapter_bundle,
    format_readability_markdown,
    generate_test_tone,
    remove_dc_offset,
    split_chapters,
    to_lrc,
    to_srt,
    to_transcript_md,
    to_vtt,
    write_subtitles,
)
from voicedesk_tools.cli import main as cli_main  # noqa: E402


class SubtitleTests(unittest.TestCase):
    def test_cues_scale_to_exact_wav_duration(self) -> None:
        text = "First short sentence.\n\nSecond sentence for testing captions!"
        cues = build_cues(text, pacing="natural", total_duration_ms=6200)
        self.assertEqual(len(cues), 2)
        self.assertEqual(cues[0].start_ms, 0)
        self.assertEqual(cues[-1].end_ms, 6200)
        self.assertLess(cues[0].end_ms, cues[1].start_ms)

        self.assertIn("-->", to_srt(cues))
        self.assertTrue(to_vtt(cues).startswith("WEBVTT"))
        self.assertIn("[ti:Demo]", to_lrc(cues, title="Demo"))
        self.assertIn("`00:00`", to_transcript_md(cues))

    def test_write_subtitles_invalid_format(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "subs.srt"
            count = write_subtitles("Hello world. Second line.", out, fmt="srt")
            self.assertEqual(count, 2)
            self.assertTrue(out.exists())
            with self.assertRaises(ValueError):
                write_subtitles("Hi", out, fmt="ass")


class ReadabilityTests(unittest.TestCase):
    def test_syllables_and_metrics(self) -> None:
        self.assertEqual(count_syllables("cat"), 1)
        self.assertGreaterEqual(count_syllables("beautiful"), 2)
        text = "The morning train left early. The fields looked bright and calm."
        report = analyze_readability(text)
        self.assertEqual(report.script, "Latin")
        self.assertEqual(report.sentences, 2)
        self.assertGreater(report.flesch_reading_ease, 50)
        self.assertIn("Flesch Reading Ease", format_readability_markdown(report))

    def test_speech_risk_warnings(self) -> None:
        risky = (
            'He said "hello and kept talking the the '
            + " ".join(["word"] * 32)
            + " https://example.com ("
        )
        warnings = analyze_readability(risky).warnings
        joined = " ".join(warnings)
        self.assertIn("30 words", joined)
        self.assertIn("URL", joined)
        self.assertIn("Repeated", joined)
        self.assertIn("double quotes", joined)
        self.assertIn("parentheses", joined)


class AudiobookTests(unittest.TestCase):
    def test_split_and_export_chapters(self) -> None:
        book = "# Opening\nFirst chapter text.\n\n## Journey\nSecond chapter text."
        chapters = split_chapters(book)
        self.assertEqual(len(chapters), 2)
        self.assertEqual(chapters[0][0].title, "Opening")
        self.assertEqual(chapters[1][0].filename, "02-journey.txt")

        with tempfile.TemporaryDirectory() as tmp:
            manifest = export_chapter_bundle(book, tmp)
            self.assertEqual(manifest["total_chapters"], 2)
            self.assertTrue((Path(tmp) / "manifest.json").exists())
            self.assertTrue((Path(tmp) / "01-opening.txt").exists())

    def test_build_audiobook_and_indexes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ch1 = Path(tmp) / "01-intro.wav"
            ch2 = Path(tmp) / "02-main.wav"
            out = Path(tmp) / "book.wav"
            generate_test_tone(ch1, frequency_hz=330.0, duration_seconds=0.3)
            generate_test_tone(ch2, frequency_hz=440.0, duration_seconds=0.4)
            result = build_audiobook([ch1, ch2], out, chapter_pause_ms=250.0)
            self.assertEqual(len(result["chapters"]), 2)
            self.assertTrue(out.exists())
            self.assertTrue(out.with_suffix(".chapters.txt").exists())
            data = json.loads(out.with_suffix(".chapters.json").read_text(encoding="utf-8"))
            self.assertEqual(data["chapters"][1]["title"], "Main")


class DspEffectsTests(unittest.TestCase):
    def test_dc_offset_warmth_gate_and_enhance(self) -> None:
        biased = array("h", [1200, 1400, 1000, 1200] * 100)
        centered = remove_dc_offset(biased)
        self.assertAlmostEqual(sum(centered) / len(centered), 0.0, delta=1.0)

        warmed = apply_warmth_eq(centered, 24000)
        self.assertEqual(len(warmed), len(centered))

        noisy = array("h", [50] * 2000 + [8000] * 500 + [50] * 2000)
        gated = apply_soft_noise_gate(noisy, 24000, threshold=200, attenuation=0.1)
        self.assertLess(abs(gated[100]), abs(noisy[100]))

        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "tone.wav"
            dst = Path(tmp) / "enhanced.wav"
            generate_test_tone(src, duration_seconds=0.5)
            report = enhance_wav(src, dst, warmth=True, gate=True)
            self.assertEqual(report.clipped_samples, 0)
            self.assertEqual(len(ascii_waveform(dst, width=20)), 20)

    def test_waveform_on_sample_wav_and_cli(self) -> None:
        sample = REPO_ROOT / "docs" / "VoiceDesk-sample.wav"
        spark = ascii_waveform(sample, width=32)
        self.assertEqual(len(spark), 32)
        self.assertEqual(cli_main(["waveform", str(sample), "--width", "24"]), 0)

    def test_gui_module_imports_cleanly(self) -> None:
        import voicedesk_tools.gui as gui_mod

        self.assertTrue(callable(gui_mod.launch_gui))


if __name__ == "__main__":
    unittest.main()
