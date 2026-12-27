import { expect, it } from "vitest"
import { chunkText } from "@/lib/chunkText"
it("keeps long words intact", () => {
  expect(chunkText(["A longword ends."], 5)).toEqual(["A", "longword", "ends."])
})
