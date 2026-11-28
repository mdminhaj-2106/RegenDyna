"""Join reports/report/*.md into reports/final_report.md, render HTML, and print a PDF.

    python scripts/build_report.py            # md + html (+ pdf if Chrome/Edge is found)

Sections are separate files so two authors never edit the same file. Numbers in them come from
reports/tables/*.csv (check with scripts/check_report_numbers.py). Needs `pip install markdown`.
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC, OUT = ROOT / "reports" / "report", ROOT / "reports"

CSS = """
@page { size: A4; margin: 18mm 16mm 18mm 16mm; }
body { font-family: Georgia, 'Times New Roman', serif; font-size: 10.5pt; line-height: 1.45; color: #111; max-width: 820px; margin: auto; }
h1 { font-size: 17pt; margin: 1.4em 0 .4em; border-bottom: 1.5px solid #222; padding-bottom: 3px; page-break-after: avoid; }
h2 { font-size: 12.5pt; margin: 1.1em 0 .3em; page-break-after: avoid; }
h1.title { font-size: 22pt; border: 0; text-align: center; margin-top: 0; }
p.subtitle { text-align: center; font-size: 12pt; margin-top: -6px; color: #333; }
table { border-collapse: collapse; margin: .6em 0 1em; font-size: 9.2pt; width: 100%; page-break-inside: avoid; }
th, td { border-bottom: .6px solid #999; padding: 3px 6px; text-align: left; vertical-align: top; }
th { border-bottom: 1.2px solid #222; }
pre, code { font-family: Consolas, 'Courier New', monospace; font-size: 9pt; }
pre { background: #f4f4f4; padding: 8px 10px; border-left: 3px solid #999; white-space: pre-wrap; page-break-inside: avoid; }
img { max-width: 100%; display: block; margin: .6em auto; page-break-inside: avoid; }
figcaption, .caption { font-size: 9pt; color: #444; text-align: center; }
"""


def front_matter(text):
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m:
        return {}, text
    meta = dict(re.findall(r'^(\w+):\s*"?(.*?)"?\s*$', m.group(1), re.M))
    return meta, text[m.end():]


def main():
    parts = sorted(SRC.glob("[0-9][0-9]_*.md"))
    if not parts:
        sys.exit("no sections in reports/report/")
    meta, first = front_matter(parts[0].read_text(encoding="utf-8"))
    body = [first] + [p.read_text(encoding="utf-8") for p in parts[1:]]
    head = f"# {meta.get('title', 'Report')}\n\n_{meta.get('subtitle', '')}_ · {meta.get('date', '')}\n\n"
    md = head + "\n\n".join(b.strip() for b in body) + "\n"
    # figures live in reports/figures; sections reference ../figures/, the joined file sits in reports/
    md = md.replace("](../figures/", "](figures/")
    (OUT / "final_report.md").write_text(md, encoding="utf-8")
    print("wrote reports/final_report.md from", [p.name for p in parts])

    try:
        import markdown
    except ImportError:
        sys.exit("pip install markdown  (needed for the HTML/PDF render)")
    # Python-Markdown needs a blank line before a list that follows a paragraph (GitHub does not).
    md = re.sub(r"(?m)^(?!\s*(?:[-*+] |\d+\. |\||#|>|$))(.+)\n(?=\s*(?:[-*+] |\d+\. ))", r"\1\n\n", md)
    html_body = markdown.markdown(md, extensions=["tables", "fenced_code", "sane_lists"])
    html_body = html_body.replace("<h1>", '<h1 class="title">', 1)
    html = f'<!doctype html><html><head><meta charset="utf-8"><title>{meta.get("title", "Report")}</title><style>{CSS}</style></head><body>{html_body}</body></html>'
    (OUT / "final_report.html").write_text(html, encoding="utf-8")
    print("wrote reports/final_report.html")

    browsers = [shutil.which(n) for n in ("google-chrome", "chromium", "chrome", "msedge")] + [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    exe = next((b for b in browsers if b and Path(b).exists()), None)
    if not exe:
        print("no Chrome/Edge found: open final_report.html and print to PDF")
        return
    pdf = OUT / "final_report.pdf"
    subprocess.run([exe, "--headless=new", "--disable-gpu", "--allow-file-access-from-files",
                    "--no-pdf-header-footer", f"--print-to-pdf={pdf}", (OUT / "final_report.html").as_uri()],
                   check=False, capture_output=True, timeout=120)
    print("wrote", pdf if pdf.exists() else "(PDF print failed)")


if __name__ == "__main__":
    main()
