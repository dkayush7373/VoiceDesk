const BRIDGE_BASE = "http://127.0.0.1:8765"

export async function POST(request: Request) {
  let body: { text?: unknown; target?: unknown; source?: unknown }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 })
  }

  const text = typeof body.text === "string" ? body.text.trim() : ""
  const target = typeof body.target === "string" ? body.target.trim() : ""
  const source = typeof body.source === "string" ? body.source.trim() : "auto"

  if (!text || text.length > 5000) {
    return Response.json({ error: "Text must be between 1 and 5,000 characters." }, { status: 400 })
  }
  if (!/^(?:auto|[a-z]{2,3}(?:-[A-Za-z]{2,4})?)$/.test(target)) {
    return Response.json({ error: "Invalid target language." }, { status: 400 })
  }
  if (!/^(?:auto|[a-z]{2,3}(?:-[A-Za-z]{2,4})?)$/.test(source)) {
    return Response.json({ error: "Invalid source language." }, { status: 400 })
  }

  try {
    const res = await fetch(`${BRIDGE_BASE}/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, target, source }),
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    })
    if (!res.ok) {
      const payload = (await res.json().catch(() => null)) as { detail?: string } | null
      return Response.json(
        { error: payload?.detail || "Translation failed." },
        { status: res.status === 400 ? 400 : 502 },
      )
    }
    const data = await res.json()
    return Response.json(data, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return Response.json(
      { error: "Python bridge is offline. Run: python -m voicedesk_tools serve" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  }
}
