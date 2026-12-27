"""Verify the full release or restore missing pinned Kokoro files with Python 3.
No package install scripts or third-party Python modules are needed.
Only writes missing, fixed filenames. Existing mismatches stop the operation.
"""
import base64
import hashlib
import io
import json
from pathlib import Path
import tarfile
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
hashes = json.loads((ROOT / "scripts/assets.json").read_text(encoding="utf-8"))
registry = "https://registry.npmjs.org/"
hub = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/"
ort = "1.22.0-dev.20250409-89f8206ba4"
packages = [
    ("kokoro-js", "1.2.1",
     "oq0HZJWis3t8lERkMJh84WLU86dpYD0EuBPtqYnLlQzyFP1OkyBRDcweAqCfhNOpltyN9j/azp1H6uuC47gShw==",
     {"dist/kokoro.web.js": "engine.mjs",
      "LICENSE": "LICENSE-kokoro.txt",
      **{f"voices/{v}.bin": f"{v}.bin" for v in (
          "af_heart", "af_bella", "af_nicole",
          "am_michael", "am_fenrir", "bf_emma", "bm_george"
      )}}),
    ("onnxruntime-web", ort,
     "0uS76OPgH0hWCPrFKlL8kYVV7ckM7t/36HfbgoFw6Nd0CZVVbQC4PkrR8mBX8LtNUFZO25IQBqV2Hx2ho3FlbQ==",
     {"dist/ort-wasm-simd-threaded.jsep." + ext: "ort-wasm-simd-threaded.jsep." + ext
      for ext in ("wasm", "mjs")})
]


def fetch(url):
    print("Downloading", url)
    with urlopen(url, timeout=180) as response:
        return response.read()


def check(name, data):
    if hashlib.sha256(data).hexdigest() != hashes[name]:
        raise ValueError("Unexpected content in " + name)


def save(name, data):
    check(name, data)
    path = ROOT / name
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as out:
        out.write(data)


def main():
    for name in hashes:
        if (ROOT / name).exists():
            check(name, (ROOT / name).read_bytes())
    for package, version, integrity, assets in packages:
        missing = {key: "runtime/kokoro/" + name for key, name in assets.items()
                   if not (ROOT / "runtime/kokoro" / name).exists()}
        if not missing:
            continue
        payload = fetch(f"{registry}{package}/-/{package}-{version}.tgz")
        if hashlib.sha512(payload).digest() != base64.b64decode(integrity):
            raise ValueError("Unexpected npm archive for " + package)
        with tarfile.open(fileobj=io.BytesIO(payload), mode="r:gz") as archive:
            for member, name in missing.items():
                item = archive.getmember("package/" + member)
                if not item.isfile():
                    raise ValueError("Unexpected tar entry")
                save(name, archive.extractfile(item).read())
    license_name = "runtime/kokoro/LICENSE-onnxruntime.txt"
    if not (ROOT / license_name).exists():
        save(license_name, fetch("https://raw.githubusercontent.com/microsoft/onnxruntime/"
                                 "89f8206ba4f1c22c39e0297fb55272e8ce8cd7d0/LICENSE"))
    prefix = "public/kokoro-model/"
    for name in hashes:
        if name.startswith(prefix) and not (ROOT / name).exists():
            save(name, fetch(hub + name[len(prefix):]))
    print("Verified", len(hashes), "Kokoro runtime and model files")


if __name__ == "__main__":
    main()
