"""Offline dark-mode Tkinter desktop companion for VoiceDesk."""

from __future__ import annotations

import json
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox, scrolledtext, ttk

from .backup_validator import load_and_validate_backup, load_and_validate_dictionary
from .dsp_effects import ascii_waveform, enhance_wav
from .readability import analyze_readability, format_readability_markdown
from .srt_tools import PACING_PAUSES_MS, build_cues, to_lrc, to_srt, to_vtt, write_subtitles
from .wav_tools import analyze_wav

BG = "#0d1117"
CARD = "#161b22"
TEXT = "#e6edf3"
MUTED = "#8b949e"
ACCENT = "#63e6be"


def launch_gui() -> None:
    """Launch the standalone VoiceDesk Python Studio Companion window."""
    root = tk.Tk()
    root.title("VoiceDesk · Python Studio Companion")
    root.geometry("920x660")
    root.configure(bg=BG)

    style = ttk.Style(root)
    try:
        style.theme_use("clam")
    except tk.TclError:
        pass
    style.configure("TFrame", background=BG)
    style.configure("Card.TFrame", background=CARD)
    style.configure("TLabel", background=BG, foreground=TEXT, font=("Segoe UI", 10))
    style.configure("Title.TLabel", background=BG, foreground=ACCENT, font=("Segoe UI", 15, "bold"))
    style.configure("TNotebook", background=BG, borderwidth=0)
    style.configure("TNotebook.Tab", background=CARD, foreground=MUTED, padding=(14, 7))
    style.map("TNotebook.Tab", background=[("selected", "#1f2b28")], foreground=[("selected", ACCENT)])
    style.configure("TButton", background="#21262d", foreground=TEXT, padding=(10, 6))
    style.map("TButton", background=[("active", "#2f3943")])

    header = ttk.Frame(root, padding=(16, 12))
    header.pack(fill="x")
    ttk.Label(header, text="VoiceDesk Python Companion", style="Title.TLabel").pack(side="left")
    ttk.Label(header, text="100% offline · zero pip dependencies", foreground=MUTED).pack(side="right")

    notebook = ttk.Notebook(root)
    notebook.pack(fill="both", expand=True, padx=14, pady=(0, 14))

    # Tab 1: Readability & Speech Lint
    tab_text = ttk.Frame(notebook, padding=12)
    notebook.add(tab_text, text="Readability & Lint")

    text_input = scrolledtext.ScrolledText(
        tab_text, height=12, wrap="word", bg=CARD, fg=TEXT, insertbackground=ACCENT, font=("Segoe UI", 10)
    )
    text_input.pack(fill="both", expand=True)
    text_input.insert(
        "1.0",
        "Welcome to VoiceDesk Studio. Paste any English or multilingual draft here to inspect readability, pacing, and speech warnings.",
    )

    text_actions = ttk.Frame(tab_text, padding=(0, 8))
    text_actions.pack(fill="x")

    text_out = scrolledtext.ScrolledText(
        tab_text, height=10, wrap="word", bg="#0b0f14", fg=ACCENT, font=("Consolas", 9)
    )
    text_out.pack(fill="both", expand=True)

    def load_text_file() -> None:
        path = filedialog.askopenfilename(filetypes=[("Text & Markdown", "*.txt *.md"), ("All files", "*.*")])
        if not path:
            return
        try:
            content = Path(path).read_text(encoding="utf-8")
            text_input.delete("1.0", "end")
            text_input.insert("1.0", content)
        except Exception as exc:
            messagebox.showerror("Load failed", str(exc))

    def run_readability() -> None:
        content = text_input.get("1.0", "end").strip()
        report = analyze_readability(content)
        text_out.delete("1.0", "end")
        text_out.insert("1.0", format_readability_markdown(report))

    ttk.Button(text_actions, text="Load TXT/MD", command=load_text_file).pack(side="left", padx=(0, 8))
    ttk.Button(text_actions, text="Analyze Draft", command=run_readability).pack(side="left")

    # Tab 2: Subtitles (SRT / VTT / LRC)
    tab_subs = ttk.Frame(notebook, padding=12)
    notebook.add(tab_subs, text="Subtitles (SRT/VTT)")

    subs_controls = ttk.Frame(tab_subs, padding=(0, 0, 0, 8))
    subs_controls.pack(fill="x")
    fmt_var = tk.StringVar(value="srt")
    pacing_var = tk.StringVar(value="natural")
    dur_var = tk.StringVar(value="")

    ttk.Label(subs_controls, text="Format:").pack(side="left")
    ttk.Combobox(subs_controls, textvariable=fmt_var, values=("srt", "vtt", "lrc"), width=6, state="readonly").pack(side="left", padx=(4, 12))
    ttk.Label(subs_controls, text="Pacing:").pack(side="left")
    ttk.Combobox(subs_controls, textvariable=pacing_var, values=tuple(PACING_PAUSES_MS.keys()), width=11, state="readonly").pack(side="left", padx=(4, 12))
    ttk.Label(subs_controls, text="Exact WAV sec (optional):").pack(side="left")
    ttk.Entry(subs_controls, textvariable=dur_var, width=8).pack(side="left", padx=(4, 12))

    subs_preview = scrolledtext.ScrolledText(
        tab_subs, wrap="word", bg="#0b0f14", fg=TEXT, font=("Consolas", 9)
    )
    subs_preview.pack(fill="both", expand=True)

    def _parse_duration_ms() -> int | None:
        raw = dur_var.get().strip()
        if not raw:
            return None
        val = float(raw)
        if val <= 0:
            raise ValueError("Duration must be greater than zero.")
        return int(round(val * 1000.0))

    def preview_subs() -> None:
        try:
            content = text_input.get("1.0", "end").strip()
            cues = build_cues(content, pacing=pacing_var.get(), total_duration_ms=_parse_duration_ms())
            fmt = fmt_var.get()
            rendered = to_srt(cues) if fmt == "srt" else to_vtt(cues) if fmt == "vtt" else to_lrc(cues)
            subs_preview.delete("1.0", "end")
            subs_preview.insert("1.0", rendered)
        except Exception as exc:
            messagebox.showerror("Subtitle error", str(exc))

    def save_subs() -> None:
        fmt = fmt_var.get()
        dest = filedialog.asksaveasfilename(defaultextension=f".{fmt}", filetypes=[(fmt.upper(), f"*.{fmt}")])
        if not dest:
            return
        try:
            content = text_input.get("1.0", "end").strip()
            count = write_subtitles(content, dest, fmt=fmt, pacing=pacing_var.get(), total_duration_ms=_parse_duration_ms())
            messagebox.showinfo("Saved", f"Wrote {count} cues to {dest}")
        except Exception as exc:
            messagebox.showerror("Save error", str(exc))

    ttk.Button(subs_controls, text="Preview", command=preview_subs).pack(side="left", padx=(0, 6))
    ttk.Button(subs_controls, text="Save File", command=save_subs).pack(side="left")

    # Tab 3: WAV Inspector & Mastering
    tab_wav = ttk.Frame(notebook, padding=12)
    notebook.add(tab_wav, text="WAV Mastering")

    wav_row = ttk.Frame(tab_wav, padding=(0, 0, 0, 8))
    wav_row.pack(fill="x")
    wav_path_var = tk.StringVar(value="")
    warmth_var = tk.BooleanVar(value=True)
    gate_var = tk.BooleanVar(value=False)

    wav_out = scrolledtext.ScrolledText(tab_wav, wrap="word", bg="#0b0f14", fg=ACCENT, font=("Consolas", 10))
    wav_out.pack(fill="both", expand=True)

    def inspect_wav() -> None:
        path = filedialog.askopenfilename(filetypes=[("WAV audio", "*.wav")])
        if not path:
            return
        try:
            wav_path_var.set(path)
            report = analyze_wav(path)
            wave_bar = ascii_waveform(path, width=60)
            wav_out.delete("1.0", "end")
            wav_out.insert(
                "1.0",
                f"File: {report.path}\n"
                f"Format: {report.sample_rate} Hz · {report.sample_width * 8}-bit mono · {report.duration_seconds}s\n"
                f"Peak: {report.peak_sample} ({report.peak_dbfs} dBFS) · RMS: {report.rms_dbfs} dBFS · Clipped: {report.clipped_samples}\n"
                f"Silence: {report.leading_silence_ms} ms lead · {report.trailing_silence_ms} ms trail\n\n"
                f"Waveform:\n{wave_bar}\n",
            )
        except Exception as exc:
            messagebox.showerror("WAV error", str(exc))

    def master_selected() -> None:
        src = wav_path_var.get()
        if not src:
            messagebox.showinfo("Select WAV", "Inspect a source WAV file first.")
            return
        dest = filedialog.asksaveasfilename(defaultextension=".wav", filetypes=[("WAV audio", "*.wav")])
        if not dest:
            return
        try:
            report = enhance_wav(src, dest, warmth=warmth_var.get(), gate=gate_var.get())
            messagebox.showinfo("Mastered", f"Saved mastered WAV ({report.duration_seconds}s, {report.peak_dbfs} dBFS)")
        except Exception as exc:
            messagebox.showerror("Mastering error", str(exc))

    ttk.Button(wav_row, text="Inspect WAV", command=inspect_wav).pack(side="left", padx=(0, 8))
    ttk.Checkbutton(wav_row, text="Warmth EQ", variable=warmth_var).pack(side="left", padx=(0, 8))
    ttk.Checkbutton(wav_row, text="Soft noise gate", variable=gate_var).pack(side="left", padx=(0, 8))
    ttk.Button(wav_row, text="Save Mastered WAV", command=master_selected).pack(side="left")

    # Tab 4: Backup & Dictionary Validator
    tab_val = ttk.Frame(notebook, padding=12)
    notebook.add(tab_val, text="Backup Validator")

    val_row = ttk.Frame(tab_val, padding=(0, 0, 0, 8))
    val_row.pack(fill="x")
    val_out = scrolledtext.ScrolledText(tab_val, wrap="word", bg="#0b0f14", fg=TEXT, font=("Consolas", 10))
    val_out.pack(fill="both", expand=True)

    def run_val(kind: str) -> None:
        path = filedialog.askopenfilename(filetypes=[("JSON files", "*.json")])
        if not path:
            return
        try:
            res = load_and_validate_backup(path) if kind == "backup" else load_and_validate_dictionary(path)
            status = "VALID" if res.valid else "INVALID"
            val_out.delete("1.0", "end")
            val_out.insert(
                "1.0",
                f"Status: {status}\nFile: {path}\n\nSummary:\n{json.dumps(res.summary, indent=2)}\n\n"
                + ("Errors:\n" + "\n".join(f"- {e}" for e in res.errors) if res.errors else "No errors found."),
            )
        except Exception as exc:
            messagebox.showerror("Validation error", str(exc))

    ttk.Button(val_row, text="Validate Backup JSON", command=lambda: run_val("backup")).pack(side="left", padx=(0, 8))
    ttk.Button(val_row, text="Validate Dictionary JSON", command=lambda: run_val("dict")).pack(side="left")

    root.mainloop()
