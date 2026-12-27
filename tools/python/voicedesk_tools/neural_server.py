"""Optional localhost-only FastAPI neural TTS bridge powered by edge-tts.

Privacy & safety:
- Binds strictly to 127.0.0.1 (never exposed to the LAN/internet).
- Allows only fixed localhost origins and allowlisted neural voice IDs.
- Caps text length and never logs or persists user text.
- Gated behind explicit user opt-in inside the VoiceDesk UI.
"""

from __future__ import annotations

import io
import re
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

VOICE_CATALOG: list[dict[str, str]] = [
    # English (US / UK / India)
    {"id": "en-US-AriaNeural", "name": "Aria", "lang": "en", "locale": "en-US", "gender": "Female", "style": "Clear & warm"},
    {"id": "en-US-AvaMultilingualNeural", "name": "Ava HD", "lang": "en", "locale": "en-US", "gender": "Female", "style": "Ultra-natural"},
    {"id": "en-US-AndrewMultilingualNeural", "name": "Andrew HD", "lang": "en", "locale": "en-US", "gender": "Male", "style": "Smooth narrator"},
    {"id": "en-US-GuyNeural", "name": "Guy", "lang": "en", "locale": "en-US", "gender": "Male", "style": "Balanced"},
    {"id": "en-IN-NeerjaExpressiveNeural", "name": "Neerja", "lang": "en", "locale": "en-IN", "gender": "Female", "style": "Expressive Indian"},
    {"id": "en-IN-PrabhatNeural", "name": "Prabhat", "lang": "en", "locale": "en-IN", "gender": "Male", "style": "Clear Indian"},
    {"id": "en-GB-HollieNeural", "name": "Hollie", "lang": "en", "locale": "en-GB", "gender": "Female", "style": "Crisp British"},
    {"id": "en-GB-OliverNeural", "name": "Oliver", "lang": "en", "locale": "en-GB", "gender": "Male", "style": "Classic British"},
    # Hindi & Konkani (Konkani uses closest Devanagari neural voice)
    {"id": "hi-IN-SwaraNeural", "name": "Swara", "lang": "hi", "locale": "hi-IN", "gender": "Female", "style": "Natural Hindi"},
    {"id": "hi-IN-MadhurNeural", "name": "Madhur", "lang": "hi", "locale": "hi-IN", "gender": "Male", "style": "Warm Hindi"},
    # Marathi (also ideal Devanagari voice for Konkani)
    {"id": "mr-IN-AarohiNeural", "name": "Aarohi", "lang": "mr", "locale": "mr-IN", "gender": "Female", "style": "Natural Marathi / Konkani"},
    {"id": "mr-IN-ManoharNeural", "name": "Manohar", "lang": "mr", "locale": "mr-IN", "gender": "Male", "style": "Clear Marathi / Konkani"},
    # Bengali
    {"id": "bn-IN-TanishaaNeural", "name": "Tanishaa", "lang": "bn", "locale": "bn-IN", "gender": "Female", "style": "Natural Bengali (IN)"},
    {"id": "bn-IN-BashkarNeural", "name": "Bashkar", "lang": "bn", "locale": "bn-IN", "gender": "Male", "style": "Warm Bengali (IN)"},
    {"id": "bn-BD-NabanitaNeural", "name": "Nabanita", "lang": "bn", "locale": "bn-BD", "gender": "Female", "style": "Natural Bengali (BD)"},
    {"id": "bn-BD-PradeepNeural", "name": "Pradeep", "lang": "bn", "locale": "bn-BD", "gender": "Male", "style": "Steady Bengali (BD)"},
    # South & West Indian languages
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
    # East Asian
    {"id": "zh-CN-XiaoxiaoNeural", "name": "Xiaoxiao", "lang": "zh", "locale": "zh-CN", "gender": "Female", "style": "Warm Mandarin"},
    {"id": "zh-CN-YunxiNeural", "name": "Yunxi", "lang": "zh", "locale": "zh-CN", "gender": "Male", "style": "Engaging Mandarin"},
    {"id": "zh-CN-XiaoyiNeural", "name": "Xiaoyi", "lang": "zh", "locale": "zh-CN", "gender": "Female", "style": "Gentle Mandarin"},
    {"id": "ja-JP-NanamiNeural", "name": "Nanami", "lang": "ja", "locale": "ja-JP", "gender": "Female", "style": "Natural Japanese"},
    {"id": "ja-JP-KeitaNeural", "name": "Keita", "lang": "ja", "locale": "ja-JP", "gender": "Male", "style": "Clear Japanese"},
    {"id": "ko-KR-SunHiNeural", "name": "SunHi", "lang": "ko", "locale": "ko-KR", "gender": "Female", "style": "Natural Korean"},
    {"id": "ko-KR-InJoonNeural", "name": "InJoon", "lang": "ko", "locale": "ko-KR", "gender": "Male", "style": "Clear Korean"},
    # European & Middle East
    {"id": "fr-FR-YvetteNeural", "name": "Yvette", "lang": "fr", "locale": "fr-FR", "gender": "Female", "style": "Natural French"},
    {"id": "fr-FR-YvesNeural", "name": "Yves", "lang": "fr", "locale": "fr-FR", "gender": "Male", "style": "Warm French"},
    {"id": "es-ES-ElviraNeural", "name": "Elvira", "lang": "es", "locale": "es-ES", "gender": "Female", "style": "Natural Spanish"},
    {"id": "es-ES-AlvaroNeural", "name": "Alvaro", "lang": "es", "locale": "es-ES", "gender": "Male", "style": "Clear Spanish"},
    {"id": "de-DE-TanjaNeural", "name": "Tanja", "lang": "de", "locale": "de-DE", "gender": "Female", "style": "Natural German"},
    {"id": "de-DE-ChristophNeural", "name": "Christoph", "lang": "de", "locale": "de-DE", "gender": "Male", "style": "Clear German"},
    {"id": "it-IT-IsabellaNeural", "name": "Isabella", "lang": "it", "locale": "it-IT", "gender": "Female", "style": "Natural Italian"},
    {"id": "it-IT-DiegoNeural", "name": "Diego", "lang": "it", "locale": "it-IT", "gender": "Male", "style": "Clear Italian"},
    {"id": "pt-BR-FranciscaNeural", "name": "Francisca", "lang": "pt", "locale": "pt-BR", "gender": "Female", "style": "Natural Portuguese"},
    {"id": "pt-BR-AntonioNeural", "name": "Antonio", "lang": "pt", "locale": "pt-BR", "gender": "Male", "style": "Clear Portuguese"},
    {"id": "ar-SA-ZariyahNeural", "name": "Zariyah", "lang": "ar", "locale": "ar-SA", "gender": "Female", "style": "Natural Arabic"},
    {"id": "ar-SA-HamedNeural", "name": "Hamed", "lang": "ar", "locale": "ar-SA", "gender": "Male", "style": "Clear Arabic"},
    {"id": "ru-RU-SvetlanaNeural", "name": "Svetlana", "lang": "ru", "locale": "ru-RU", "gender": "Female", "style": "Natural Russian"},
    {"id": "ru-RU-DmitryNeural", "name": "Dmitry", "lang": "ru", "locale": "ru-RU", "gender": "Male", "style": "Clear Russian"},
]

ALLOWED_VOICES = {v["id"] for v in VOICE_CATALOG}
LOCAL_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3300",
    "http://127.0.0.1:3300",
]
_VOICE_PATTERN = re.compile(r"^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$")


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    voice: str = Field(default="en-US-AvaMultilingualNeural", max_length=64)
    rate: float = Field(default=1.0, ge=0.5, le=2.0)
    pitch: float = Field(default=1.0, ge=0.5, le=1.5)


def format_rate(rate: float) -> str:
    pct = int(round((rate - 1.0) * 100.0))
    pct = max(-50, min(100, pct))
    return f"{pct:+d}%"


def format_pitch(pitch: float) -> str:
    hz = int(round((pitch - 1.0) * 50.0))
    hz = max(-25, min(25, hz))
    return f"{hz:+d}Hz"


def create_app() -> FastAPI:
    app = FastAPI(title="VoiceDesk Python Neural TTS Bridge", version="1.0.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=LOCAL_ORIGINS,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.get("/health")
    async def health() -> dict[str, Any]:
        return {
            "ok": True,
            "engine": "edge-tts",
            "voice_count": len(VOICE_CATALOG),
        }

    @app.get("/voices")
    async def voices(lang: str | None = None) -> dict[str, Any]:
        if lang:
            code = lang.lower()
            filtered = [v for v in VOICE_CATALOG if v["lang"] == code]
            return {"voices": filtered}
        return {"voices": VOICE_CATALOG}

    @app.post("/speak")
    async def speak(req: SpeakRequest) -> Response:
        text = req.text.strip()
        if not text:
            raise HTTPException(status_code=400, detail="Text must not be empty.")
        if req.voice not in ALLOWED_VOICES or not _VOICE_PATTERN.match(req.voice):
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

    return app


def run_server(host: str = "127.0.0.1", port: int = 8765) -> None:
    if host not in ("127.0.0.1", "localhost"):
        raise ValueError("Refusing to bind outside localhost for privacy.")
    import uvicorn

    uvicorn.run(create_app(), host=host, port=port, log_level="warning")
