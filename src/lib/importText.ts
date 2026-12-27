export const limit = 5 * 1024 * 1024
export const maxChars = 250000
export const importHelp = "TXT, MD, PDF or DOCX · 5 MB max · 250,000 characters"
function requireSize(s: string) {
  if (s.length > maxChars) throw Error("The extracted text exceeds 250,000 characters.")
  return s
}
function checkZip(buffer: ArrayBuffer) {
  const view = new DataView(buffer)
  let bytes = 0,
    count = 0
  for (let i = 0; i <= view.byteLength - 46; i++) {
    if (view.getUint32(i, true) !== 0x02014b50) continue
    bytes += view.getUint32(i + 24, true)
    if (++count > 2000 || bytes > 25 * 1024 * 1024)
      throw Error("This archive expands beyond the 25 MB safety limit.")
  }
  if (!count) throw Error("Invalid DOCX archive.")
}
async function docx(data: ArrayBuffer, signal: AbortSignal) {
  checkZip(data)
  const worker = new Worker("/docx-worker.js")
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () =>
        reject(Error("Cannot read this DOCX. Check that it is a valid, unlocked document."))
      signal.addEventListener("abort", () => reject(signal.reason), { once: true })
      worker.onerror = fail
      worker.onmessage = (e) => (e.data.error ? fail() : resolve(e.data.value))
      worker.postMessage(data, [data])
    })
  } finally {
    worker.terminate()
  }
}
async function pdf(data: ArrayBuffer, signal: AbortSignal) {
  const pdfjs = await import("pdfjs-dist")
  signal.throwIfAborted()
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.mjs"
  const job = pdfjs.getDocument({
    data,
    disableFontFace: true,
    useSystemFonts: false,
    standardFontDataUrl: location.origin + "/vendor/fonts/",
  })
  const stop = () => void job.destroy()
  signal.addEventListener("abort", stop, { once: true })
  try {
    const doc = await job.promise
    if (doc.numPages > 300) throw Error("PDFs are limited to 300 pages.")
    let result = ""
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted()
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      result += content.items.map((x) => ("str" in x ? x.str : "")).join(" ") + "\n\n"
      requireSize(result)
      page.cleanup()
    }
    if (!result.trim()) throw Error("No text found. Scanned PDFs need OCR before import.")
    return result.trim()
  } finally {
    signal.removeEventListener("abort", stop)
    if (!signal.aborted) await job.destroy()
  }
}
export async function importText(file: File, signal: AbortSignal) {
  if (file.size > limit) throw Error("Choose a file under 5 MB.")
  const ext = file.name.toLowerCase().split(".").at(-1)
  if (!ext || !["txt", "md", "pdf", "docx"].includes(ext)) throw Error(importHelp)
  signal.throwIfAborted()
  let result: string
  if (ext === "txt" || ext === "md") result = await file.text()
  else {
    const data = await file.arrayBuffer()
    signal.throwIfAborted()
    result = ext === "pdf" ? await pdf(data, signal) : await docx(data, signal)
  }
  signal.throwIfAborted()
  if (!result.trim()) throw Error("The document has no readable text.")
  return requireSize(result)
}
