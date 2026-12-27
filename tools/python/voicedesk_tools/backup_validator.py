"""Strict validator for VoiceDesk JSON backups and pronunciation dictionaries."""

from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
import re
from typing import Any

VALID_ENGINES = {"neural", "device"}
VALID_PACINGS = {"tight", "natural", "relaxed", "audiobook"}
VALID_THEMES = {"dark", "light"}
RULE_KEYS = {
    "collapseWhitespace",
    "removeEmojis",
    "removeMarkdown",
    "expandAbbreviations",
    "expandCurrency",
    "expandPercentages",
    "expandDates",
    "expandTimes",
    "expandNumbers",
    "readUrlsAsLink",
    "readEmailsAsSpelled",
}
KOKORO_VOICE_IDS = {
    "af_heart", "af_bella", "af_nicole", "am_michael", "am_fenrir", "bf_emma", "bm_george",
    "af_alloy", "af_aoede", "af_jessica", "af_kore", "af_nova", "af_river", "af_sarah", "af_sky",
    "am_adam", "am_echo", "am_eric", "am_liam", "am_onyx", "am_puck", "am_santa",
    "bf_alice", "bf_isabella", "bf_lily", "bm_daniel", "bm_fable", "bm_lewis",
}
_DICT_KEY_RE = re.compile(r"^[\w'-]{1,80}$", re.UNICODE)


@dataclass(frozen=True)
class ValidationResult:
    valid: bool
    errors: list[str]
    summary: dict[str, Any]


def _in_range(val: Any, low: float, high: float) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and low <= val <= high


def validate_dictionary(data: Any) -> list[str]:
    """Validate a VoiceDesk pronunciation dictionary object."""
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["Dictionary must be a JSON object"]
    if len(data) > 500:
        errors.append(f"Dictionary has {len(data)} entries (max 500)")
    for key, val in data.items():
        if not isinstance(key, str) or not _DICT_KEY_RE.match(key):
            errors.append(f"Invalid word key: {key!r}")
        if not isinstance(val, str) or not val.strip() or len(val) > 200:
            errors.append(f"Invalid pronunciation for {key!r}")
    return errors


def _validate_entry(entry: Any, label: str) -> list[str]:
    if not isinstance(entry, dict):
        return [f"{label} must be an object"]
    text = entry.get("text")
    index = entry.get("index")
    errors: list[str] = []
    if not isinstance(text, str):
        errors.append(f"{label}.text must be a string")
    if (
        not isinstance(index, int)
        or isinstance(index, bool)
        or index < 0
        or (isinstance(text, str) and index > len(text))
    ):
        errors.append(f"{label}.index must be an integer within text bounds")
    return errors


def validate_backup(data: Any) -> ValidationResult:
    """Validate a VoiceDesk v1 backup payload (both legacy and Studio schemas)."""
    errors: list[str] = []
    if not isinstance(data, dict):
        return ValidationResult(valid=False, errors=["Backup must be a JSON object"], summary={})
    if data.get("version") != 1:
        errors.append(f"Unsupported backup version: {data.get('version')!r}")
    if data.get("theme") not in VALID_THEMES:
        errors.append(f"Invalid theme: {data.get('theme')!r}")

    settings = data.get("settings")
    if not isinstance(settings, dict):
        errors.append("settings must be an object")
    else:
        for key, lo, hi in (("rate", 0.5, 2.0), ("pitch", 0.0, 2.0), ("volume", 0.0, 1.0), ("font", 16, 40), ("spacing", 1.3, 2.5)):
            if not _in_range(settings.get(key), lo, hi):
                errors.append(f"settings.{key} out of range [{lo}, {hi}]")
        for key in ("focus", "cleanup", "wake"):
            if not isinstance(settings.get(key), bool):
                errors.append(f"settings.{key} must be a boolean")
        if "engine" in settings and settings["engine"] not in VALID_ENGINES:
            errors.append(f"Invalid settings.engine: {settings['engine']!r}")
        if "kokoroVoice" in settings and settings["kokoroVoice"] not in KOKORO_VOICE_IDS:
            errors.append(f"Unknown settings.kokoroVoice: {settings['kokoroVoice']!r}")
        if "pacing" in settings and settings["pacing"] not in VALID_PACINGS:
            errors.append(f"Invalid settings.pacing: {settings['pacing']!r}")
        for opt_bool in ("smoothAudio", "warmth", "allowOnlineVoices"):
            if opt_bool in settings and not isinstance(settings[opt_bool], bool):
                errors.append(f"settings.{opt_bool} must be a boolean")
        rules = settings.get("rules")
        if not isinstance(rules, dict) or set(rules.keys()) != RULE_KEYS or not all(isinstance(v, bool) for v in rules.values()):
            errors.append("settings.rules must contain all 11 boolean rule flags")
        errors.extend(f"settings.dict: {e}" for e in validate_dictionary(settings.get("dict")))

    errors.extend(_validate_entry(data.get("draft"), "draft"))
    history = data.get("history")
    if not isinstance(history, list):
        errors.append("history must be an array")
    else:
        if len(history) > 20:
            errors.append(f"history has {len(history)} items (max 20)")
        for idx, item in enumerate(history):
            errors.extend(_validate_entry(item, f"history[{idx}]"))

    summary = {
        "version": data.get("version"),
        "theme": data.get("theme"),
        "engine": settings.get("engine", "device (legacy)") if isinstance(settings, dict) else None,
        "voice": settings.get("kokoroVoice") if isinstance(settings, dict) else None,
        "history_count": len(history) if isinstance(history, list) else 0,
        "dict_entries": len(settings.get("dict", {})) if isinstance(settings, dict) and isinstance(settings.get("dict"), dict) else 0,
    }
    return ValidationResult(valid=not errors, errors=errors, summary=summary)


def load_and_validate_backup(path: str | Path) -> ValidationResult:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return validate_backup(data)


def load_and_validate_dictionary(path: str | Path) -> ValidationResult:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    errors = validate_dictionary(data)
    count = len(data) if isinstance(data, dict) else 0
    return ValidationResult(valid=not errors, errors=errors, summary={"entries": count})
