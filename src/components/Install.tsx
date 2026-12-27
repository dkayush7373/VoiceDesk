"use client"
import { useEffect, useState } from "react"
import { toast } from "sonner"
type Prompt = Event & { prompt: () => Promise<unknown> }
let request: Prompt | undefined
export function Offline() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => toast.error("Offline setup unavailable. Keep this tab online."))
    }
    function capture(event: Event) {
      if ("prompt" in event && typeof event.prompt === "function") {
        event.preventDefault()
        request = event as Prompt
      }
    }
    window.addEventListener("beforeinstallprompt", capture)
    return () => window.removeEventListener("beforeinstallprompt", capture)
  }, [])
  return null
}
export function Install() {
  const [ready, set] = useState(!!request)
  return ready ? (
    <button
      className="listItem"
      onClick={async () => {
        try {
          await request?.prompt()
        } catch {
          toast.error("Use your browser’s install menu.")
        } finally {
          request = undefined
          set(false)
        }
      }}
    >
      Install VoiceDesk
    </button>
  ) : (
    <p>
      To install, look for Install app or Add to Home Screen in your browser menu. Availability
      depends on your device.
    </p>
  )
}
