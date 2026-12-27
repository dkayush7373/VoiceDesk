"""Pure-Python 16-bit mono PCM WAV inspection, mastering, and merging tools."""

from __future__ import annotations

from array import array
from dataclasses import dataclass
import math
from pathlib import Path
import sys
import wave


@dataclass(frozen=True)
class WavReport:
    path: str
    channels: int
    sample_width: int
    sample_rate: int
    frames: int
    duration_seconds: float
    size_bytes: int
    peak_sample: int
    peak_dbfs: float
    rms_dbfs: float
    clipped_samples: int
    leading_silence_ms: float
    trailing_silence_ms: float


def _to_dbfs(amplitude: float) -> float:
    if amplitude <= 0:
        return float("-inf")
    return round(20.0 * math.log10(amplitude / 32768.0), 2)


def read_mono_pcm16(path: str | Path) -> tuple[array, int]:
    """Read a signed 16-bit mono PCM WAV file into an array of int16 samples."""
    file_path = Path(path)
    with wave.open(str(file_path), "rb") as wav:
        channels = wav.getnchannels()
        width = wav.getsampwidth()
        rate = wav.getframerate()
        if channels != 1 or width != 2:
            raise ValueError(
                f"Expected 16-bit mono PCM WAV, got {channels}ch {width * 8}-bit"
            )
        raw = wav.readframes(wav.getnframes())
    samples = array("h")
    samples.frombytes(raw)
    if sys.byteorder != "little":
        samples.byteswap()
    return samples, rate


def write_mono_pcm16(path: str | Path, samples: array, sample_rate: int) -> None:
    """Write signed 16-bit mono PCM samples to a WAV file."""
    if sample_rate <= 0:
        raise ValueError("sample_rate must be positive")
    out = array("h", samples)
    if sys.byteorder != "little":
        out.byteswap()
    file_path = Path(path)
    file_path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(file_path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        wav.writeframes(out.tobytes())


def analyze_wav(path: str | Path, silence_threshold: int = 128) -> WavReport:
    """Inspect header details, loudness levels, clipping, and edge silence."""
    file_path = Path(path)
    samples, rate = read_mono_pcm16(file_path)
    frames = len(samples)
    peak = 0
    clipped = 0
    sum_sq = 0.0
    for s in samples:
        a = -s if s < 0 else s
        if a > peak:
            peak = a
        if a >= 32767:
            clipped += 1
        sum_sq += s * s
    rms = math.sqrt(sum_sq / frames) if frames else 0.0

    lead = 0
    while lead < frames and abs(samples[lead]) < silence_threshold:
        lead += 1
    trail = frames
    while trail > lead and abs(samples[trail - 1]) < silence_threshold:
        trail -= 1
    trailing_frames = frames - trail

    return WavReport(
        path=str(file_path),
        channels=1,
        sample_width=2,
        sample_rate=rate,
        frames=frames,
        duration_seconds=round(frames / rate, 3),
        size_bytes=file_path.stat().st_size,
        peak_sample=peak,
        peak_dbfs=_to_dbfs(peak),
        rms_dbfs=_to_dbfs(rms),
        clipped_samples=clipped,
        leading_silence_ms=round((lead / rate) * 1000.0, 1),
        trailing_silence_ms=round((trailing_frames / rate) * 1000.0, 1),
    )


def trim_silence(
    samples: array,
    sample_rate: int,
    *,
    threshold: int = 130,
    pad_ms: float = 25.0,
) -> array:
    """Trim excessive leading and trailing dead air while keeping a short pad."""
    n = len(samples)
    if n == 0:
        return array("h")
    pad = int((sample_rate * pad_ms) / 1000.0)
    start = 0
    while start < n and abs(samples[start]) < threshold:
        start += 1
    end = n
    while end > start and abs(samples[end - 1]) < threshold:
        end -= 1
    if start >= end:
        return array("h", samples)
    return array("h", samples[max(0, start - pad) : min(n, end + pad)])


def smooth_edges(
    samples: array,
    sample_rate: int,
    *,
    fade_in_ms: float = 12.0,
    fade_out_ms: float = 18.0,
) -> array:
    """Apply raised-cosine fade-in and fade-out ramps to prevent clicks."""
    out = array("h", samples)
    n = len(out)
    fade_in = min(int((sample_rate * fade_in_ms) / 1000.0), n // 4)
    fade_out = min(int((sample_rate * fade_out_ms) / 1000.0), n // 4)
    for i in range(fade_in):
        gain = 0.5 - 0.5 * math.cos(math.pi * i / fade_in)
        out[i] = int(round(out[i] * gain))
    for i in range(fade_out):
        gain = 0.5 - 0.5 * math.cos(math.pi * i / fade_out)
        out[n - 1 - i] = int(round(out[n - 1 - i] * gain))
    return out


def normalize_pcm16(
    samples: array,
    *,
    target_dbfs: float = -1.0,
    max_gain: float = 2.0,
) -> array:
    """Gently level loudness toward target_dbfs with soft saturation above 0.94 FS."""
    if not samples:
        return array("h")
    peak = max(abs(s) for s in samples)
    if peak < 328:
        return array("h", samples)
    target_amp = 32767.0 * (10.0 ** (target_dbfs / 20.0))
    gain = min(max_gain, target_amp / peak)
    out = array("h")
    for s in samples:
        scaled = (s / 32768.0) * gain
        if abs(scaled) > 0.94:
            scaled = math.tanh(scaled)
        clamped = max(-1.0, min(1.0, scaled))
        out.append(int(round(clamped * (32768.0 if clamped < 0 else 32767.0))))
    return out


def master_wav(
    input_path: str | Path,
    output_path: str | Path,
    *,
    target_dbfs: float = -1.0,
    fade_in_ms: float = 12.0,
    fade_out_ms: float = 18.0,
) -> WavReport:
    """Trim dead air, normalize loudness, and apply anti-click cosine fades."""
    samples, rate = read_mono_pcm16(input_path)
    processed = trim_silence(samples, rate)
    processed = normalize_pcm16(processed, target_dbfs=target_dbfs)
    processed = smooth_edges(processed, rate, fade_in_ms=fade_in_ms, fade_out_ms=fade_out_ms)
    write_mono_pcm16(output_path, processed, rate)
    return analyze_wav(output_path)


def merge_wavs(
    input_paths: list[str | Path],
    output_path: str | Path,
    *,
    pause_ms: float = 300.0,
    smooth: bool = True,
) -> WavReport:
    """Concatenate compatible 16-bit mono WAV files with smooth pause gaps."""
    if not input_paths:
        raise ValueError("Provide at least one input WAV file")
    combined = array("h")
    base_rate: int | None = None
    for idx, p in enumerate(input_paths):
        samples, rate = read_mono_pcm16(p)
        if base_rate is None:
            base_rate = rate
        elif rate != base_rate:
            raise ValueError(f"Sample rate mismatch in {p}: expected {base_rate} Hz, got {rate} Hz")
        if smooth:
            samples = smooth_edges(trim_silence(samples, rate), rate)
        combined.extend(samples)
        if idx < len(input_paths) - 1 and pause_ms > 0:
            gap_frames = int(round((base_rate * pause_ms) / 1000.0))
            combined.extend([0] * gap_frames)
    assert base_rate is not None
    write_mono_pcm16(output_path, combined, base_rate)
    return analyze_wav(output_path)
