"""Generate SRT, WebVTT, LRC, and timestamped Markdown transcripts from text."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re

from .text_tools import chunk_sentences, split_sentences

PACING_PAUSES_MS: dict[str, dict[str, int]] = {
    "tight": {"clause": 70, "sentence": 160, "question": 220, "paragraph": 320},
    "natural": {"clause": 120, "sentence": 280, "question": 350, "paragraph": 540},
    "relaxed": {"clause": 170, "sentence": 380, "question": 460, "paragraph": 720},
    "audiobook": {"clause": 220, "sentence": 480, "question": 580, "paragraph": 920},
}

_WORD_RE = re.compile(r"\S+")


@dataclass(frozen=True)
class Cue:
    index: int
    start_ms: int
    end_ms: int
    text: str


def _weight_ms(text: str, rate: float, pacing: str, is_paragraph_end: bool) -> tuple[int, int]:
    """Estimate speech duration and trailing pause for one caption cue."""
    words = max(1, len(_WORD_RE.findall(text)))
    # Base rate ~155 WPM (~387 ms/word), slightly scaled by character density.
    base_word_ms = 60_000.0 / (155.0 * rate)
    char_factor = min(1.35, max(0.85, (len(text) / words) / 5.2))
    speak_ms = max(450, int(round(words * base_word_ms * char_factor)))

    pauses = PACING_PAUSES_MS.get(pacing, PACING_PAUSES_MS["natural"])
    if is_paragraph_end:
        pause_ms = pauses["paragraph"]
    elif re.search(r'[?!]["”’)]*$', text):
        pause_ms = pauses["question"]
    elif re.search(r'[.…।。！？]["”’)]*$', text):
        pause_ms = pauses["sentence"]
    else:
        pause_ms = pauses["clause"]
    return speak_ms, pause_ms


def build_cues(
    text: str,
    *,
    max_chars: int = 84,
    rate: float = 1.0,
    pacing: str = "natural",
    total_duration_ms: int | None = None,
) -> list[Cue]:
    """Create non-overlapping caption cues, optionally scaled to an exact WAV length."""
    if rate <= 0:
        raise ValueError("rate must be positive")
    if max_chars < 10:
        raise ValueError("max_chars must be at least 10")
    if pacing not in PACING_PAUSES_MS:
        raise ValueError(f"Unknown pacing profile: {pacing!r}")
    if total_duration_ms is not None and total_duration_ms <= 0:
        raise ValueError("total_duration_ms must be positive")

    paragraphs = [p.strip() for p in re.split(r"\n{2,}", text) if p.strip()]
    raw_items: list[tuple[str, int, int]] = []
    for p_idx, paragraph in enumerate(paragraphs):
        sentences = split_sentences(paragraph)
        for s_idx, sentence in enumerate(sentences):
            chunks = chunk_sentences([sentence], max_chars=max_chars)
            for c_idx, chunk in enumerate(chunks):
                is_para_end = (
                    s_idx == len(sentences) - 1
                    and c_idx == len(chunks) - 1
                    and p_idx < len(paragraphs) - 1
                )
                speak_ms, pause_ms = _weight_ms(chunk, rate, pacing, is_para_end)
                raw_items.append((chunk, speak_ms, pause_ms))

    if not raw_items:
        return []

    estimated_total = sum(s + p for _, s, p in raw_items[:-1]) + raw_items[-1][1]
    scale = (total_duration_ms / estimated_total) if (total_duration_ms and estimated_total > 0) else 1.0

    cues: list[Cue] = []
    cursor = 0.0
    for idx, (caption, speak_ms, pause_ms) in enumerate(raw_items, start=1):
        start_ms = int(round(cursor))
        dur_ms = max(200, int(round(speak_ms * scale)))
        end_ms = start_ms + dur_ms
        if total_duration_ms is not None and idx == len(raw_items):
            end_ms = max(start_ms + 100, total_duration_ms)
        cues.append(Cue(index=idx, start_ms=start_ms, end_ms=end_ms, text=caption))
        cursor += (speak_ms + pause_ms) * scale
    return cues


def format_srt_time(ms: int) -> str:
    hrs, rem = divmod(max(0, ms), 3_600_000)
    mins, rem = divmod(rem, 60_000)
    secs, millis = divmod(rem, 1_000)
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{millis:03d}"


def format_vtt_time(ms: int) -> str:
    return format_srt_time(ms).replace(",", ".")


def format_lrc_time(ms: int) -> str:
    mins, rem = divmod(max(0, ms), 60_000)
    secs, rem = divmod(rem, 1_000)
    centis = rem // 10
    return f"{mins:02d}:{secs:02d}.{centis:02d}"


def format_clock(ms: int) -> str:
    total_sec = max(0, ms) // 1000
    hrs, rem = divmod(total_sec, 3600)
    mins, secs = divmod(rem, 60)
    return f"{hrs:02d}:{mins:02d}:{secs:02d}" if hrs else f"{mins:02d}:{secs:02d}"


def to_srt(cues: list[Cue]) -> str:
    blocks = [
        f"{cue.index}\n{format_srt_time(cue.start_ms)} --> {format_srt_time(cue.end_ms)}\n{cue.text}"
        for cue in cues
    ]
    return "\n\n".join(blocks) + ("\n" if blocks else "")


def to_vtt(cues: list[Cue]) -> str:
    blocks = [
        f"{format_vtt_time(cue.start_ms)} --> {format_vtt_time(cue.end_ms)}\n{cue.text}"
        for cue in cues
    ]
    return "WEBVTT\n\n" + "\n\n".join(blocks) + ("\n" if blocks else "")


def to_lrc(cues: list[Cue], title: str = "VoiceDesk") -> str:
    lines = [f"[ti:{title}]", "[by:VoiceDesk Python Tools]"]
    for cue in cues:
        lines.append(f"[{format_lrc_time(cue.start_ms)}]{cue.text}")
    return "\n".join(lines) + "\n"


def to_transcript_md(cues: list[Cue], title: str = "VoiceDesk Transcript") -> str:
    lines = [f"# {title}", ""]
    for cue in cues:
        lines.append(f"- **`{format_clock(cue.start_ms)}`** {cue.text}")
    return "\n".join(lines) + "\n"


def write_subtitles(
    text: str,
    output_path: str | Path,
    *,
    fmt: str = "srt",
    max_chars: int = 84,
    rate: float = 1.0,
    pacing: str = "natural",
    total_duration_ms: int | None = None,
    title: str = "VoiceDesk",
) -> int:
    """Build and write subtitles/transcripts in srt, vtt, lrc, or md format."""
    cues = build_cues(
        text,
        max_chars=max_chars,
        rate=rate,
        pacing=pacing,
        total_duration_ms=total_duration_ms,
    )
    formatters = {
        "srt": lambda: to_srt(cues),
        "vtt": lambda: to_vtt(cues),
        "lrc": lambda: to_lrc(cues, title=title),
        "md": lambda: to_transcript_md(cues, title=title),
    }
    if fmt not in formatters:
        raise ValueError(f"Unsupported subtitle format: {fmt!r}")
    dest = Path(output_path)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(formatters[fmt](), encoding="utf-8")
    return len(cues)
