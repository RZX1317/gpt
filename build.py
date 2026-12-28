"""Bundle the local styles and classic scripts in document order."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent


def inline(match):
    path = ROOT / match.group(1)
    tag = "script" if path.suffix == ".js" else "style"
    source = path.read_text(encoding="utf-8")
    if f"</{tag}" in source.lower():
        raise ValueError(f"Unexpected closing tag in {path}")
    return f"<{tag}>\n{source}</{tag}>"


if __name__ == "__main__":
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = re.sub(r'<link rel="stylesheet" href="(styles/[^"]+)"\s*/?>', inline, html)
    html = re.sub(r'<script src="(src/[^"]+)"></script>', inline, html)
    output = ROOT / "dist" / "Overlay.html"
    output.parent.mkdir(exist_ok=True)
    output.write_text(html, encoding="utf-8")
    print(output)
