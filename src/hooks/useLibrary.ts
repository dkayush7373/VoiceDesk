"use client"
import { useState, useEffect, useRef } from "react"
import { library, remember, sample, validEntry, type Entry } from "@/lib/library"
import { toast } from "sonner"

export function useLibrary() {
  const [text, setText] = useState(sample)
  const [loaded, load] = useState(false)
  const [saved, save] = useState("Opening draft…")
  const [history, setHistory] = useState<Entry[]>([])
  const [resume, setResume] = useState<number | null>(null)
  const [index, setIndex] = useState(0)
  const revision = useRef(0)
  useEffect(() => {
    let live = true
    library()
      .then((db) => db.get("desk", "session"))
      .then((data) => {
        if (!live || !data) return
        if (validEntry(data.draft)) {
          setText(data.draft.text)
          setResume(data.draft.index)
          setIndex(data.draft.index)
        }
        if (Array.isArray(data.history)) setHistory(data.history.filter(validEntry).slice(0, 20))
      })
      .catch(() => save("Storage unavailable"))
      .finally(() => {
        if (live) load(true)
      })
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    if (!loaded || resume !== null) return
    const id = ++revision.current
    save("Saving…")
    function flush() {
      library()
        .then((db) => db.put("desk", { draft: { text, index }, history }, "session"))
        .then(() => {
          if (revision.current === id) save("Saved locally")
        })
        .catch(() => save("Unsaved draft"))
    }
    const t = setTimeout(flush, 250)
    window.addEventListener("pagehide", flush)
    return () => {
      clearTimeout(t)
      window.removeEventListener("pagehide", flush)
    }
  }, [loaded, text, history, index, resume])
  function archive() {
    if (loaded && text !== sample) setHistory((h) => remember(h, { text, index }))
  }
  function restore(entry: Entry, entries?: Entry[]) {
    if (entries) setHistory(entries)
    else archive()
    setText(entry.text)
    setIndex(entry.index)
    setResume(entry.index)
  }
  async function clear() {
    try {
      await (await library()).clear("desk")
    } catch {
      toast.error("Could not clear the saved library.")
    }
    restore({ text: "", index: 0 }, [])
  }
  return {
    text,
    setText,
    saved,
    loaded,
    history,
    setHistory,
    index,
    setIndex,
    resume,
    setResume,
    restore,
    archive,
    clear,
  }
}
