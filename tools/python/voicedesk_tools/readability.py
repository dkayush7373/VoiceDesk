"""Readability scoring and speech-readiness linting for drafts."""

from __future__ import annotations

from dataclasses import dataclass
import re

from .text_tools import detect_script, split_sentences

_WORD_RE = re.compile(r"[A-Za-z0-9]+(?:'[A-Za-z]+)?")
_VOWEL_GROUP_RE = re.compile(r"[aeiouy]+", re.IGNORECASE)
_URL_RE = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
_REPEAT_WORD_RE = re.compile(r"\b([A-Za-z]{2,})\s+\1\b", re.IGNORECASE)


@dataclass(frozen=True)
class ReadabilityReport:
    script: str
    suggested_lang: str | None
    characters: int
    words: int
    unique_words: int
    lexical_diversity: float
    sentences: int
    paragraphs: int
    syllables: int
    avg_words_per_sentence: float
    flesch_reading_ease: float
    grade_level: float
    difficulty_label: str
    duration_minutes_by_speed: dict[str, float]
    estimated_wav_mb_at_1x: float
    warnings: list[str]


def count_syllables(word: str) -> int:
    """Estimate English syllable count with simple phonetic heuristics."""
    cleaned = re.sub(r"[^a-z]", "", word.lower())
    if not cleaned:
        return 0
    if len(cleaned) <= 3:
        return 1
    cleaned = re.sub(r"(?:[^laeiouy]es|ed|[^laeiouy]e)$", "", cleaned)
    cleaned = re.sub(r"^y", "", cleaned)
    groups = _VOWEL_GROUP_RE.findall(cleaned)
    return max(1, len(groups))


def _label_for_flesch(score: float) -> str:
    if score >= 80:
        return "Very easy (conversational)"
    if score >= 65:
        return "Plain & clear (ideal for TTS)"
    if score >= 50:
        return "Moderate (standard article)"
    if score >= 30:
        return "Dense (technical / academic)"
    return "Very dense (consider shorter sentences)"


def _lint_speech_risks(text: str, sentences: list[str], script: str) -> list[str]:
    warnings: list[str] = []
    if script not in ("Latin", "Unknown"):
        warnings.append(
            f"Detected {script} script: use Device / opt-in browser voices instead of English Studio AI."
        )
    long_sentences = [i + 1 for i, s in enumerate(sentences) if len(_WORD_RE.findall(s)) > 30]
    if long_sentences:
        preview = ", ".join(str(n) for n in long_sentences[:5])
        suffix = "…" if len(long_sentences) > 5 else ""
        warnings.append(
            f"{len(long_sentences)} sentence(s) exceed 30 words (#{preview}{suffix}) — split them for smoother breathing."
        )
    url_count = len(_URL_RE.findall(text))
    if url_count:
        warnings.append(f"Found {url_count} raw URL(s) — enable Smart cleanup so they read as 'link'.")
    repeats = _REPEAT_WORD_RE.findall(text)
    if repeats:
        unique_repeats = ", ".join(sorted({r.lower() for r in repeats})[:5])
        warnings.append(f"Repeated consecutive word(s) detected: {unique_repeats}.")
    if text.count('"') % 2 == 1:
        warnings.append("Odd number of straight double quotes — check for an unclosed quote.")
    if text.count("(") != text.count(")"):
        warnings.append("Unbalanced parentheses detected.")
    if re.search(r"[^\s]{120,}", text):
        warnings.append("Contains a token longer than 120 chars (long URL or hash) — shorten before WAV export.")
    return warnings


def analyze_readability(text: str) -> ReadabilityReport:
    """Compute Flesch readability, timing estimates, WAV size, and speech warnings."""
    detected = detect_script(text)
    paragraphs = [p for p in re.split(r"\n{2,}", text) if p.strip()]
    sentences = split_sentences(text)
    raw_words = text.split()
    english_words = _WORD_RE.findall(text)
    word_count = len(raw_words)
    unique_count = len({w.lower() for w in english_words}) if english_words else len({w.lower() for w in raw_words})
    syllables = sum(count_syllables(w) for w in english_words) if english_words else word_count
    sentence_count = max(1, len(sentences)) if word_count else 0

    if word_count and sentence_count:
        wps = word_count / sentence_count
        spw = syllables / max(1, len(english_words) or word_count)
        flesch = round(206.835 - (1.015 * wps) - (84.6 * spw), 1)
        grade = round(max(0.0, (0.39 * wps) + (11.8 * spw) - 15.59), 1)
    else:
        wps = 0.0
        flesch = 0.0
        grade = 0.0

    # 24 kHz * 2 bytes/sample = 48,000 bytes/sec ≈ 2.747 MiB/min.
    est_seconds_1x = (word_count / 155.0) * 60.0 if word_count else 0.0
    est_mb = round((est_seconds_1x * 48_000) / (1024 * 1024), 2)

    durations = {
        f"{spd}x": round(est_seconds_1x / (60.0 * spd), 2)
        for spd in (0.75, 1.0, 1.25, 1.5)
    }
    return ReadabilityReport(
        script=detected.script,
        suggested_lang=detected.suggested_lang,
        characters=len(text),
        words=word_count,
        unique_words=unique_count,
        lexical_diversity=round(unique_count / word_count, 3) if word_count else 0.0,
        sentences=len(sentences),
        paragraphs=len(paragraphs),
        syllables=syllables,
        avg_words_per_sentence=round(wps, 1),
        flesch_reading_ease=flesch,
        grade_level=grade,
        difficulty_label=_label_for_flesch(flesch) if word_count else "Empty",
        duration_minutes_by_speed=durations,
        estimated_wav_mb_at_1x=est_mb,
        warnings=_lint_speech_risks(text, sentences, detected.script),
    )


def format_readability_markdown(report: ReadabilityReport) -> str:
    """Format a readability report as concise Markdown."""
    lines = [
        "# VoiceDesk Readability & Speech Report",
        "",
        f"- **Script / language:** {report.script} (`{report.suggested_lang or 'unknown'}`)",
        f"- **Length:** {report.words} words · {report.sentences} sentences · {report.paragraphs} paragraphs · {report.characters} chars",
        f"- **Lexical diversity:** {report.lexical_diversity:.1%} ({report.unique_words} unique)",
        f"- **Flesch Reading Ease:** {report.flesch_reading_ease} — {report.difficulty_label}",
        f"- **Grade level:** {report.grade_level}",
        f"- **Est. listening time (1×):** {report.duration_minutes_by_speed['1.0x']} min (~{report.estimated_wav_mb_at_1x} MB WAV)",
        "",
        "## Speed Estimates",
        "",
        " | ".join(f"**{k}:** {v} min" for k, v in report.duration_minutes_by_speed.items()),
        "",
    ]
    if report.warnings:
        lines.extend(["## Speech Warnings", ""])
        for w in report.warnings:
            lines.append(f"- {w}")
    else:
        lines.append("No speech-readiness warnings found.")
    return "\n".join(lines) + "\n"
