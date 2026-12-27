"""VoiceDesk offline Python companion toolkit (zero external dependencies)."""

from .backup_validator import validate_backup, validate_dictionary
from .text_tools import chunk_sentences, detect_script, normalize_text, prepare_text, split_sentences
from .wav_tools import analyze_wav, master_wav, merge_wavs, normalize_pcm16, smooth_edges

__all__ = [
    "analyze_wav",
    "chunk_sentences",
    "detect_script",
    "master_wav",
    "merge_wavs",
    "normalize_pcm16",
    "normalize_text",
    "prepare_text",
    "smooth_edges",
    "split_sentences",
    "validate_backup",
    "validate_dictionary",
]
