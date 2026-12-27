"""VoiceDesk offline Python companion toolkit (zero external dependencies)."""

from .audiobook import build_audiobook, export_chapter_bundle, split_chapters
from .backup_validator import validate_backup, validate_dictionary
from .dsp_effects import apply_soft_noise_gate, apply_warmth_eq, ascii_waveform, enhance_wav, generate_test_tone, remove_dc_offset
from .readability import analyze_readability, count_syllables, format_readability_markdown
from .srt_tools import build_cues, to_lrc, to_srt, to_transcript_md, to_vtt, write_subtitles
from .text_tools import chunk_sentences, detect_script, normalize_text, prepare_text, split_sentences
from .wav_tools import analyze_wav, master_wav, merge_wavs, normalize_pcm16, smooth_edges

__all__ = [
    "analyze_readability",
    "analyze_wav",
    "apply_soft_noise_gate",
    "apply_warmth_eq",
    "ascii_waveform",
    "build_audiobook",
    "build_cues",
    "chunk_sentences",
    "count_syllables",
    "detect_script",
    "enhance_wav",
    "export_chapter_bundle",
    "format_readability_markdown",
    "generate_test_tone",
    "master_wav",
    "merge_wavs",
    "normalize_pcm16",
    "normalize_text",
    "prepare_text",
    "remove_dc_offset",
    "smooth_edges",
    "split_chapters",
    "split_sentences",
    "to_lrc",
    "to_srt",
    "to_transcript_md",
    "to_vtt",
    "validate_backup",
    "validate_dictionary",
    "write_subtitles",
]
