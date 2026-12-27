"""Pure-Python DSP post-processing and ASCII waveform diagnostics for speech WAVs."""

from __future__ import annotations

from array import array
import math
from pathlib import Path

from .wav_tools import (
    WavReport,
    analyze_wav,
    normalize_pcm16,
    read_mono_pcm16,
    smooth_edges,
    trim_silence,
    write_mono_pcm16,
)

_SPARK_CHARS = "▁▂▃▄▅▆▇█"


def remove_dc_offset(samples: array) -> array:
    """Subtract mean sample value to eliminate DC bias and subsonic thumps."""
    if not samples:
        return array("h")
    mean = sum(samples) / len(samples)
    out = array("h")
    for s in samples:
        v = int(round(s - mean))
        out.append(max(-32768, min(32767, v)))
    return out


def apply_warmth_eq(
    samples: array,
    sample_rate: int,
    *,
    low_boost: float = 0.22,
    high_smooth: float = 0.16,
) -> array:
    """Apply subtle vocal warmth (one-pole low boost + gentle high softening)."""
    if not samples or sample_rate <= 0:
        return array("h", samples)
    low_alpha = math.exp(-2.0 * math.pi * 220.0 / sample_rate)
    lp_state = 0.0
    prev_out = 0.0
    out = array("h")

    for s in samples:
        x = s / 32768.0
        lp_state = (1.0 - low_alpha) * x + low_alpha * lp_state
        warmed = x + (low_boost * lp_state)
        smoothed = (1.0 - high_smooth) * warmed + high_smooth * prev_out
        prev_out = smoothed
        clamped = max(-1.0, min(1.0, smoothed))
        out.append(int(round(clamped * (32768.0 if clamped < 0 else 32767.0))))
    return out


def apply_soft_noise_gate(
    samples: array,
    sample_rate: int,
    *,
    threshold: int = 160,
    attenuation: float = 0.2,
    release_ms: float = 40.0,
) -> array:
    """Gently duck faint hiss during silent pauses without chopping word tails."""
    if not samples:
        return array("h")
    release_coeff = math.exp(-1000.0 / (max(1.0, release_ms) * sample_rate))
    envelope = 0.0
    out = array("h")
    for s in samples:
        level = abs(s)
        if level >= threshold:
            envelope = 1.0
        else:
            envelope = max(attenuation, envelope * release_coeff)
        out.append(int(round(s * envelope)))
    return out


def enhance_wav(
    input_path: str | Path,
    output_path: str | Path,
    *,
    dc_remove: bool = True,
    warmth: bool = True,
    gate: bool = False,
    target_dbfs: float = -1.0,
    fade_in_ms: float = 12.0,
    fade_out_ms: float = 18.0,
) -> WavReport:
    """Run the full studio enhancement chain on a 16-bit mono PCM WAV file."""
    samples, rate = read_mono_pcm16(input_path)
    processed = trim_silence(samples, rate)
    if dc_remove:
        processed = remove_dc_offset(processed)
    if gate:
        processed = apply_soft_noise_gate(processed, rate)
    if warmth:
        processed = apply_warmth_eq(processed, rate)
    processed = normalize_pcm16(processed, target_dbfs=target_dbfs)
    processed = smooth_edges(processed, rate, fade_in_ms=fade_in_ms, fade_out_ms=fade_out_ms)
    write_mono_pcm16(output_path, processed, rate)
    return analyze_wav(output_path)


def ascii_waveform(path: str | Path, width: int = 64) -> str:
    """Render a compact Unicode sparkline representing peak amplitude across a WAV."""
    if width < 4:
        raise ValueError("width must be at least 4")
    samples, _ = read_mono_pcm16(path)
    if not samples:
        return ""
    total = len(samples)
    step = max(1, total // width)
    peaks: list[int] = []
    for i in range(0, total, step):
        bucket = samples[i : i + step]
        peaks.append(max(abs(s) for s in bucket))
        if len(peaks) >= width:
            break
    max_peak = max(peaks) or 1
    chars = []
    for peak in peaks:
        ratio = min(1.0, peak / max_peak)
        idx = int(round(ratio * (len(_SPARK_CHARS) - 1)))
        chars.append(_SPARK_CHARS[idx])
    return "".join(chars)


def generate_test_tone(
    output_path: str | Path,
    *,
    frequency_hz: float = 440.0,
    duration_seconds: float = 1.0,
    sample_rate: int = 24000,
    amplitude: float = 0.5,
) -> WavReport:
    """Generate a smooth cosine-faded sine wave WAV for audio pipeline checks."""
    if frequency_hz <= 0 or duration_seconds <= 0 or sample_rate <= 0:
        raise ValueError("frequency, duration, and sample_rate must be positive")
    clamped_amp = max(0.01, min(0.95, amplitude))
    frames = int(round(sample_rate * duration_seconds))
    samples = array(
        "h",
        (
            int(round(32767.0 * clamped_amp * math.sin(2.0 * math.pi * frequency_hz * i / sample_rate)))
            for i in range(frames)
        ),
    )
    samples = smooth_edges(samples, sample_rate, fade_in_ms=20.0, fade_out_ms=20.0)
    write_mono_pcm16(output_path, samples, sample_rate)
    return analyze_wav(output_path)
