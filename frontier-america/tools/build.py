"""Bundle the game into one self-contained HTML file.

    python3 tools/build.py out.html            # full standalone document
    python3 tools/build.py out.html --fragment  # body-only fragment (for hosts that add their own <html>/<head>)
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def build(fragment: bool) -> str:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>\n{css}</style>")

    def inline_script(m: re.Match) -> str:
        src = (ROOT / m.group(1)).read_text(encoding="utf-8")
        return f"<script>\n{src.replace('</script', '<\\/script')}</script>"

    html = re.sub(r'<script src="(js/[\w.]+)"></script>', inline_script, html)
    if fragment:
        html = re.sub(r"<!doctype html>\s*", "", html, flags=re.I)
        html = re.sub(r"</?(html|body)[^>]*>\s*", "", html)
        html = re.sub(r"</?head>\s*", "", html)
        html = re.sub(r'<meta (charset|name="viewport")[^>]*>\s*', "", html)
    return html


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "frontier-america.html")
    out.write_text(build("--fragment" in sys.argv), encoding="utf-8")
    print(f"wrote {out} ({out.stat().st_size // 1024} KB)")
