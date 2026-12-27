export function download(blob: Blob, name: string) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export function saveJSON(value: unknown, name: string) {
  download(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }), name + ".json")
}
export async function readJSON(file: File, max = 500000) {
  if (file.size > max) throw Error("File is too large.")
  return JSON.parse(await file.text()) as unknown
}
