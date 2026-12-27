"""Optional acceptance check against a production server with the model present.
Requires Python Playwright and Chromium. No input text leaves the machine.
Run python tests/browser_export.py http://localhost:3000 /path/to/chromium sample.wav
"""
from array import array
from pathlib import Path
import sys
import wave
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def inspect(path):
    with wave.open(str(path), "rb") as audio:
        assert audio.getnchannels() == 1 and audio.getsampwidth() == 2
        assert audio.getframerate() == 24000
        samples = array("h", audio.readframes(audio.getnframes()))
        if sys.byteorder != "little":
            samples.byteswap()
        assert max(samples) > 500 and min(samples) < -500
        print("WAV", audio.getparams(), "seconds", len(samples) / 24000,
              "peak", max(map(abs, samples)))


def main(url, chromium, output):
    with sync_playwright() as toolkit:
        browser = toolkit.chromium.launch(executable_path=chromium)
        context = browser.new_context(accept_downloads=True)
        page = context.new_page()
        page.set_default_timeout(15000)
        requests = []
        context.on("request", lambda req: requests.append(req.url))
        page.on("pageerror", lambda error: print("Page error", error))
        page.goto(url)
        page.wait_for_function("navigator.serviceWorker.controller !== null")

        def button(name):
            return page.get_by_role("button", name=name, exact=True).first

        def export(offline):
            area = page.locator("textarea:not([readonly])")
            area.fill("Offline reading." if offline else
                      "Welcome to VoiceDesk. You can save your words as an audio file, right on your device.")
            button("Export WAV").click()
            if not offline:
                button("Generate WAV").click()
                button("Cancel export").click()
                print("Cancellation returned to form")
            button("Generate WAV").click()
            page.locator(".wavDialog a[download], .wavDialog [role=alert]").wait_for(timeout=180000)
            assert page.locator(".wavDialog a[download]").count(), page.locator(".wavDialog").inner_text()
            with page.expect_download() as download:
                page.get_by_text("Download WAV", exact=True).click()
            path = output.with_name("offline-" + output.name) if offline else output
            download.value.save_as(str(path))
            inspect(path)
            page.locator("audio").evaluate("a=>a.play()")
            page.wait_for_function('document.querySelector("meter").value > 0')
            print("Audio preview and live meter passed", "offline" if offline else "online")
            page.keyboard.press("Escape")

        export(False)
        context.set_offline(True)
        page.reload()
        export(True)
        external = [u for u in requests if urlsplit(u).scheme in ("http", "https")
                    and urlsplit(u).netloc != urlsplit(url).netloc]
        assert not external, external
        print("External requests", len(external))
        browser.close()


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], Path(sys.argv[3]))
