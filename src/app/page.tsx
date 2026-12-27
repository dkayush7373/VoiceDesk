"use client"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { WavExport } from "@/components/WavExport"
import { StudioVoicePicker } from "@/components/StudioVoicePicker"
import { CloudVoicePicker } from "@/components/CloudVoicePicker"
import { LanguagePicker } from "@/components/LanguagePicker"
import { TranslateDialog } from "@/components/TranslateDialog"
import { PalettePicker, PALETTES, applyPalette } from "@/components/PalettePicker"
import { Offline } from "@/components/Install"
import { useTheme } from "@wrksz/themes/client"
import { Toaster, toast } from "sonner"
import {
  BookOpen,
  CheckCheck,
  Clipboard,
  Command as CommandIcon,
  Copy,
  Download,
  FileDown,
  FileUp,
  Focus,
  Globe,
  History as Clock,
  Keyboard,
  Languages,
  LetterText,
  LockKeyhole,
  Moon,
  MoonStar,
  PencilLine,
  ScanText,
  Settings2,
  Share2,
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
import { detectLanguage, languageName, voiceLang } from "@/lib/detectLanguage"
import Reader from "@/components/Reader"
import { useSettingsStore, useStorageWarning } from "@/store/useSettingsStore"
import { splitSentences } from "@/lib/splitSentences"
import { importHelp, importText } from "@/lib/importText"
import { download } from "@/lib/files"
import { getKokoroVoice } from "@/lib/voices"
import { History, Settings } from "@/components/Library"
import { useLibrary } from "@/hooks/useLibrary"
import { useReadingTools } from "@/hooks/useReadingTools"
import { remember, SAMPLES } from "@/lib/library"
import { LANGUAGES, fallbackCodesFor, getLanguage, type LanguageEntry } from "@/lib/languages"
import { cloudVoicesForLang } from "@/lib/cloudVoices"
import { useSpeech } from "@/hooks/useSpeech"
import { useNeuralSpeech } from "@/hooks/useNeuralSpeech"
import { useCloudSpeech } from "@/hooks/useCloudSpeech"

export default function Desk() {
  const { resolvedTheme, setTheme } = useTheme()
  const prefs = useSettingsStore()
  const { update, rate, engine, kokoroVoice } = prefs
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
  const [translateTarget, setTranslateTarget] = useState("")
  const [pendingPlay, setPendingPlay] = useState<{
    text: string
    engine: "neural" | "cloud" | "device"
  } | null>(null)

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
    if (!override) return
    const chosen = getLanguage(override)
    if (chosen && detected.script !== "Unknown" && chosen.script !== detected.script) {
      choose("")
    }
  }, [detected.script, override])

  const deviceSpeech = useSpeech(text, sentences, lang)
  const neuralSpeech = useNeuralSpeech(text, sentences)
  const cloudSpeech = useCloudSpeech(text, sentences, lang)
  const isNeural = engine === "neural"
  const isCloud = engine === "cloud"
  const active = isNeural ? neuralSpeech : isCloud ? cloudSpeech : deviceSpeech
  const stopAll = useCallback(() => {
    deviceSpeech.stop()
    neuralSpeech.stop()
    cloudSpeech.stop()
  }, [deviceSpeech, neuralSpeech, cloudSpeech])

  // Stop the inactive engines cleanly whenever the user switches engines.
  useEffect(() => {
    if (engine !== "device") deviceSpeech.stop()
    if (engine !== "neural") neuralSpeech.stop()
    if (engine !== "cloud") cloudSpeech.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine])

  const activeVoiceLabel = isNeural
    ? getKokoroVoice(kokoroVoice).name
    : isCloud
      ? cloudSpeech.selectedVoice.name
      : deviceSpeech.selectedVoice?.name ?? "Device voice"

  const nonEnglishDetected =
    !!words &&
    ((detected.script !== "Unknown" && detected.script !== "Latin") ||
      (!!override && override !== "en"))

  const langLabel = lang ? languageName(lang) : "Choose language"
  const activeFallbackCodes = useMemo(() => fallbackCodesFor(lang), [lang])
  const hasLocalForLang = useMemo(
    () => deviceSpeech.voices.some((v) => v.localService && activeFallbackCodes.includes(voiceLang(v.lang))),
    [deviceSpeech.voices, activeFallbackCodes],
  )
  const hasOnlineForLang = useMemo(
    () => deviceSpeech.voices.some((v) => !v.localService && activeFallbackCodes.includes(voiceLang(v.lang))),
    [deviceSpeech.voices, activeFallbackCodes],
  )

  function activateLanguage(entry: LanguageEntry | undefined, code: string | null, loadSample = false) {
    if (loadSample && entry) replace(entry.sampleText)
    else stopAll()
    const targetCode = entry?.code ?? code ?? ""
    choose(targetCode)
    if (entry?.studioAi || (!entry && targetCode === "en")) {
      update({ engine: "neural" })
      return
    }
    const cloudMatches = cloudVoicesForLang(targetCode, cloudSpeech.voices)
    const displayName = entry?.name ?? (targetCode ? languageName(targetCode) : "selected language")
    // Prefer the ultra-smooth Cloud HD Python neural bridge whenever it's online!
    if (cloudSpeech.available && cloudMatches.length > 0) {
      update({ engine: "cloud", cloudVoice: cloudMatches[0].id })
      toast.info(`Switched to ${displayName} · Cloud HD (${cloudMatches[0].name})`)
      return
    }
    const codes = fallbackCodesFor(targetCode)
    const hasLocal = deviceSpeech.voices.some((v) => v.localService && codes.includes(voiceLang(v.lang)))
    const hasOnline = deviceSpeech.voices.some((v) => !v.localService && codes.includes(voiceLang(v.lang)))
    if (!hasLocal && hasOnline && !prefs.allowOnlineVoices) {
      update({ engine: "device", allowOnlineVoices: true })
      toast.info(`Switched to ${displayName} using browser online voice (turn off anytime in Voice Studio).`)
    } else if (!hasLocal && !hasOnline) {
      update({ engine: "device" })
      toast.error(
        cloudMatches.length > 0
          ? `No ${displayName} voice in this browser. Start the Python Cloud HD bridge (python -m voicedesk_tools serve) or install an OS voice pack.`
          : `No ${displayName} voice is installed in this browser. Install an OS language pack.`,
      )
    } else {
      update({ engine: "device" })
    }
  }

  function openTranslate(target = "") {
    setTranslateTarget(target || (lang && lang !== "en" ? lang : "hi"))
    open("Translate")
  }

  function applyTranslation(translated: string, targetLang: string, autoPlay: boolean) {
    replace(translated)
    const entry = getLanguage(targetLang)
    const cloudMatches = cloudVoicesForLang(targetLang, cloudSpeech.voices)
    let nextEngine: "neural" | "cloud" | "device" = "device"
    choose(targetLang)
    if (targetLang === "en") {
      nextEngine = "neural"
      update({ engine: "neural" })
    } else if (cloudSpeech.available && cloudMatches.length > 0) {
      nextEngine = "cloud"
      update({ engine: "cloud", cloudVoice: cloudMatches[0].id })
      toast.success(
        `Translated to ${languageName(targetLang)} · Cloud HD (${cloudMatches[0].name})`,
      )
    } else {
      const codes = fallbackCodesFor(targetLang)
      const hasLocal = deviceSpeech.voices.some(
        (v) => v.localService && codes.includes(voiceLang(v.lang)),
      )
      const hasOnline = deviceSpeech.voices.some(
        (v) => !v.localService && codes.includes(voiceLang(v.lang)),
      )
      if (!hasLocal && hasOnline && !prefs.allowOnlineVoices) {
        update({ engine: "device", allowOnlineVoices: true })
      } else {
        update({ engine: "device" })
      }
      if (!hasLocal && !hasOnline) {
        toast.info(
          `Translated to ${entry?.name ?? languageName(targetLang)}. Install an OS voice pack to play it aloud.`,
        )
      } else {
        toast.success(`Translated to ${languageName(targetLang)}`)
      }
    }
    close()
    if (autoPlay) setPendingPlay({ text: translated, engine: nextEngine })
  }

  const disabled = isNeural
    ? !sentences.length || text !== counted || nonEnglishDetected
    : isCloud
      ? !sentences.length || text !== counted || cloudSpeech.available === false
      : !lang || !sentences.length || !deviceSpeech.selectedVoice || text !== counted

  const playerBlockedReason =
    isNeural && nonEnglishDetected
      ? `Use Cloud HD / Device for ${langLabel}`
      : isCloud && cloudSpeech.available === false
        ? "Python bridge offline"
        : !isNeural && !isCloud && !!words && !deviceSpeech.selectedVoice
          ? hasOnlineForLang && !prefs.allowOnlineVoices
            ? `Enable online voice for ${langLabel}`
            : `No ${langLabel} voice installed`
          : undefined

  const { seconds, sleep } = useReadingTools(active)
  const { seek, currentSentenceIndex, status, previewing } = active

  useEffect(() => {
    void useSettingsStore.persist.rehydrate()
  }, [])
  useEffect(() => {
    if (!pendingPlay) return
    if (text !== pendingPlay.text || counted !== pendingPlay.text || engine !== pendingPlay.engine) return
    if (!sentences.length) return
    setPendingPlay(null)
    read(true)
    active.play()
  }, [pendingPlay, text, counted, engine, sentences.length, active])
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
    stopAll()
    read(false)
    setUndo(text)
    setText(value)
    count(value)
  }

  function exportTxt() {
    if (!text.trim()) return
    download(new Blob([text], { type: "text/plain;charset=utf-8" }), "VoiceDesk-draft.txt")
    toast.success("Draft downloaded")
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
    if (active.status === "speaking") active.pause()
    else if (active.status === "paused") active.resume()
    else if (active.status === "loading") active.stop()
    else if (!disabled) {
      read(true)
      active.play()
    }
  }, [active, disabled])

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
      if (e.key === "Escape") stopAll()
      else if (e.key === "?") open("Help")
      else if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        toggle()
      } else if (!disabled && e.key === "ArrowLeft") {
        e.preventDefault()
        active.previous()
      } else if (!disabled && e.key === "ArrowRight") {
        e.preventDefault()
        active.next()
      }
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [dialog, disabled, toggle, active, stopAll])

  const previewNeural = (voiceId: string) => {
    deviceSpeech.stop()
    cloudSpeech.stop()
    neuralSpeech.previewVoice(voiceId)
  }

  const previewCloud = (voiceId: string) => {
    deviceSpeech.stop()
    neuralSpeech.stop()
    void cloudSpeech.previewVoice(voiceId)
  }

  const panel = (
    <VoicePanel
      speech={deviceSpeech}
      cloudVoice={cloudSpeech.selectedVoice}
      cloudAvailable={cloudSpeech.available}
      cloudLanguageCount={cloudSpeech.languageCount}
      onPreviewNeural={previewNeural}
      onPreviewCloud={previewCloud}
      open={open}
    >
      <CleanupRow open={open} />
    </VoicePanel>
  )

  const actions: [string, () => void][] = [
    [active.status === "speaking" ? "Pause" : active.status === "paused" ? "Resume" : "Play", toggle],
    ["Translate text…", () => openTranslate()],
    ["Switch to Studio AI (Offline English)", () => update({ engine: "neural" })],
    [`Switch to Cloud HD (${cloudSpeech.languageCount} languages)`, () => update({ engine: "cloud" })],
    ["Switch to Device voices (OS / browser)", () => update({ engine: "device" })],
    ["Studio voices (28 English voices)", () => open("Studio voices")],
    [`Cloud HD voices (${cloudSpeech.voiceCount} voices)`, () => open("Cloud HD voices")],
    ["Languages (Hindi, Konkani, Bengali, Urdu, Nepali, Chinese, Japanese…)", () => open("Languages")],
    ["Device voices & language", () => open("Choose voice")],
    ["Sample passages", () => open("Sample passages")],
    ["Export WAV", () => open("Export WAV")],
    ["Download text (.txt)", exportTxt],
    ["Share or copy", share],
    ["Toggle theme", theme],
    ...PALETTES.map<[string, () => void]>((p) => [`Color theme: ${p.label}`, () => applyPalette(p.id)]),
    ["Open history", () => open("History")],
    ["Open settings", () => open("Settings")],
  ]

  const estMinutes = words ? Math.max(1, Math.ceil(words / 155 / rate)) : 0

  return (
    <>
      <Offline />
      <Toaster theme={resolvedTheme === "light" ? "light" : "dark"} position="top-center" />
      <header>
        <div className="wrap row between">
          <div className="brand">
            <span className="brandMark" aria-hidden>
              <svg viewBox="0 0 40 40" fill="none">
                <path
                  d="M9 18v5m5.5-10v14M20 8v24m5.5-18v12M31 17v6"
                  stroke="currentColor"
                  strokeWidth="3.3"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            VoiceDesk
            <span className="brandTag">Studio</span>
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
            <PalettePicker />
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
          <div className="headingTitle">
            <div className="headingRow">
              <h1>Text to speech</h1>
              <span className="statusPill">
                <span
                  className={"statusDot " + (isCloud && cloudSpeech.available === false ? "offline" : "")}
                  aria-hidden
                />
                {isNeural
                  ? "Studio AI · Offline"
                  : isCloud
                    ? cloudSpeech.available === false
                      ? "Bridge offline"
                      : `Cloud HD · ${cloudSpeech.languageCount} langs`
                    : "Device speech"}
              </span>
            </div>
            <p className="subtitle">
              Warm offline Studio AI voices, {cloudSpeech.voiceCount} Cloud HD voices across{" "}
              {cloudSpeech.languageCount} languages, and instant Translate &amp; Speak.
            </p>
          </div>
          <div className="row tools">
            <button aria-label="Translate" onClick={() => openTranslate()}>
              <Languages />
              <span>Translate</span>
            </button>
            <button aria-label="Languages" onClick={() => open("Languages")}>
              <Globe />
              <span>Languages</span>
            </button>
            <button aria-label="Sample passages" onClick={() => open("Sample passages")}>
              <WandSparkles />
              <span>Samples</span>
            </button>
            <button aria-label="Import file" title={importHelp} onClick={() => open("Import file")}>
              <FileUp />
              <span>Import</span>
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
        {isNeural && neuralSpeech.status === "loading" && neuralSpeech.elapsedSec >= 3 && (
          <button
            className="noticeBanner"
            onClick={() => {
              neuralSpeech.stop()
              update({ engine: "device" })
              deviceSpeech.play()
            }}
          >
            <span>
              <strong>Studio AI</strong> is running locally on your CPU ({neuralSpeech.elapsedSec}s).
              Want zero-wait playback?
            </span>
            <strong>Use Device voice →</strong>
          </button>
        )}
        {isNeural && nonEnglishDetected && (
          <button
            className="noticeBanner"
            onClick={() => activateLanguage(getLanguage(lang), lang, false)}
          >
            <span>
              <strong>{langLabel}</strong> ({detected.script}) detected. Studio AI voices only
              speak English.
            </span>
            <strong>Switch to {langLabel} →</strong>
          </button>
        )}
        {isCloud &&
          !!words &&
          detected.script === "Latin" &&
          cloudSpeech.selectedVoice.lang !== "en" &&
          getLanguage(cloudSpeech.selectedVoice.lang)?.script !== "Latin" && (
            <button
              className="noticeBanner"
              onClick={() => openTranslate(cloudSpeech.selectedVoice.lang)}
            >
              <span>
                Editor text is in English/Latin script, while{" "}
                <strong>{cloudSpeech.selectedVoice.name}</strong> speaks{" "}
                <strong>{languageName(cloudSpeech.selectedVoice.lang)}</strong>.
              </span>
              <strong>Translate to {languageName(cloudSpeech.selectedVoice.lang)} →</strong>
            </button>
          )}
        {!isNeural &&
          !isCloud &&
          !!words &&
          deviceSpeech.status !== "loading-voices" &&
          !deviceSpeech.selectedVoice &&
          (deviceSpeech.voices.length > 0 || !lang) && (
            <button
              className="noticeBanner"
              onClick={() => {
                const cloudMatches = cloudVoicesForLang(lang, cloudSpeech.voices)
                if (cloudSpeech.available && cloudMatches.length > 0) {
                  update({ engine: "cloud", cloudVoice: cloudMatches[0].id })
                  toast.info(`Switched to Cloud HD (${cloudMatches[0].name}) for ${langLabel}`)
                } else if (hasOnlineForLang && !prefs.allowOnlineVoices) {
                  update({ allowOnlineVoices: true })
                  toast.info(
                    `Enabled online browser voice for ${langLabel} (toggle off anytime in Voice Studio).`,
                  )
                } else {
                  open("Languages")
                }
              }}
            >
              <span>
                {!lang
                  ? "Unknown script. Choose a language to read."
                  : cloudSpeech.available && cloudVoicesForLang(lang, cloudSpeech.voices).length > 0
                    ? `${langLabel} neural voice is ready via Cloud HD!`
                    : hasOnlineForLang && !prefs.allowOnlineVoices
                      ? `${langLabel} voice is available via browser online voice.`
                      : `No ${langLabel} voice in this browser. Start the Python Cloud HD bridge or install an OS language pack.`}
              </span>
              <strong>
                {cloudSpeech.available && cloudVoicesForLang(lang, cloudSpeech.voices).length > 0
                  ? `Use Cloud HD →`
                  : hasOnlineForLang && !prefs.allowOnlineVoices
                    ? `Enable ${langLabel} →`
                    : hasLocalForLang
                      ? "Choose voice →"
                      : "Languages →"}
              </strong>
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
              <div className="row">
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
                {!!words && (
                  <button
                    type="button"
                    className="langChip"
                    title="Detected language — click to open Languages"
                    onClick={() => open("Languages")}
                  >
                    <Globe />
                    {langLabel}
                  </button>
                )}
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
                        active.speakFromCharIndex(area.current?.selectionStart ?? 0)
                        read(true)
                      }}
                    >
                      <ScanText />
                    </IconButton>
                  </>
                )}
                <IconButton label="Download text (.txt)" disabled={!text} onClick={exportTxt}>
                  <FileDown />
                </IconButton>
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
                currentSentenceIndex={active.currentSentenceIndex}
                currentWordRange={isNeural || isCloud ? null : deviceSpeech.currentWordRange}
                play={(i) => {
                  if (disabled) open(isNeural ? "Studio voices" : isCloud ? "Languages" : "Choose voice")
                  else active.speakFromSentence(i)
                }}
              />
            ) : (
              <textarea
                readOnly={!loaded}
                aria-label="Text to read"
                ref={area}
                spellCheck={false}
                placeholder="Type, paste, or drop a TXT, MD, PDF, or DOCX file here…"
                value={text}
                onChange={(e) => {
                  if (active.status === "speaking" || active.status === "paused" || active.status === "loading")
                    stopAll()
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
              <span>{counted.length.toLocaleString("en-US")} chars</span>
              <b /> <span>{words} words</span>
              <b />
              <span>{sentences.length} sentences</span>
              <span className="estimate">
                <Timer />~{estMinutes} min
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
            Shortcuts &amp; help
          </button>
        </div>
      </main>
      <Player
        s={active}
        engine={engine}
        voiceLabel={activeVoiceLabel}
        total={sentences.length}
        disabled={disabled}
        blockedReason={playerBlockedReason}
        toggle={toggle}
      >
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
          {dialog === "Export WAV" && <WavExport text={text} stop={stopAll} />}
          {dialog === "Translate" && (
            <TranslateDialog
              text={text}
              initialTarget={translateTarget}
              cloudVoices={cloudSpeech.voices}
              cloudAvailable={cloudSpeech.available}
              onApply={applyTranslation}
            />
          )}
          {dialog === "Languages" && (
            <LanguagePicker
              voices={deviceSpeech.voices}
              cloudVoices={cloudSpeech.voices}
              cloudAvailable={cloudSpeech.available}
              currentLang={lang}
              onSelectLanguage={(entry) => {
                activateLanguage(entry, entry.code, false)
                close()
              }}
              onLoadSample={(entry) => {
                activateLanguage(entry, entry.code, true)
                close()
              }}
              onTranslate={(entry) => openTranslate(entry.code)}
            />
          )}
          {dialog === "Cloud HD voices" && (
            <CloudVoicePicker
              voices={cloudSpeech.voices}
              cloudAvailable={cloudSpeech.available}
              onSelect={(voiceId) => {
                stopAll()
                update({ cloudVoice: voiceId, engine: "cloud" })
                close()
              }}
              onPreview={previewCloud}
            />
          )}
          {dialog === "Studio voices" && (
            <StudioVoicePicker
              onPreview={previewNeural}
              busyVoiceId={
                neuralSpeech.status === "loading" ? neuralSpeech.previewVoiceId : null
              }
              onSelect={() => {
                stopAll()
                close()
              }}
            />
          )}
          {dialog === "Sample passages" && (
            <>
              <p>Pick a passage to compare voice warmth, pacing, and smoothness.</p>
              {SAMPLES.map((item) => (
                <button
                  key={item.label}
                  className="sampleCard"
                  onClick={() => {
                    const matched = LANGUAGES.find((l) =>
                      item.label.toLowerCase().startsWith(l.name.toLowerCase()),
                    )
                    if (matched && !matched.studioAi) {
                      replace(item.text)
                      activateLanguage(matched, matched.code, false)
                    } else {
                      replace(item.text)
                      choose("")
                      update({ engine: "neural" })
                    }
                    close()
                  }}
                >
                  <strong>{item.label}</strong>
                  <small>{item.text}</small>
                </button>
              ))}
            </>
          )}
          {dialog === "Voice settings" && panel}
          {dialog === "Choose voice" && (
            <>
              <label>
                Reading language
                <select
                  value={override}
                  onChange={(e) => {
                    deviceSpeech.stop()
                    choose(e.target.value)
                  }}
                >
                  <option value="">
                    Suggested · {detected.script} (
                    {detected.suggestedLang ? languageName(detected.suggestedLang) : "choose"})
                  </option>
                  {LANGUAGES.map((entry) => (
                    <option key={entry.code} value={entry.code}>
                      {entry.name} · {entry.nativeName}
                    </option>
                  ))}
                  {Array.from(
                    new Set(
                      deviceSpeech.voices
                        .filter((v) => v.localService || prefs.allowOnlineVoices)
                        .map((v) => voiceLang(v.lang))
                        .filter((code) => !LANGUAGES.some((entry) => entry.code === code)),
                    ),
                  ).map((code) => (
                    <option key={code} value={code}>
                      {languageName(code)} ({code})
                    </option>
                  ))}
                </select>
              </label>
              <p>Scripts can represent several languages. Check the suggestion for mixed text.</p>
              <VoiceList speech={deviceSpeech} close={close} lang={lang} />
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
                      (label === "Play" && disabled) ||
                      ((label === "Export WAV" || label === "Download text (.txt)") && !text.trim())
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
              speech={deviceSpeech}
              open={open}
              clear={() => {
                setUndo(null)
                read(false)
                stopAll()
                sleep(0)
              }}
            />
          )}
          {dialog === "History" && (
            <History
              lib={lib}
              close={() => {
                read(false)
                stopAll()
                close()
              }}
            />
          )}
          {dialog === "Sleep timer" && (
            <>
              <p>
                Fade gently during the final minute and stop reading automatically when time runs
                out.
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
                <strong>Studio AI</strong> plays smooth neural Kokoro voices directly in your
                browser (7 English voices bundled offline, 21 more cached on demand). Toggle{" "}
                <strong>Smooth joins &amp; leveling</strong> and <strong>Studio warmth EQ</strong>{" "}
                for natural, podcast-style sound.
              </p>
              <p>
                <strong>Cloud HD</strong> unlocks {cloudSpeech.voiceCount} neural voices across{" "}
                {cloudSpeech.languageCount} languages via your local Python bridge (requires{" "}
                <code>python -m voicedesk_tools serve</code>). Use <strong>Translate</strong> to
                convert drafts into Hindi, Konkani, Bengali, Urdu, Chinese, Japanese, French, and
                more before reading aloud.
              </p>
              <p>
                <strong>Device</strong> uses installed local OS voices for all languages (Hindi,
                Kannada, Tamil, Telugu, Japanese, Arabic, etc.) without loading the neural model.
              </p>
              <p>
                Use Ctrl or ⌘ + K for commands. Outside the editor, Space plays or pauses, Esc
                stops, Left/Right skip sentences, and ? opens help.
              </p>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
