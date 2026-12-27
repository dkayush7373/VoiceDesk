"""Optional localhost-only FastAPI neural TTS + translation bridge powered by edge-tts.

Privacy & safety:
- Binds strictly to 127.0.0.1 (never exposed to the LAN/internet).
- Allows only fixed localhost origins and allowlisted neural voice IDs.
- Caps text length and never logs or persists user text.
- Gated behind explicit user actions inside the VoiceDesk UI.
"""

from __future__ import annotations

import asyncio
import io
import json
import re
from typing import Any
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

FALLBACK_VOICES: list[dict[str, str]] = [
    {"id": "en-US-AvaMultilingualNeural", "name": "Ava HD", "lang": "en", "locale": "en-US", "gender": "Female", "style": "Ultra-natural"},
    {"id": "en-US-AndrewMultilingualNeural", "name": "Andrew HD", "lang": "en", "locale": "en-US", "gender": "Male", "style": "Smooth narrator"},
    {"id": "en-IN-NeerjaExpressiveNeural", "name": "Neerja", "lang": "en", "locale": "en-IN", "gender": "Female", "style": "Expressive Indian"},
    {"id": "en-IN-PrabhatNeural", "name": "Prabhat", "lang": "en", "locale": "en-IN", "gender": "Male", "style": "Clear Indian"},
    {"id": "hi-IN-SwaraNeural", "name": "Swara", "lang": "hi", "locale": "hi-IN", "gender": "Female", "style": "Natural Hindi"},
    {"id": "hi-IN-MadhurNeural", "name": "Madhur", "lang": "hi", "locale": "hi-IN", "gender": "Male", "style": "Warm Hindi"},
    {"id": "mr-IN-AarohiNeural", "name": "Aarohi", "lang": "mr", "locale": "mr-IN", "gender": "Female", "style": "Marathi / Konkani"},
    {"id": "mr-IN-ManoharNeural", "name": "Manohar", "lang": "mr", "locale": "mr-IN", "gender": "Male", "style": "Marathi / Konkani"},
    {"id": "bn-IN-TanishaaNeural", "name": "Tanishaa", "lang": "bn", "locale": "bn-IN", "gender": "Female", "style": "Bengali (IN)"},
    {"id": "bn-IN-BashkarNeural", "name": "Bashkar", "lang": "bn", "locale": "bn-IN", "gender": "Male", "style": "Bengali (IN)"},
    {"id": "kn-IN-SapnaNeural", "name": "Sapna", "lang": "kn", "locale": "kn-IN", "gender": "Female", "style": "Natural Kannada"},
    {"id": "kn-IN-GaganNeural", "name": "Gagan", "lang": "kn", "locale": "kn-IN", "gender": "Male", "style": "Clear Kannada"},
    {"id": "ta-IN-PallaviNeural", "name": "Pallavi", "lang": "ta", "locale": "ta-IN", "gender": "Female", "style": "Natural Tamil"},
    {"id": "ta-IN-ValluvarNeural", "name": "Valluvar", "lang": "ta", "locale": "ta-IN", "gender": "Male", "style": "Clear Tamil"},
    {"id": "te-IN-ShrutiNeural", "name": "Shruti", "lang": "te", "locale": "te-IN", "gender": "Female", "style": "Natural Telugu"},
    {"id": "te-IN-MohanNeural", "name": "Mohan", "lang": "te", "locale": "te-IN", "gender": "Male", "style": "Clear Telugu"},
    {"id": "ml-IN-SobhanaNeural", "name": "Sobhana", "lang": "ml", "locale": "ml-IN", "gender": "Female", "style": "Natural Malayalam"},
    {"id": "ml-IN-MidhunNeural", "name": "Midhun", "lang": "ml", "locale": "ml-IN", "gender": "Male", "style": "Clear Malayalam"},
    {"id": "gu-IN-DhwaniNeural", "name": "Dhwani", "lang": "gu", "locale": "gu-IN", "gender": "Female", "style": "Natural Gujarati"},
    {"id": "gu-IN-NiranjanNeural", "name": "Niranjan", "lang": "gu", "locale": "gu-IN", "gender": "Male", "style": "Clear Gujarati"},
    {"id": "zh-CN-XiaoxiaoNeural", "name": "Xiaoxiao", "lang": "zh", "locale": "zh-CN", "gender": "Female", "style": "Warm Mandarin"},
    {"id": "zh-CN-YunxiNeural", "name": "Yunxi", "lang": "zh", "locale": "zh-CN", "gender": "Male", "style": "Engaging Mandarin"},
    {"id": "ja-JP-NanamiNeural", "name": "Nanami", "lang": "ja", "locale": "ja-JP", "gender": "Female", "style": "Natural Japanese"},
    {"id": "ja-JP-KeitaNeural", "name": "Keita", "lang": "ja", "locale": "ja-JP", "gender": "Male", "style": "Clear Japanese"},
    {"id": "ko-KR-SunHiNeural", "name": "SunHi", "lang": "ko", "locale": "ko-KR", "gender": "Female", "style": "Natural Korean"},
    {"id": "fr-FR-YvetteNeural", "name": "Yvette", "lang": "fr", "locale": "fr-FR", "gender": "Female", "style": "Natural French"},
    {"id": "es-ES-ElviraNeural", "name": "Elvira", "lang": "es", "locale": "es-ES", "gender": "Female", "style": "Natural Spanish"},
    {"id": "de-DE-TanjaNeural", "name": "Tanja", "lang": "de", "locale": "de-DE", "gender": "Female", "style": "Natural German"},
    {"id": "it-IT-IsabellaNeural", "name": "Isabella", "lang": "it", "locale": "it-IT", "gender": "Female", "style": "Natural Italian"},
    {"id": "pt-BR-FranciscaNeural", "name": "Francisca", "lang": "pt", "locale": "pt-BR", "gender": "Female", "style": "Natural Portuguese"},
    {"id": "ar-SA-ZariyahNeural", "name": "Zariyah", "lang": "ar", "locale": "ar-SA", "gender": "Female", "style": "Natural Arabic"},
    {"id": "ru-RU-SvetlanaNeural", "name": "Svetlana", "lang": "ru", "locale": "ru-RU", "gender": "Female", "style": "Natural Russian"},
]

# Backward-compatible export for tests.
VOICE_CATALOG = FALLBACK_VOICES
ALLOWED_VOICES = {v["id"] for v in FALLBACK_VOICES}

LOCAL_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3300",
    "http://127.0.0.1:3300",
]
_VOICE_PATTERN = re.compile(
    r"^[a-z]{2,3}(?:-[A-Z][a-z]{3})?-[A-Z]{2}(?:-[A-Za-z0-9]+)?-[A-Za-z0-9]+Neural$"
)
_LANG_CODE_PATTERN = re.compile(r"^(?:auto|[a-z]{2,3}(?:-[A-Za-z]{2,4})?)$")

# Map app language codes to translator target codes.
TRANSLATE_TARGET_MAP: dict[str, str] = {
    "kok": "gom",  # Goan Konkani in Google Translate
    "zh": "zh-CN",
    "nb": "no",
    "he": "iw",
}


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    voice: str = Field(default="en-US-AvaMultilingualNeural", max_length=80)
    rate: float = Field(default=1.0, ge=0.5, le=2.0)
    pitch: float = Field(default=1.0, ge=0.5, le=1.5)


class TranslateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    target: str = Field(min_length=2, max_length=12)
    source: str = Field(default="auto", max_length=12)


def format_rate(rate: float) -> str:
    pct = int(round((rate - 1.0) * 100.0))
    pct = max(-50, min(100, pct))
    return f"{pct:+d}%"


def format_pitch(pitch: float) -> str:
    hz = int(round((pitch - 1.0) * 50.0))
    hz = max(-25, min(25, hz))
    return f"{hz:+d}Hz"


def map_translate_code(code: str) -> str:
    return TRANSLATE_TARGET_MAP.get(code.lower(), code)


def _friendly_voice_name(short_name: str) -> str:
    tail = short_name.split("-")[-1]
    name = re.sub(r"Neural$", "", tail)
    name = re.sub(r"Expressive$", " Expressive", name)
    name = re.sub(r"Multilingual$", " Multilingual", name)
    return name.strip() or short_name


def _voice_style(raw: dict[str, Any]) -> str:
    tag = raw.get("VoiceTag") or {}
    personalities = tag.get("VoicePersonalities") or []
    if personalities:
        return ", ".join(str(p) for p in personalities[:2])
    categories = tag.get("ContentCategories") or []
    if categories:
        return str(categories[0])
    return str(raw.get("Locale", "Neural"))


def _split_for_translate(text: str, max_chars: int = 1400) -> list[str]:
    """Split text cleanly along paragraph or sentence bounds for translation."""
    paragraphs = text.split("\n\n")
    chunks: list[str] = []
    current = ""
    for p in paragraphs:
        part = p.strip()
        if not part:
            continue
        if len(part) > max_chars:
            if current:
                chunks.append(current)
                current = ""
            start = 0
            while start < len(part):
                end = min(len(part), start + max_chars)
                if end < len(part):
                    cut = max(part.rfind(". ", start, end), part.rfind(" ", start, end))
                    if cut > start:
                        end = cut + 1
                chunks.append(part[start:end].strip())
                start = end
        elif not current:
            current = part
        elif len(current) + 2 + len(part) <= max_chars:
            current = f"{current}\n\n{part}"
        else:
            chunks.append(current)
            current = part
    if current:
        chunks.append(current)
    return chunks


def _translate_chunk_sync(text: str, source: str, target: str) -> tuple[str, str]:
    url = "https://translate.googleapis.com/translate_a/single?" + urlencode(
        {"client": "gtx", "sl": source, "tl": target, "dt": "t", "q": text}
    )
    req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    translated = "".join(seg[0] for seg in data[0] if seg and seg[0])
    detected = data[2] if len(data) > 2 and isinstance(data[2], str) else source
    return translated, detected


def create_app() -> FastAPI:
    app = FastAPI(title="VoiceDesk Python Neural TTS & Translate Bridge", version="2.0.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=LOCAL_ORIGINS,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    state: dict[str, Any] = {
        "voices": list(FALLBACK_VOICES),
        "allowed": set(ALLOWED_VOICES),
        "loaded_live": False,
    }
    lock = asyncio.Lock()

    async def load_live_voices() -> list[dict[str, str]]:
        if state["loaded_live"]:
            return state["voices"]
        async with lock:
            if state["loaded_live"]:
                return state["voices"]
            try:
                import edge_tts

                raw_list = await edge_tts.list_voices()
                catalog: list[dict[str, str]] = []
                for v in sorted(raw_list, key=lambda x: x.get("ShortName", "")):
                    short = v.get("ShortName", "")
                    locale = v.get("Locale", "")
                    if not short or not locale or not _VOICE_PATTERN.match(short):
                        continue
                    catalog.append(
                        {
                            "id": short,
                            "name": _friendly_voice_name(short),
                            "lang": locale.split("-")[0].lower(),
                            "locale": locale,
                            "gender": v.get("Gender", "Female"),
                            "style": _voice_style(v),
                        }
                    )
                if catalog:
                    state["voices"] = catalog
                    state["allowed"] = {v["id"] for v in catalog}
                    state["loaded_live"] = True
            except Exception:
                # Fall back gracefully to curated offline list.
                pass
            return state["voices"]

    @app.get("/health")
    async def health() -> dict[str, Any]:
        catalog = await load_live_voices()
        langs = sorted({v["lang"] for v in catalog})
        return {
            "ok": True,
            "engine": "edge-tts",
            "voice_count": len(catalog),
            "language_count": len(langs),
            "translate": True,
        }

    @app.get("/voices")
    async def voices(lang: str | None = None) -> dict[str, Any]:
        catalog = await load_live_voices()
        if lang:
            code = lang.lower()
            filtered = [v for v in catalog if v["lang"] == code]
            return {"voices": filtered}
        return {"voices": catalog}

    @app.post("/speak")
    async def speak(req: SpeakRequest) -> Response:
        text = req.text.strip()
        if not text:
            raise HTTPException(status_code=400, detail="Text must not be empty.")
        await load_live_voices()
        if req.voice not in state["allowed"] or not _VOICE_PATTERN.match(req.voice):
            raise HTTPException(status_code=400, detail="Unsupported neural voice.")
        try:
            import edge_tts
        except ImportError as exc:
            raise HTTPException(
                status_code=503,
                detail="edge-tts is not installed. Run: pip install edge-tts fastapi uvicorn",
            ) from exc

        try:
            communicator = edge_tts.Communicate(
                text=text,
                voice=req.voice,
                rate=format_rate(req.rate),
                pitch=format_pitch(req.pitch),
            )
            buf = io.BytesIO()
            async for chunk in communicator.stream():
                if chunk.get("type") == "audio" and chunk.get("data"):
                    buf.write(chunk["data"])
            audio = buf.getvalue()
            if not audio:
                raise HTTPException(status_code=502, detail="Speech service returned empty audio.")
            return Response(
                content=audio,
                media_type="audio/mpeg",
                headers={
                    "Cache-Control": "no-store",
                    "Cross-Origin-Resource-Policy": "same-origin",
                },
            )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Neural speech synthesis failed ({type(exc).__name__}).",
            ) from exc

    @app.post("/translate")
    async def translate(req: TranslateRequest) -> dict[str, Any]:
        text = req.text.strip()
        if not text:
            raise HTTPException(status_code=400, detail="Text must not be empty.")
        if not _LANG_CODE_PATTERN.match(req.target) or not _LANG_CODE_PATTERN.match(req.source):
            raise HTTPException(status_code=400, detail="Invalid language code.")
        mapped_target = map_translate_code(req.target)
        mapped_source = map_translate_code(req.source) if req.source != "auto" else "auto"
        try:
            parts = _split_for_translate(text)
            translated_parts: list[str] = []
            detected_lang = mapped_source
            for part in parts:
                out, det = await asyncio.to_thread(
                    _translate_chunk_sync, part, mapped_source, mapped_target
                )
                translated_parts.append(out)
                if detected_lang == "auto" and det:
                    detected_lang = det
            return {
                "translated": "\n\n".join(translated_parts),
                "source_lang": detected_lang,
                "target_lang": req.target,
            }
        except Exception as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Translation failed ({type(exc).__name__}). Check your internet connection.",
            ) from exc

    return app


def run_server(host: str = "127.0.0.1", port: int = 8765) -> None:
    if host not in ("127.0.0.1", "localhost"):
        raise ValueError("Refusing to bind outside localhost for privacy.")
    import uvicorn

    uvicorn.run(create_app(), host=host, port=port, log_level="warning")
