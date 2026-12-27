"""Split books into chapter drafts and assemble mastered chapter WAV audiobooks."""

from __future__ import annotations

from array import array
from dataclasses import asdict, dataclass
import json
from pathlib import Path
import re

from .srt_tools import format_clock
from .text_tools import prepare_text
from .wav_tools import analyze_wav, normalize_pcm16, read_mono_pcm16, smooth_edges, trim_silence, write_mono_pcm16

_CHAPTER_HEADING_RE = re.compile(
    r"^(?:#{1,3}\s+(.+)|(chapter\s+(?:\d+|[ivxlcdm]+)\b.*))$",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class ChapterMeta:
    number: int
    title: str
    filename: str
    script: str
    suggested_lang: str | None
    words: int
    chunks: int
    estimated_minutes: float


@dataclass(frozen=True)
class ChapterTimestamp:
    number: int
    title: str
    start_ms: int
    end_ms: int
    timestamp: str
    source_file: str


def _slugify(title: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    return slug[:48] or "chapter"


def split_chapters(
    text: str,
    *,
    max_chars: int = 180,
    rate: float = 1.0,
) -> list[tuple[ChapterMeta, str]]:
    """Split a Markdown or plain-text book into clean numbered chapters."""
    chapters: list[tuple[str, list[str]]] = []
    current_title = "Introduction"
    buffer: list[str] = []

    for line in text.splitlines():
        match = _CHAPTER_HEADING_RE.match(line.strip())
        if match:
            if any(item.strip() for item in buffer):
                chapters.append((current_title, buffer))
            current_title = (match.group(1) or match.group(2) or "Chapter").strip()
            buffer = []
        else:
            buffer.append(line)

    if any(item.strip() for item in buffer):
        chapters.append((current_title, buffer))

    results: list[tuple[ChapterMeta, str]] = []
    for idx, (title, body_lines) in enumerate(chapters, start=1):
        body = "\n".join(body_lines).strip()
        prep = prepare_text(body, max_chars=max_chars, rate=rate)
        filename = f"{idx:02d}-{_slugify(title)}.txt"
        meta = ChapterMeta(
            number=idx,
            title=title,
            filename=filename,
            script=prep.script,
            suggested_lang=prep.suggested_lang,
            words=prep.words,
            chunks=len(prep.chunks),
            estimated_minutes=prep.estimated_minutes,
        )
        results.append((meta, body))
    return results


def export_chapter_bundle(
    text: str,
    output_dir: str | Path,
    *,
    max_chars: int = 180,
    rate: float = 1.0,
) -> dict[str, object]:
    """Write individual chapter TXT files and a manifest.json ready for VoiceDesk."""
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)
    items = split_chapters(text, max_chars=max_chars, rate=rate)
    manifest_chapters: list[dict[str, object]] = []
    for meta, body in items:
        (out / meta.filename).write_text(body + "\n", encoding="utf-8")
        manifest_chapters.append(asdict(meta))
    manifest: dict[str, object] = {
        "total_chapters": len(manifest_chapters),
        "total_words": sum(m.words for m, _ in items),
        "total_estimated_minutes": round(sum(m.estimated_minutes for m, _ in items), 2),
        "chapters": manifest_chapters,
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


def _title_from_wav(path: Path) -> str:
    stem = re.sub(r"^\d+[-_.\s]*", "", path.stem)
    cleaned = stem.replace("-", " ").replace("_", " ").strip()
    return cleaned.title() if cleaned else path.stem


def build_audiobook(
    chapter_wavs: list[str | Path],
    output_wav: str | Path,
    *,
    chapter_pause_ms: float = 1200.0,
    target_dbfs: float = -1.0,
    write_index: bool = True,
) -> dict[str, object]:
    """Combine chapter WAVs into one mastered audiobook with a chapter timestamp index."""
    if not chapter_wavs:
        raise ValueError("Provide at least one chapter WAV file")

    combined = array("h")
    base_rate: int | None = None
    timestamps: list[ChapterTimestamp] = []
    cursor_frames = 0

    for idx, raw_path in enumerate(chapter_wavs, start=1):
        path = Path(raw_path)
        samples, rate = read_mono_pcm16(path)
        if base_rate is None:
            base_rate = rate
        elif rate != base_rate:
            raise ValueError(f"Sample rate mismatch in {path}: expected {base_rate} Hz, got {rate} Hz")

        processed = smooth_edges(normalize_pcm16(trim_silence(samples, rate), target_dbfs=target_dbfs), rate)
        start_ms = int(round((cursor_frames / base_rate) * 1000.0))
        combined.extend(processed)
        cursor_frames += len(processed)
        end_ms = int(round((cursor_frames / base_rate) * 1000.0))

        timestamps.append(
            ChapterTimestamp(
                number=idx,
                title=_title_from_wav(path),
                start_ms=start_ms,
                end_ms=end_ms,
                timestamp=format_clock(start_ms),
                source_file=path.name,
            )
        )
        if idx < len(chapter_wavs) and chapter_pause_ms > 0:
            gap_frames = int(round((base_rate * chapter_pause_ms) / 1000.0))
            combined.extend([0] * gap_frames)
            cursor_frames += gap_frames

    assert base_rate is not None
    dest = Path(output_wav)
    write_mono_pcm16(dest, combined, base_rate)
    wav_info = analyze_wav(dest)

    result: dict[str, object] = {
        "output_wav": str(dest),
        "duration_seconds": wav_info.duration_seconds,
        "size_bytes": wav_info.size_bytes,
        "sample_rate": wav_info.sample_rate,
        "chapters": [asdict(t) for t in timestamps],
    }
    if write_index:
        txt_path = dest.with_suffix(".chapters.txt")
        json_path = dest.with_suffix(".chapters.json")
        txt_lines = [f"{t.timestamp} {t.title}" for t in timestamps]
        txt_path.write_text("\n".join(txt_lines) + "\n", encoding="utf-8")
        json_path.write_text(json.dumps(result, indent=2), encoding="utf-8")
        result["chapters_txt"] = str(txt_path)
        result["chapters_json"] = str(json_path)
    return result
