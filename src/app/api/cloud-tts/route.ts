const BRIDGE_BASE = "http://127.0.0.1:8765"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const lang = url.searchParams.get("lang")
  const target = url.searchParams.has("check")
    ? `${BRIDGE_BASE}/health`
    : `${BRIDGE_BASE}/voices${lang ? `?lang=${encodeURIComponent(lang)}` : ""}`
  try {
    const res = await fetch(target, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    })
    if (!res.ok) {
      return Response.json({ ok: false, error: "Bridge returned error" }, { status: 502 })
    }
    const data = await res.json()
    return Response.json(data, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return Response.json(
      { ok: false, error: "Python Cloud HD bridge is not running." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  }
}

export async function POST(request: Request) {
  let body: { text?: unknown; voice?: unknown; rate?: unknown; pitch?: unknown }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 })
  }

  const text = typeof body.text === "string" ? body.text.trim() : ""
  const voice = typeof body.voice === "string" ? body.voice : ""
  const rate = typeof body.rate === "number" && body.rate >= 0.5 && body.rate <= 2 ? body.rate : 1
  const pitch = typeof body.pitch === "number" && body.pitch >= 0.5 && body.pitch <= 1.5 ? body.pitch : 1

  if (!text || text.length > 5000) {
    return Response.json({ error: "Text must be between 1 and 5,000 characters." }, { status: 400 })
  }
  if (!/^[a-z]{2,3}(?:-[A-Z][a-z]{3})?-[A-Z]{2}(?:-[A-Za-z0-9]+)?-[A-Za-z0-9]+Neural$/.test(voice)) {
    return Response.json({ error: "Invalid neural voice ID." }, { status: 400 })
  }

  try {
    const res = await fetch(`${BRIDGE_BASE}/speak`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice, rate, pitch }),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    })
    if (!res.ok) {
      return Response.json(
        { error: "Cloud HD synthesis failed." },
        { status: res.status === 400 ? 400 : 502 },
      )
    }
    const audio = await res.arrayBuffer()
    return new Response(audio, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    })
  } catch {
    return Response.json(
      { error: "Python Cloud HD bridge is offline. Run: python -m voicedesk_tools serve" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  }
}
