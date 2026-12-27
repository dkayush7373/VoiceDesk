"""Text preparation utilities mirroring VoiceDesk's browser pipeline."""

from __future__ import annotations

from dataclasses import dataclass
import math
import re
from typing import Iterable

ABBREVIATIONS: dict[str, str] = {
    "Dr.": "Doctor",
    "Mr.": "Mister",
    "Mrs.": "Missus",
    "Ms.": "Miss",
    "Prof.": "Professor",
    "Sr.": "Senior",
    "Jr.": "Junior",
    "vs.": "versus",
    "e.g.": "for example",
    "i.e.": "that is",
    "etc.": "et cetera",
    "U.S.": "United States",
}

CURRENCIES: dict[str, str] = {
    "$": "dollar",
    "€": "euro",
    "£": "pound",
    "₹": "rupee",
}

SCRIPT_RANGES: tuple[tuple[str, str, int, int], ...] = (
    ("Latin", "en", 0x0041, 0x024F),
    ("Cyrillic", "ru", 0x0400, 0x04FF),
    ("Arabic", "ar", 0x0600, 0x06FF),
    ("Devanagari", "hi", 0x0900, 0x097F),
    ("Bengali", "bn", 0x0980, 0x09FF),
    ("Gurmukhi", "pa", 0x0A00, 0x0A7F),
    ("Gujarati", "gu", 0x0A80, 0x0AFF),
    ("Tamil", "ta", 0x0B80, 0x0BFF),
    ("Telugu", "te", 0x0C00, 0x0C7F),
    ("Kannada", "kn", 0x0C80, 0x0CFF),
    ("Malayalam", "ml", 0x0D00, 0x0D7F),
    ("Kana", "ja", 0x3040, 0x30FF),
    ("Han", "zh", 0x4E00, 0x9FFF),
    ("Hangul", "ko", 0xAC00, 0xD7AF),
)

_ABBR_SENTENCE_RE = re.compile(
    r"(?:^|\s)(?:dr|mr|mrs|ms|prof|sr|jr|st|vs|etc|[a-z]|(?:[a-z]\.)+[a-z])\.$",
    re.IGNORECASE,
)
_ABBR_EXPAND_RE = re.compile(r"\b(?:Dr|Mrs?|Ms|Prof|Sr|Jr|vs|e\.g|i\.e|etc|U\.S)\.")
_URL_RE = re.compile(r"\b(?:https?://|www\.)[^\s]+?(?=[.,!?;:]*?(?:\s|$))", re.IGNORECASE)
_CLAUSE_BREAK_RE = re.compile(r"[,;:—–]\s+")
_WORD_RE = re.compile(r"\S+")


@dataclass(frozen=True)
class ScriptResult:
    script: str
    suggested_lang: str | None


@dataclass(frozen=True)
class TextPrepReport:
    script: str
    suggested_lang: str | None
    characters: int
    words: int
    sentences: list[str]
    chunks: list[str]
    estimated_minutes: float


def detect_script(text: str) -> ScriptResult:
    """Detect the dominant writing script across Latin, Indic, CJK, Arabic, and Cyrillic."""
    counts: dict[str, int] = {}
    for ch in text:
        if not ch.isalpha():
            continue
        code = ord(ch)
        for name, _, low, high in SCRIPT_RANGES:
            if low <= code <= high:
                counts[name] = counts.get(name, 0) + 1
                break
    if not counts:
        return ScriptResult(script="Unknown", suggested_lang=None)
    best = max(SCRIPT_RANGES, key=lambda entry: counts.get(entry[0], 0))
    if best[0] == "Han" and counts.get("Kana", 0) > 0:
        return ScriptResult(script="Kana", suggested_lang="ja")
    return ScriptResult(script=best[0], suggested_lang=best[1])


def normalize_text(text: str) -> str:
    """Apply clean English-friendly normalization rules for speech synthesis."""
    result = re.sub(r"!?\[([^\]]+)\]\([^)]+\)", r"\1", text)
    result = re.sub(r"^\s*(?:#{1,6}|>|[-+*])\s+", "", result, flags=re.MULTILINE)
    result = re.sub(r"[*`~]", "", result)
    result = _URL_RE.sub("link", result)
    result = _ABBR_EXPAND_RE.sub(lambda m: ABBREVIATIONS[m.group(0)], result)
    result = re.sub(
        r"([$€£₹])\s?(\d+(?:,\d{3})*(?:\.\d+)?)",
        lambda m: f"{m.group(2)} {CURRENCIES[m.group(1)]}{'' if m.group(2) == '1' else 's'}",
        result,
    )
    result = re.sub(r"(\d+(?:\.\d+)?)%", r"\1 percent", result)
    result = re.sub(r"[^\S\n]+", " ", result)
    result = re.sub(r"\n{3,}", "\n\n", result)
    return result.strip()


def apply_dictionary(text: str, dictionary: dict[str, str]) -> str:
    """Replace exact whole-word matches using a pronunciation dictionary."""
    if not dictionary:
        return text
    return re.sub(r"[\w'-]+", lambda m: dictionary.get(m.group(0), m.group(0)), text)


def split_sentences(text: str) -> list[str]:
    """Split text into sentences across English, Indic danda, Arabic, and CJK scripts."""
    result: list[str] = []
    start = 0
    quote = ""
    length = len(text)

    def flush(end: int) -> None:
        nonlocal start
        sentence = text[start:end].strip()
        if sentence:
            result.append(sentence)
        start = end

    for i, ch in enumerate(text):
        if quote:
            if ch == "\n" and i + 1 < length and text[i + 1] == "\n":
                quote = ""
                flush(i)
                continue
            if ch != quote or (ch == "'" and i + 1 < length and text[i + 1].isalnum()):
                continue
            quote = ""
            if i > 0 and text[i - 1] in ".!?।":
                tail = text[i + 1 : i + 8]
                if not tail.strip() or re.match(r'\s+[A-Z“"]', tail):
                    flush(i + 1)
            continue

        if ch in "“‘\"" or (ch == "'" and (i == 0 or not text[i - 1].isalnum())):
            quote = "”" if ch == "“" else "’" if ch == "‘" else ch
            continue

        if ch == "\n" and i + 1 < length and text[i + 1] == "\n":
            flush(i)
            continue

        if ch not in ".!?।。！？؟":
            continue
        is_cjk_end = ch in "。！？"
        if not is_cjk_end and i + 1 < length and not text[i + 1].isspace():
            continue
        if ch == "." and _ABBR_SENTENCE_RE.search(text[max(0, i - 18) : i + 1]):
            continue
        flush(i + 1)

    flush(length)
    return result


def _find_break(rest: str, max_chars: int) -> int:
    min_clause = int(max_chars * 0.45)
    window = rest[: max_chars + 1]
    clause_end = -1
    for match in _CLAUSE_BREAK_RE.finditer(window):
        at = match.start() + len(match.group(0).rstrip())
        if min_clause <= at <= max_chars:
            clause_end = at
    if clause_end > 0:
        return clause_end
    space = rest.rfind(" ", 0, max_chars + 1)
    if space < 1:
        space = rest.find(" ", max_chars)
    return space


def chunk_sentences(sentences: Iterable[str], max_chars: int = 180) -> list[str]:
    """Break long sentences into speech-friendly chunks preferring clause punctuation."""
    if max_chars < 1:
        raise ValueError("max_chars must be positive")
    chunks: list[str] = []
    for sentence in sentences:
        rest = sentence.strip()
        while len(rest) > max_chars:
            end = _find_break(rest, max_chars)
            if end < 1:
                break
            chunks.append(rest[:end].rstrip())
            rest = rest[end:].lstrip()
        if rest:
            chunks.append(rest)
    return chunks


def prepare_text(
    text: str,
    *,
    max_chars: int = 180,
    rate: float = 1.0,
    dictionary: dict[str, str] | None = None,
) -> TextPrepReport:
    """Clean, detect script, split sentences, chunk text, and estimate duration."""
    if rate <= 0:
        raise ValueError("rate must be positive")
    detected = detect_script(text)
    cleaned = normalize_text(text) if detected.script == "Latin" else text.strip()
    if dictionary:
        cleaned = apply_dictionary(cleaned, dictionary)
    sentences = split_sentences(cleaned)
    chunks = chunk_sentences(sentences, max_chars=max_chars)
    words = len(_WORD_RE.findall(cleaned))
    minutes = round(math.ceil(words / 155 / rate), 2) if words else 0.0
    return TextPrepReport(
        script=detected.script,
        suggested_lang=detected.suggested_lang,
        characters=len(cleaned),
        words=words,
        sentences=sentences,
        chunks=chunks,
        estimated_minutes=minutes,
    )
