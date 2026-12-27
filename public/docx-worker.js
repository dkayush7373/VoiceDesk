importScripts("/vendor/mammoth.js")
self.onmessage = async (event) => {
  try {
    const { value } = await self.mammoth.extractRawText({ arrayBuffer: event.data })
    self.postMessage({ value })
  } catch {
    self.postMessage({ error: true })
  }
}
