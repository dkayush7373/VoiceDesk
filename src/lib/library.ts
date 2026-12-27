import { openDB } from "idb"
export const sample = `The morning train slipped out of the station just as the sun came up. Beyond the window, the city slowly gave way to open fields and silver threads of water.

I opened the book I’d brought along, but the view kept pulling me back. A little red house stood on the edge of a hill. Somewhere in the distance, a flock of birds turned together in the light.

For the first time in weeks, I had nowhere else to be. I closed the book and watched the world go by.`
let handle: ReturnType<typeof openDB> | undefined
export function library() {
  return (handle ??= openDB("voicedesk", 1, {
    upgrade(db) {
      db.createObjectStore("desk")
    },
  }))
}
export type Entry = { text: string; index: number }
export function validEntry(v: unknown): v is Entry {
  if (!v || typeof v !== "object") return false
  const { text, index } = v as Entry
  return (
    typeof text === "string" && Number.isSafeInteger(index) && index >= 0 && index <= text.length
  )
}
export function remember(history: Entry[], entry: Entry) {
  if (!entry.text.trim()) return history
  return [entry, ...history.filter((h) => h.text !== entry.text)].slice(0, 20)
}
