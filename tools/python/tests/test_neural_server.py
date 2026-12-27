"""Unit tests for the localhost Python neural TTS bridge helpers."""

from __future__ import annotations

from pathlib import Path
import sys
import unittest

TOOLS_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(TOOLS_ROOT))

from voicedesk_tools.neural_server import (  # noqa: E402
    ALLOWED_VOICES,
    VOICE_CATALOG,
    _VOICE_PATTERN,
    _split_for_translate,
    format_pitch,
    format_rate,
    map_translate_code,
    run_server,
)


class NeuralServerTests(unittest.TestCase):
    def test_rate_and_pitch_formatting(self) -> None:
        self.assertEqual(format_rate(1.0), "+0%")
        self.assertEqual(format_rate(1.25), "+25%")
        self.assertEqual(format_rate(0.75), "-25%")
        self.assertEqual(format_rate(3.0), "+100%")
        self.assertEqual(format_pitch(1.0), "+0Hz")
        self.assertEqual(format_pitch(1.2), "+10Hz")
        self.assertEqual(format_pitch(0.6), "-20Hz")

    def test_translate_mapping_and_chunking(self) -> None:
        self.assertEqual(map_translate_code("kok"), "gom")
        self.assertEqual(map_translate_code("zh"), "zh-CN")
        self.assertEqual(map_translate_code("hi"), "hi")
        parts = _split_for_translate("Para one.\n\nPara two.\n\n" + "word " * 400, max_chars=500)
        self.assertGreaterEqual(len(parts), 3)

    def test_voice_catalog_covers_requested_languages(self) -> None:
        langs = {v["lang"] for v in VOICE_CATALOG}
        for code in ("en", "hi", "mr", "bn", "zh", "ja", "fr", "kn", "ta", "te", "ml", "gu", "es", "de", "it", "pt", "ko", "ar", "ru"):
            self.assertIn(code, langs)
        self.assertIn("hi-IN-SwaraNeural", ALLOWED_VOICES)
        self.assertIn("bn-IN-TanishaaNeural", ALLOWED_VOICES)
        self.assertIn("zh-CN-XiaoxiaoNeural", ALLOWED_VOICES)
        self.assertIn("ja-JP-NanamiNeural", ALLOWED_VOICES)
        self.assertIn("fr-FR-YvetteNeural", ALLOWED_VOICES)

    def test_voice_pattern_accepts_script_and_region_subtags(self) -> None:
        self.assertIsNotNone(_VOICE_PATTERN.match("iu-Latn-CA-SiqiniqNeural"))
        self.assertIsNotNone(_VOICE_PATTERN.match("iu-Cans-CA-TaqqiqNeural"))
        self.assertIsNotNone(_VOICE_PATTERN.match("zh-CN-liaoning-XiaobeiNeural"))
        self.assertIsNotNone(_VOICE_PATTERN.match("hi-IN-SwaraNeural"))
        self.assertIsNone(_VOICE_PATTERN.match("invalid-voice"))

    def test_refuses_non_localhost_bind(self) -> None:
        with self.assertRaises(ValueError):
            run_server(host="0.0.0.0", port=8765)


if __name__ == "__main__":
    unittest.main()
