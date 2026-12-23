"""Pictures of the filled forms for the page: docs/forms/ID.png.

python scripts/form_images.py
"""

from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]

if __name__ == "__main__":
    out = ROOT / "docs" / "forms"
    out.mkdir(parents=True, exist_ok=True)
    for pdf in sorted((ROOT / "data" / "files").glob("*.pdf")):
        with pymupdf.open(pdf) as doc:
            doc[0].get_pixmap(dpi=80, colorspace=pymupdf.csGRAY).save(out / f"{pdf.stem}.png")
