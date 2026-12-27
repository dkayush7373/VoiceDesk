"use client"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { useSettingsStore } from "@/store/useSettingsStore"
type ToolsTarget = { status: string; stop: () => void; setFade: (n: number) => void }
export function useReadingTools({ status, stop, setFade }: ToolsTarget) {
  const [deadline, setDeadline] = useState(0)
  const [seconds, remaining] = useState(0)
  const wake = useSettingsStore((s) => s.wake)
  useEffect(() => {
    if (!deadline) {
      remaining(0)
      setFade(1)
      return
    }
    function tick() {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      remaining(left)
      setFade(Math.min(1, left / 60))
      if (!left) {
        stop()
        setDeadline(0)
        toast("Sleep timer finished")
      }
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [deadline, setFade, stop])
  useEffect(() => {
    if (!wake || status !== "speaking" || !navigator.wakeLock) return
    let live = true,
      lock: WakeLockSentinel | undefined
    async function acquire() {
      if (document.hidden || (lock && !lock.released)) return
      try {
        lock = await navigator.wakeLock.request("screen")
        if (!live) await lock.release()
      } catch {
        toast.error("Screen lock prevention is unavailable.")
      }
    }
    void acquire()
    document.addEventListener("visibilitychange", acquire)
    return () => {
      live = false
      document.removeEventListener("visibilitychange", acquire)
      void lock?.release()
    }
  }, [wake, status])
  return {
    seconds,
    sleep: (minutes: number) => setDeadline(minutes ? Date.now() + 60000 * minutes : 0),
  }
}
