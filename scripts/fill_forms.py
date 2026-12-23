"""Fill the official blank forms for the made-up people in data/company.json.

    python scripts/fill_forms.py

Reads data/blank_forms/*.pdf (see scripts/fetch_forms.sh) and writes data/files/*.pdf, keeping only the pages
people write on. Numbers use ranges that are never issued: 666 for taxpayer numbers, 555-01 for phones, and
Medicare numbers with letters the real ones never use.
"""

from __future__ import annotations

import json
import random
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PAGES = {"w4": [0], "w9": [0], "cms40b": [1, 2], "cms10106": [1, 2]}
STREETS = ["Alder Lane", "Quarry Road", "Mill Street", "Orchard Court", "Station Avenue"]


def values(form: dict, r: random.Random) -> dict[str, str]:
    """What to type in each field. A blank form stays blank."""
    if not form["person"]:
        return {}
    name, (m, d, y) = form["person"], form["dob"].split("/")
    first, last = name.split()
    street = f"{r.randint(10, 990)} {r.choice(STREETS)}"
    zipc, tin = f"{r.randint(10000, 99999)}", ("666", f"{r.randint(10, 99)}", f"{r.randint(1000, 9999)}")
    medicare = (f"{r.randint(1, 9)}SL{r.randint(1, 9)}", f"OI{r.randint(1, 9)}", f"BZ{r.randint(10, 99)}")
    phone = f"555-01{r.randint(10, 99)}"
    if form["kind"] == "w4":
        return {"f1_01[0]": first, "f1_02[0]": last, "f1_03[0]": street, "f1_04[0]": f"Marlow, OH {zipc}", "f1_05[0]": "-".join(tin)}
    if form["kind"] == "w9":
        return {
            "f1_01[0]": name,
            "f1_07[0]": street,
            "f1_08[0]": f"Marlow, OH {zipc}",
            "f1_11[0]": tin[0],
            "f1_12[0]": tin[1],
            "f1_13[0]": tin[2],
        }
    if form["kind"] == "cms40b":
        return {
            "1-1-1": medicare[0],
            "1-1-2": medicare[1],
            "1-1-3": medicare[2],
            "1-2": name,
            "1-3-1": street,
            "1-3-2": "Marlow",
            "1-3-3": "OH",
            "1-3-4": zipc,
            "1-4-1": "614",
            "1-4-2": "555",
            "1-4-3": phone[-4:],
            "2-3-2-1": "11",
            "2-3-2-2": f"{r.randint(1, 28):02d}",
            "2-3-2-3": "2026",
        }
    return {
        "1-1": name,
        "1-2": "".join(medicare),
        "1-3": m + d + y,
        "1-4": street,
        "1-5": "Marlow",
        "1-6": "OH",
        "1-7": zipc,
        "1-8": f"61455501{r.randint(10, 99)}",
        "1-10": f"{r.choice(['Ruth', 'Sam', 'Ellen'])} {last}",
        "1-12": "Marlow",
        "1-13": "OH",
        "1-14": zipc,
        "2-5": f"11{r.randint(1, 28):02d}2026",
    }


def fill(form: dict, seed: str, out: Path) -> None:
    doc = pymupdf.open(ROOT / "data" / "blank_forms" / f"{form['kind']}.pdf")
    want, done = values(form, random.Random(seed)), set()
    for i in PAGES[form["kind"]]:
        for w in doc[i].widgets():
            key = w.field_name.split(".")[-1]
            if key in want:
                w.field_value = want[key]
                w.update()
                done.add(key)
    assert done == set(want), f"{form['kind']}: fields not found {set(want) - done}"
    doc.bake()  # typed values become part of the page, like a form that was printed and saved
    doc.select(PAGES[form["kind"]])
    doc.set_metadata({})
    doc.save(out, garbage=4, deflate=True, no_new_id=True)


if __name__ == "__main__":
    folder = ROOT / "data" / "files"
    for old in folder.glob("*.pdf"):
        old.unlink()
    n = 0
    for f in json.loads((ROOT / "data" / "company.json").read_text(encoding="utf-8"))["files"]:
        if f["form"]:
            fill(f["form"], f["id"], folder / f"{f['id']}.pdf")
            n += 1
    print(n, "forms written")
