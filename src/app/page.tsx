"use client"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { WavExport } from "@/components/WavExport"
import { Download } from "lucide-react"
import { Offline } from "@/components/Install"
import { useTheme } from "@wrksz/themes/client"
import { Toaster, toast } from "sonner"
import {
  BookOpen,
  CheckCheck,
  Clipboard,
  Command as CommandIcon,
  Copy,
  Focus,
  Keyboard,
  LetterText,
  LockKeyhole,
  Moon,
  PencilLine,
  ScanText,
  Settings2,
  SlidersHorizontal,
  Sun,
  Timer,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react"
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandItem,
} from "@/components/ui/command"
import { IconButton, Modal, Slider, VoiceList, VoicePanel } from "@/components/Controls"
import { Player } from "@/components/Player"
import { Cleanup, CleanupRow } from "@/components/Cleanup"
import { detectLanguage } from "@/lib/detectLanguage"
import Reader from "@/components/Reader"
import { useSettingsStore, useStorageWarning } from "@/store/useSettingsStore"
import { splitSentences } from "@/lib/splitSentences"
import { FileUp, History as Clock, Share2, MoonStar } from "lucide-react"
import { importHelp, importText } from "@/lib/importText"
import { History, Settings } from "@/components/Library"
import { useLibrary } from "@/hooks/useLibrary"
import { useReadingTools } from "@/hooks/useReadingTools"
import { remember, sample } from "@/lib/library"
import { useSpeech } from "@/hooks/useSpeech"

export default function Desk() {
  const { resolvedTheme, setTheme } = useTheme()
  const prefs = useSettingsStore()
  const { update, rate } = prefs
  const warn = useStorageWarning()
  const [dialog, open] = useState("")
  const close = () => {
    abort.current?.abort()
    open("")
  }
  const lib = useLibrary()
  const { text, setText, loaded, saved, resume, setResume, setIndex, setHistory } = lib
  const [busy, busySet] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const [drag, dragging] = useState(false)
  const [reading, read] = useState(false)

  const [undo, setUndo] = useState<string | null>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const [counted, count] = useState(text)
  useEffect(() => {
    const t = setTimeout(() => count(text), 120)
    return () => clearTimeout(t)
  }, [text])
  const sentences = useMemo(() => splitSentences(counted), [counted])
  const words = useMemo(() => counted.match(/\S+/g)?.length ?? 0, [counted])
  const detected = useMemo(() => detectLanguage(counted), [counted])
  const [override, choose] = useState("")
  const lang = override || detected.suggestedLang
  useEffect(() => {
    choose("")
  }, [detected.script])
  const s = useSpeech(text, sentences, lang)
  const disabled = !lang || !sentences.length || !s.selectedVoice || text !== counted
  const { seconds, sleep } = useReadingTools(s)
  const { seek, currentSentenceIndex, status, previewing } = s
  useEffect(() => {
    void useSettingsStore.persist.rehydrate()
  }, [])
  useEffect(() => {
    if (resume === null || text !== counted) return
    seek(Math.min(resume, Math.max(0, sentences.length - 1)))
    setResume(null)
  }, [resume, text, counted, seek, setResume, sentences.length])
  useEffect(() => {
    if (resume !== null) return
    setIndex(currentSentenceIndex)
    if (status === "speaking" && !previewing)
      setHistory((old) => remember(old, { text, index: currentSentenceIndex }))
  }, [currentSentenceIndex, previewing, resume, setIndex, setHistory, status, text])
  async function importFile(file: File) {
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    const timer = setTimeout(() => controller.abort(new Error("Import timed out.")), 30000)
    busySet(true)
    open("Import file")
    try {
      const value = await importText(file, controller.signal)
      controller.signal.throwIfAborted()
      replace(value)
      setHistory((h) => remember(h, { text: value, index: 0 }))
      toast.success("Document imported")
      close()
    } catch (e) {
      if (controller.signal.aborted) {
        if (controller.signal.reason?.name !== "AbortError") toast.error("Import took too long.")
      } else
        toast.error(
          e instanceof Error && e.name === "Error"
            ? e.message
            : "Cannot read that document. Check its format and password protection.",
        )
    } finally {
      clearTimeout(timer)
      if (controller === abort.current) busySet(false)
    }
  }
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ text })
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return
      }
    }
    await copy()
  }
  function replace(value: string) {
    lib.archive()
    s.stop()
    read(false)
    setUndo(text)
    setText(value)
    count(value)
  }
  async function paste() {
    try {
      const value = await navigator.clipboard.readText()
      if (value) {
        replace(value)
        toast.success("Text pasted")
      }
    } catch {
      area.current?.focus()
      toast.error("Clipboard unavailable. Use your device’s paste command.")
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      toast.success("Copied")
    } catch {
      area.current?.select()
      toast.error("Select your text and copy it manually.")
    }
  }
  const theme = () => setTheme(resolvedTheme === "dark" ? "light" : "dark")
  const toggle = useCallback(() => {
    if (s.status === "speaking") s.pause()
    else if (s.status === "paused") s.resume()
    else if (!disabled) {
      read(true)
      s.play()
    }
  }, [disabled, s])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (dialog || e.isComposing || e.repeat) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        open("Commands")
        return
      }
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("textarea,input,select,[contenteditable=true]")
      )
        return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === "Escape") s.stop()
      else if (e.key === "?") open("Help")
      else if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        toggle()
      } else if (!disabled && e.key === "ArrowLeft") {
        e.preventDefault()
        s.previous()
      } else if (!disabled && e.key === "ArrowRight") {
        e.preventDefault()
        s.next()
      }
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [dialog, disabled, toggle, s])
  const panel = (
    <VoicePanel speech={s} open={open}>
      <CleanupRow open={open} />
    </VoicePanel>
  )
  const actions: [string, () => void][] = [
    [s.status === "speaking" ? "Pause" : s.status === "paused" ? "Resume" : "Play", toggle],
    ["Share or copy", share],
    ["Export WAV", () => open("Export WAV")],
    ["Change voice", () => open("Choose voice")],
    ["Toggle theme", theme],
    ["Open history", () => open("History")],
    ["Open settings", () => open("Settings")],
  ]
  return (
    <>
      <Offline />
      <Toaster theme={resolvedTheme === "light" ? "light" : "dark"} position="top-center" />
      <header>
        <div className="wrap row between">
          <div className="brand">
            <svg viewBox="0 0 40 40" fill="none" aria-hidden>
              <rect width="40" height="40" rx="12" fill="currentColor" />
              <path
                d="M9 18v5m5.5-10v14M20 8v24m5.5-18v12M31 17v6"
                stroke="var(--ink)"
                strokeWidth="3.3"
                strokeLinecap="round"
              />
            </svg>
            VoiceDesk
          </div>
          <nav className="row">
            <button aria-label="History" onClick={() => open("History")}>
              <Clock />
              <span className="desktop">History</span>
            </button>
            <button className="commandBtn" onClick={() => open("Commands")} aria-label="Commands">
              <CommandIcon /> K
            </button>
            <i className="divider" />
            <IconButton label="Toggle theme" onClick={theme}>
              {resolvedTheme === "light" ? <Moon /> : <Sun />}
            </IconButton>
            <IconButton label="Settings" onClick={() => open("Settings")}>
              <Settings2 />
            </IconButton>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <div className="heading row between">
          <h1>Text to speech</h1>
          <div className="row tools">
            <button aria-label="Sample text" onClick={() => replace(sample)}>
              <WandSparkles />
              Sample text
            </button>
            <button aria-label="Import file" title={importHelp} onClick={() => open("Import file")}>
              <FileUp />
              <span>Import file</span>
            </button>
            <button
              className="exportButton"
              aria-label="Export WAV"
              title="Export WAV"
              disabled={!loaded || !text.trim()}
              onClick={() => open("Export WAV")}
            >
              <Download />
              <span>Export WAV</span>
            </button>
            <IconButton
              className="mobile"
              label="Voice settings"
              onClick={() => open("Voice settings")}
            >
              <SlidersHorizontal />
            </IconButton>
          </div>
        </div>
        {warn && (
          <p className="notice" role="alert">
            Settings storage is unavailable or damaged. Check your browser storage.
          </p>
        )}
        {!!words &&
          s.status !== "loading-voices" &&
          !s.selectedVoice &&
          (s.voices.length > 0 || !lang) && (
            <button className="notice" onClick={() => open("Choose voice")}>
              {!lang
                ? "Unknown script. Choose a language to read."
                : "No local " +
                  lang +
                  " voice found for " +
                  detected.script +
                  " text. Choose a language."}
            </button>
          )}
        <div className="studio">
          <article
            className={drag ? "drag" : ""}
            onDragOver={(e) => {
              e.preventDefault()
              dragging(true)
            }}
            onDragLeave={() => dragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              dragging(false)
              const file = e.dataTransfer.files[0]
              if (file) void importFile(file)
            }}
          >
            <div className="editorTop row between">
              <div className="tabs row">
                <button aria-pressed={!reading} onClick={() => read(false)}>
                  <PencilLine />
                  Edit
                </button>
                <button
                  disabled={!sentences.length}
                  aria-pressed={reading}
                  onClick={() => read(true)}
                >
                  <BookOpen />
                  Read
                </button>
              </div>
              <div className="row editing">
                {reading ? (
                  <>
                    <IconButton
                      label="Reading typography"
                      onClick={() => open("Reading typography")}
                    >
                      <LetterText />
                    </IconButton>
                    <IconButton
                      label="Focus mode"
                      aria-pressed={prefs.focus}
                      onClick={() => update({ focus: !prefs.focus })}
                    >
                      <Focus />
                    </IconButton>
                  </>
                ) : (
                  <>
                    <button aria-label="Paste" title="Paste" onClick={paste}>
                      <Clipboard />
                      <span>Paste</span>
                    </button>
                    <IconButton
                      label="Read from cursor"
                      disabled={disabled}
                      onClick={() => {
                        s.speakFromCharIndex(area.current?.selectionStart ?? 0)
                        read(true)
                      }}
                    >
                      <ScanText />
                    </IconButton>
                  </>
                )}
                <IconButton
                  label="Share or copy"
                  className="share"
                  disabled={!text}
                  onClick={share}
                >
                  <Share2 />
                </IconButton>
                <IconButton label="Copy text" disabled={!text} onClick={copy}>
                  <Copy />
                </IconButton>
                <i className="divider" />
                <IconButton label="Clear text" disabled={!text} onClick={() => replace("")}>
                  <Trash2 />
                </IconButton>
              </div>
            </div>
            {reading ? (
              <Reader
                sentences={sentences}
                speech={s}
                play={(i) => {
                  if (disabled) open("Choose voice")
                  else s.speakFromSentence(i)
                }}
              />
            ) : (
              <textarea
                readOnly={!loaded}
                aria-label="Text to read"
                ref={area}
                spellCheck={false}
                placeholder="Type or paste your text here…"
                value={text}
                onChange={(e) => {
                  if (s.status === "speaking" || s.status === "paused") s.stop()
                  setUndo(null)
                  setText(e.target.value)
                }}
              />
            )}
            {undo !== null && (
              <div className="undo row">
                <button
                  onClick={() => {
                    setText(undo)
                    setUndo(null)
                  }}
                >
                  Undo
                </button>
                <IconButton label="Dismiss undo" onClick={() => setUndo(null)}>
                  <X />
                </IconButton>
              </div>
            )}
            <div className="counts row">
              <span>{counted.length.toLocaleString("en-US")} characters</span>
              <b /> <span>{words} words</span>
              <b />
              <span>{sentences.length} sentences</span>
              <span className="estimate">
                <Timer />~{Math.ceil(words / 155 / rate)} min
              </span>
            </div>
          </article>
          <div className="desktop">{panel}</div>
        </div>
        <div className="under row between">
          <span className="row">
            <LockKeyhole />
            Your text stays on this device
          </span>
          <span className="row">
            <CheckCheck />
            {saved}
          </span>
          <button onClick={() => open("Help")}>
            <Keyboard />
            Help
          </button>
        </div>
      </main>
      <Player s={s} total={sentences.length} disabled={disabled} toggle={toggle}>
        <button aria-label="Sleep timer" title="Sleep timer" onClick={() => open("Sleep timer")}>
          <MoonStar />
          {!!seconds && Math.ceil(seconds / 60) + "m"}
        </button>
        <i className="divider" />
        <button
          className="speed"
          title="Cycle reading speed"
          onClick={() => update({ rate: rate >= 2 ? 0.5 : Math.min(2, rate + 0.25) })}
        >
          {rate}×
        </button>
      </Player>
      {dialog && (
        <Modal title={dialog} close={close} sheet={dialog === "Voice settings"}>
          {dialog === "Export WAV" && <WavExport text={text} stop={s.stop} />}
          {dialog === "Voice settings" && panel}
          {dialog === "Choose voice" && (
            <>
              <label>
                Reading language
                <select
                  value={override}
                  onChange={(e) => {
                    s.stop()
                    choose(e.target.value)
                  }}
                >
                  <option value="">
                    Suggested by script · {detected.script} (
                    {detected.suggestedLang ?? "choose language"})
                  </option>
                  {Array.from(
                    new Set(
                      s.voices
                        .filter((v) => v.localService)
                        .map((v) => v.lang.split(/[-_]/)[0].toLowerCase()),
                    ),
                  ).map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>
              <p>Scripts can represent several languages. Check the suggestion for mixed text.</p>
              <VoiceList speech={s} close={close} lang={lang} />
            </>
          )}
          {dialog === "Smart cleanup" && <Cleanup />}
          {dialog === "Commands" && (
            <Command>
              <CommandInput placeholder="Find a command…" />
              <CommandList>
                <CommandEmpty>No commands found.</CommandEmpty>
                {actions.map(([label, fn]) => (
                  <CommandItem
                    key={label}
                    disabled={
                      (label === "Play" && disabled) || (label === "Export WAV" && !text.trim())
                    }
                    onSelect={() => {
                      close()
                      fn()
                    }}
                  >
                    {label}
                  </CommandItem>
                ))}
              </CommandList>
            </Command>
          )}
          {dialog === "Reading typography" && (
            <>
              <Slider
                label="Text size"
                value={prefs.font}
                display={prefs.font + " px"}
                min={16}
                max={40}
                step={1}
                change={(font) => update({ font })}
              />
              <Slider
                label="Line spacing"
                value={prefs.spacing}
                display={String(prefs.spacing)}
                min={1.3}
                max={2.5}
                step={0.1}
                change={(spacing) => update({ spacing })}
              />
            </>
          )}
          {dialog === "Settings" && (
            <Settings
              lib={lib}
              speech={s}
              open={open}
              clear={() => {
                setUndo(null)
                read(false)
                s.stop()
                sleep(0)
              }}
            />
          )}
          {dialog === "History" && (
            <History
              lib={lib}
              close={() => {
                read(false)
                s.stop()
                close()
              }}
            />
          )}
          {dialog === "Sleep timer" && (
            <>
              <p>
                During the last minute, each new chunk starts more quietly. Browser voices cannot
                fade mid-sentence.
              </p>
              {[15, 30, 60, 0].map((n) => (
                <button
                  key={n}
                  className="listItem"
                  onClick={() => {
                    sleep(n)
                    close()
                  }}
                >
                  {n ? n + " minutes" : "Turn off"}
                </button>
              ))}
            </>
          )}
          {dialog === "Import file" && (
            <>
              <p>
                {importHelp}. Up to 300 PDF pages. Drop a file on the editor or choose one below.
              </p>
              {busy ? (
                <button onClick={close}>Reading document… Cancel</button>
              ) : (
                <input
                  aria-label="Choose document"
                  type="file"
                  accept=".txt,.md,.pdf,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ""
                    if (file) void importFile(file)
                  }}
                />
              )}
            </>
          )}
          {dialog === "Help" && (
            <>
              <p>
                Tap Play to begin. Choose an installed local voice in Voice settings. Preview stops
                the current reading. Speed, pitch and volume apply to the next speech chunk.
              </p>
              <p>
                Phones may stop speech in the background. Word highlighting depends on browser
                support. Browser voices cannot export audio. Choose Export WAV to make a separate
                English recording with Kokoro.
              </p>
              <p>
                Use Ctrl or ⌘ + K for commands. Outside the editor, Space plays or pauses, Esc
                stops, the arrow keys skip sentences and ? opens help.
              </p>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
