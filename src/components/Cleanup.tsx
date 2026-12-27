import { useState } from "react"
import { Sparkles, ChevronRight, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useSettingsStore } from "@/store/useSettingsStore"
import { isDictionary, type NormalizeOptions } from "@/lib/normalize"
import { readJSON, saveJSON } from "@/lib/files"
import { IconButton } from "./Controls"
const labels: Record<keyof NormalizeOptions, string> = {
  collapseWhitespace: "Collapse whitespace",
  removeEmojis: "Remove emoji",
  removeMarkdown: "Strip Markdown",
  expandAbbreviations: "Expand abbreviations",
  expandCurrency: "Read currency",
  expandPercentages: "Read percentages",
  expandDates: "Read ISO dates",
  expandTimes: "Read 24-hour times",
  expandNumbers: "Read numbers",
  readUrlsAsLink: "Say “link” for URLs",
  readEmailsAsSpelled: "Spell email addresses",
}
export function CleanupRow({ open }: { open: (s: string) => void }) {
  const { cleanup, update } = useSettingsStore()
  return (
    <div className="cleanup row between">
      <button onClick={() => open("Smart cleanup")}>
        <Sparkles />
        Smart cleanup
        <ChevronRight />
      </button>
      <button
        role="switch"
        aria-label="Smart cleanup"
        aria-checked={cleanup}
        onClick={() => update({ cleanup: !cleanup })}
      />
    </div>
  )
}
export function Cleanup() {
  const { rules, cleanup, dict, update } = useSettingsStore()
  const [word, setWord] = useState(""),
    [replacement, setReplacement] = useState("")
  return (
    <>
      <CleanupRow open={() => update({ cleanup: !cleanup })} />
      <p>
        English cleanup affects speech only. When words change, highlighting stays on the sentence.
      </p>
      {(Object.keys(labels) as (keyof NormalizeOptions)[]).map((k) => (
        <label className="row option" key={k}>
          <input
            type="checkbox"
            checked={rules[k]}
            onChange={() => update({ rules: { ...rules, [k]: !rules[k] } })}
          />
          {labels[k]}
        </label>
      ))}
      <h3>Pronunciation dictionary</h3>
      <p>Exact words, including capitalization. Applies even with cleanup off.</p>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          const next = { ...dict, [word.trim()]: replacement.trim() }
          if (!isDictionary(next))
            return toast.error("Use one short word and a pronunciation. Limit 500 entries.")
          update({ dict: next })
          setWord("")
          setReplacement("")
          toast.success("Pronunciation saved")
        }}
      >
        <input
          aria-label="Word"
          placeholder="Word"
          required
          value={word}
          onChange={(e) => setWord(e.target.value)}
        />
        <input
          aria-label="Pronunciation"
          placeholder="Say as"
          required
          value={replacement}
          onChange={(e) => setReplacement(e.target.value)}
        />
        <button className="outline">Add</button>
      </form>
      {Object.entries(dict).map(([k, v]) => (
        <div key={k} className="row between option">
          {k} → {v}
          <IconButton
            label={"Delete " + k}
            onClick={() => {
              const next = { ...dict }
              delete next[k]
              update({ dict: next })
            }}
          >
            <Trash2 />
          </IconButton>
        </div>
      ))}
      <button className="listItem" onClick={() => saveJSON(dict, "pronunciations")}>
        Export dictionary
      </button>
      <label>
        Replace dictionary from JSON
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ""
            if (!file) return
            try {
              const value = await readJSON(file)
              if (!isDictionary(value)) throw Error()
              update({ dict: value })
              toast.success("Dictionary imported")
            } catch {
              toast.error("Expected a JSON object of words and pronunciations.")
            }
          }}
        />
      </label>
    </>
  )
}
