"""Unit tests for the offline VoiceDesk Python companion tools."""

from __future__ import annotations

from array import array
import math
from pathlib import Path
import sys
import tempfile
import unittest

TOOLS_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = TOOLS_ROOT.parents[1]
sys.path.insert(0, str(TOOLS_ROOT))

from voicedesk_tools import (  # noqa: E402
    analyze_wav,
    chunk_sentences,
    detect_script,
    master_wav,
    merge_wavs,
    normalize_pcm16,
    normalize_text,
    prepare_text,
    smooth_edges,
    split_sentences,
    validate_backup,
    validate_dictionary,
)
from voicedesk_tools.cli import main as cli_main  # noqa: E402
from voicedesk_tools.wav_tools import write_mono_pcm16  # noqa: E402


def _sine_pcm16(freq: float, seconds: float, rate: int = 24000, amp: int = 8000) -> array:
    frames = int(rate * seconds)
    return array(
        "h",
        (int(amp * math.sin(2.0 * math.pi * freq * i / rate)) for i in range(frames)),
    )


class TextToolsTests(unittest.TestCase):
    def test_detect_scripts(self) -> None:
        self.assertEqual(detect_script("Hello world").script, "Latin")
        self.assertEqual(detect_script("नमस्ते").suggested_lang, "hi")
        self.assertEqual(detect_script("নমস্কার").suggested_lang, "bn")
        self.assertEqual(detect_script("こんにちは世界").suggested_lang, "ja")
        self.assertEqual(detect_script("你好").suggested_lang, "zh")
        self.assertEqual(detect_script("1234").script, "Unknown")

    def test_normalize_text(self) -> None:
        self.assertEqual(
            normalize_text("**Ms. Rao** paid $5 (50%) vs. [Site](https://example.com)."),
            "Miss Rao paid 5 dollars (50 percent) versus Site.",
        )

    def test_split_sentences_multilingual(self) -> None:
        self.assertEqual(len(split_sentences("Dr. Kumar went. Done.")), 2)
        self.assertEqual(len(split_sentences("देव बरे करू! येवकार आसा।")), 2)
        self.assertEqual(len(split_sentences("你好！欢迎使用。")), 2)
        self.assertEqual(len(split_sentences('He said "Wait.\n\nNext paragraph.')), 2)

    def test_clause_chunking_and_prepare(self) -> None:
        text = "alpha beta gamma delta, epsilon zeta eta theta, iota kappa lambda mu"
        parts = chunk_sentences([text], max_chars=40)
        self.assertTrue(parts[0].endswith(","))
        report = prepare_text("Welcome to VoiceDesk. Enjoy smooth local audio.", rate=1.0)
        self.assertEqual(report.script, "Latin")
        self.assertEqual(report.words, 7)
        self.assertEqual(len(report.sentences), 2)


class WavToolsTests(unittest.TestCase):
    def test_sample_wav_analysis(self) -> None:
        sample = REPO_ROOT / "docs" / "VoiceDesk-sample.wav"
        report = analyze_wav(sample)
        self.assertEqual(report.sample_rate, 24000)
        self.assertEqual(report.channels, 1)
        self.assertEqual(report.frames, 148800)
        self.assertEqual(report.peak_sample, 18149)
        self.assertAlmostEqual(report.duration_seconds, 6.2, places=2)

    def test_smooth_normalize_master_and_merge(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            a = Path(tmp) / "a.wav"
            b = Path(tmp) / "b.wav"
            mastered = Path(tmp) / "mastered.wav"
            merged = Path(tmp) / "merged.wav"

            tone_a = array("h", [0] * 2400) + _sine_pcm16(440.0, 0.25) + array("h", [0] * 2400)
            tone_b = _sine_pcm16(523.25, 0.25)
            write_mono_pcm16(a, tone_a, 24000)
            write_mono_pcm16(b, tone_b, 24000)

            faded = smooth_edges(tone_b, 24000, fade_in_ms=10, fade_out_ms=10)
            self.assertEqual(faded[0], 0)
            self.assertEqual(faded[-1], 0)

            leveled = normalize_pcm16(tone_b, target_dbfs=-1.0)
            self.assertGreater(max(abs(s) for s in leveled), max(abs(s) for s in tone_b))

            master_report = master_wav(a, mastered)
            self.assertLess(master_report.duration_seconds, analyze_wav(a).duration_seconds)

            merge_report = merge_wavs([a, b], merged, pause_ms=200)
            self.assertGreater(merge_report.duration_seconds, 0.6)
            self.assertEqual(cli_main(["analyze", str(merged)]), 0)


class BackupValidatorTests(unittest.TestCase):
    def _base_rules(self) -> dict[str, bool]:
        return {
            "collapseWhitespace": True,
            "removeEmojis": True,
            "removeMarkdown": True,
            "expandAbbreviations": True,
            "expandCurrency": True,
            "expandPercentages": True,
            "expandDates": True,
            "expandTimes": True,
            "expandNumbers": True,
            "readUrlsAsLink": True,
            "readEmailsAsSpelled": True,
        }

    def test_dictionary_validation(self) -> None:
        self.assertEqual(validate_dictionary({"API": "ay pee eye"}), [])
        self.assertTrue(validate_dictionary({"bad key": "val"}))
        self.assertTrue(validate_dictionary(["not", "a", "dict"]))

    def test_backup_validation_legacy_and_studio(self) -> None:
        backup = {
            "version": 1,
            "theme": "dark",
            "settings": {
                "engine": "neural",
                "kokoroVoice": "af_heart",
                "pacing": "natural",
                "smoothAudio": True,
                "warmth": True,
                "allowOnlineVoices": False,
                "voice": "",
                "rate": 1.0,
                "pitch": 1.0,
                "volume": 1.0,
                "font": 22,
                "spacing": 1.8,
                "focus": False,
                "cleanup": True,
                "rules": self._base_rules(),
                "dict": {"Kokoro": "ko ko ro"},
                "presets": [],
                "wake": False,
            },
            "draft": {"text": "Hello", "index": 0},
            "history": [],
        }
        res = validate_backup(backup)
        self.assertTrue(res.valid, res.errors)
        self.assertEqual(res.summary["voice"], "af_heart")

        bad = dict(backup, version=99)
        self.assertFalse(validate_backup(bad).valid)


if __name__ == "__main__":
    unittest.main()
