"""Build a portable, single-file copy from the editable local assets."""
from pathlib import Path
import base64
import mimetypes
import re
import sys

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "index.html"
ASSET_MEDIA_TYPES = {".webp": "image/webp", ".woff2": "font/woff2"}

def read_text(path):
    return path.read_text(encoding="utf-8-sig")

def inline_stylesheet(match):
    path = (ROOT / match["path"]).resolve()

    def inline_asset(asset):
        name = asset["name"].strip("'\u0022")
        if name.startswith("data:"):
            return asset[0]
        local = path.parent / name
        if not local.is_file():
            raise ValueError(f"Missing local stylesheet asset: {local}")
        media = ASSET_MEDIA_TYPES.get(local.suffix.lower()) or mimetypes.guess_type(local.name)[0] or "application/octet-stream"
        data = base64.b64encode(local.read_bytes()).decode("ascii")
        return f'url("data:{media};base64,{data}")'

    css = re.sub(r'url\((?P<name>[^)]+)\)', inline_asset, read_text(path))
    return f'<style data-source="{match["path"]}">\n{css}\n</style>'

def inline_script(match):
    script = read_text(ROOT / match["path"])
    safe_script = script.replace("</script", "<\\/script")
    return f'<script data-source="{match["path"]}">\n{safe_script}\n</script>'

def build(destination):
    result = re.sub(r'<link rel="stylesheet" href="(?P<path>[^"]+)">', inline_stylesheet, read_text(SOURCE))
    result = re.sub(r'<script src="(?P<path>[^"]+)"></script>', inline_script, result)
    destination.write_text(result, encoding="utf-8", newline="\n")
    print(f"{destination.resolve()} · {destination.stat().st_size:,} bytes")

if __name__ == "__main__":
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "audit-offline.html"
    build(output)
