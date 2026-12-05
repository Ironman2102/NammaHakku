"""A7 - generate the fixed Kannada RTI guided-screen audio once (Sarvam TTS) -> frontend/public/audio/rti/.

Usage: cd backend && python scripts/gen_audio.py      (skips files that already exist; <= 12 Sarvam calls)
Writes <key>.mp3 per line (WAV converted with ffmpeg if available, else .wav) + manifest.json {files:{key: url}, text:{key: kannada}}.
"""
import base64
import json
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT.parent / "frontend" / "public" / "audio" / "rti"

LINES = {  # exact lines from the playbook §8 (hand-written Kannada, not LLM)
    "print": "ನಿಮ್ಮ ಪತ್ರ ಸಿದ್ಧವಾಗಿದೆ. ಹತ್ತಿರದ ಅಂಗಡಿಯಲ್ಲಿ ಇದನ್ನು ಪ್ರಿಂಟ್ ಮಾಡಿಸಿ.",
    "sign": "ಪತ್ರದ ಕೆಳಗೆ ಗುರುತು ಮಾಡಿದ ಜಾಗದಲ್ಲಿ ಸಹಿ ಮಾಡಿ, ಅಥವಾ ಹೆಬ್ಬೆರಳಿನ ಗುರುತು ಹಾಕಿ.",
    "fee_bpl": "ನಿಮಗೆ ಯಾವುದೇ ಶುಲ್ಕ ಇಲ್ಲ. ನಿಮ್ಮ BPL ರೇಷನ್ ಕಾರ್ಡ್‌ನ ಒಂದು ಜೆರಾಕ್ಸ್ ಪ್ರತಿ ಪತ್ರಕ್ಕೆ ಲಗತ್ತಿಸಿ.",
    "fee_cash": "ಕಚೇರಿಯಲ್ಲಿ ಹತ್ತು ರೂಪಾಯಿ ಕೊಡಿ, ಮತ್ತು ರಸೀದಿ ಕೇಳಿ ಪಡೆಯಿರಿ.",
    "fee_post": "ಅಂಚೆ ಕಚೇರಿಯಲ್ಲಿ ಹತ್ತು ರೂಪಾಯಿಯ 'ಪೋಸ್ಟಲ್ ಆರ್ಡರ್' ಖರೀದಿಸಿ, ಪತ್ರದ ಜೊತೆ ಇಡಿ. ನಗದು ಹಣವನ್ನು ಲಕೋಟೆಯಲ್ಲಿ ಇಡಬೇಡಿ.",
    "office": "ಈ ಪತ್ರವನ್ನು ಈ ಕಚೇರಿಗೆ ತೆಗೆದುಕೊಂಡು ಹೋಗಿ. ಅಲ್ಲಿ 'ಮಾಹಿತಿ ಅಧಿಕಾರಿ'ಗೆ ಕೊಡಿ. ನಿಮ್ಮ ಪ್ರತಿಯ ಮೇಲೆ ಸೀಲ್ ಮತ್ತು ದಿನಾಂಕ ಹಾಕಿಸಿಕೊಳ್ಳಿ. ಅದನ್ನು ಜೋಪಾನವಾಗಿ ಇಟ್ಟುಕೊಳ್ಳಿ.",
    "post": "ಈ ವಿಳಾಸವನ್ನು ಲಕೋಟೆಯ ಮೇಲೆ ಅಂಟಿಸಿ. ಅಂಚೆ ಕಚೇರಿಗೆ ಹೋಗಿ 'ಸ್ಪೀಡ್ ಪೋಸ್ಟ್' ಮಾಡಿಸಿ. ಅವರು ಕೊಡುವ ರಸೀದಿಯನ್ನು ಜೋಪಾನವಾಗಿ ಇಟ್ಟುಕೊಳ್ಳಿ.",
    "sent": "ಪತ್ರ ಕಳುಹಿಸಿದ ನಂತರ ಈ ಬಟನ್ ಒತ್ತಿ. ಮೂವತ್ತು ದಿನಗಳಲ್ಲಿ ಉತ್ತರ ಬರಬೇಕು. ನಾವು ನಿಮಗೆ ನೆನಪಿಸುತ್ತೇವೆ.",
    "day30": "ಮೂವತ್ತು ದಿನ ಆಯಿತು. ಉತ್ತರ ಬಂದಿದೆಯೇ?",
}
MAX_CALLS = 12


def key() -> str:
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if line.strip().startswith("SARVAM_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    sys.exit("SARVAM_API_KEY missing in backend/.env")


def tts(text: str, k: str) -> bytes:
    body = {"text": text, "target_language_code": "kn-IN"}
    req = urllib.request.Request("https://api.sarvam.ai/text-to-speech", json.dumps(body, ensure_ascii=False).encode("utf-8"),
                                 {"api-subscription-key": k, "Content-Type": "application/json; charset=utf-8"})
    return base64.b64decode(json.load(urllib.request.urlopen(req, timeout=90))["audios"][0])


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    k, calls, manifest = None, 0, {}
    for name, text in LINES.items():
        mp3, f = OUT / f"{name}.mp3", OUT / f"{name}.wav"
        if mp3.exists() and mp3.stat().st_size > 1000:
            f = mp3
        if not (f.exists() and f.stat().st_size > 1000):
            if calls >= MAX_CALLS:
                print("call budget reached, stopping"); break
            k = k or key()
            calls += 1
            try:
                f.write_bytes(tts(text, k))
                print(f"wrote {f.name} ({f.stat().st_size // 1024} KB)")
            except Exception as e:  # noqa: BLE001
                print(f"FAILED {name}: {type(e).__name__} {getattr(e, 'code', '')}")
                continue
        else:
            print(f"skip {f.name} (exists)")
        if f.suffix == ".wav" and shutil.which("ffmpeg"):
            r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(f), "-ac", "1", "-b:a", "48k", str(mp3)])
            if r.returncode == 0 and mp3.exists():
                f.unlink()
                f = mp3
        manifest[name] = f"/audio/rti/{f.name}"
    (OUT / "manifest.json").write_text(json.dumps({"files": manifest, "text": LINES}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"manifest.json written; {calls} Sarvam calls")


if __name__ == "__main__":
    main()
