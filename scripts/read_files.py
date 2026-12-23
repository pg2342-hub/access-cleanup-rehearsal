"""Ask Claude which files hold patient data or tax and pay data, then check every answer in code.

    python scripts/read_files.py RUN_NAME [--sample]

One Batches API request per file. An answer counts only if the line it quotes is really in the file.
Writes results/RUN_NAME.json.
"""

from __future__ import annotations

import argparse
import base64
import json
import re
import time
from pathlib import Path

import anthropic
import pymupdf
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages.batch_create_params import Request

ROOT = Path(__file__).resolve().parents[1]
MODEL = "claude-opus-5-6"
IN, OUT = 2.00, 10.00  # dollars per million tokens, batch price

SYSTEM = """You sort a health clinic's shared files so that sharing rules can be applied to them.

Answer two questions about the file.

patient_data: does it say something about an identifiable real patient's health, care, appointments, claims or coverage? A name together with any of those counts, even one line inside a longer document. Totals and counts about groups do not count. Blank forms, blank templates and training examples with a stand-in patient do not count.

pay_data: does it hold a named person's pay, tax form details or taxpayer number? Blank tax forms do not count. Company contracts and prices do not count.

Judge by what is in the file. File names are often wrong: a file called a template may have been filled in.

quote: if either answer is true, copy one short run of text from the file that shows it, exactly as written and from a single line. For a filled form, copy one filled-in value, such as the person's name. If both are false, use an empty string.
why: one plain sentence for the file's owner."""

SCHEMA = {
    "type": "object",
    "properties": {
        "patient_data": {"type": "boolean"},
        "pay_data": {"type": "boolean"},
        "quote": {"type": "string"},
        "why": {"type": "string"},
    },
    "required": ["patient_data", "pay_data", "quote", "why"],
    "additionalProperties": False,
}


def squash(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip().lower()


def pdf_text(path: Path) -> str:
    with pymupdf.open(path) as doc:
        return "\n".join(page.get_text() for page in doc)


def request(f: dict) -> Request:
    if f["text"] is None:
        data = base64.standard_b64encode((ROOT / "data" / "files" / f"{f['id']}.pdf").read_bytes()).decode()
        doc = {"type": "document", "source": {"type": "base64", "media_type": "application/pdf", "data": data}}
    else:
        doc = {"type": "text", "text": f"<file>\n{f['text']}\n</file>"}
    return Request(
        custom_id=f["id"],
        params=MessageCreateParamsNonStreaming(
            model=MODEL,
            max_tokens=4000,
            system=SYSTEM,
            output_config={"effort": "medium", "format": {"type": "json_schema", "schema": SCHEMA}},
            messages=[{"role": "user", "content": [doc, {"type": "text", "text": f"File name: {f['name']}"}]}],
        ),
    )


def check(f: dict, a: dict) -> str:
    """Empty when the answer can be used; otherwise what is wrong with it."""
    if not (a["patient_data"] or a["pay_data"]):
        return ""
    body = f["text"] if f["text"] is not None else pdf_text(ROOT / "data" / "files" / f"{f['id']}.pdf")
    if len(squash(a["quote"])) < 4:
        return "no quote"
    # A form puts first and last name in separate boxes, so there each word has to be present on its own.
    parts = [squash(a["quote"])] if f["text"] is not None else squash(a["quote"]).split()
    return "" if all(p in squash(body) for p in parts) else "quote is not in the file"


def run(client: anthropic.Anthropic, files: list[dict]) -> tuple[dict, dict]:
    batch = client.messages.batches.create(requests=[request(f) for f in files])
    print("batch", batch.id, len(files), "files", flush=True)
    while client.messages.batches.retrieve(batch.id).processing_status != "ended":
        time.sleep(20)
    by_id = {f["id"]: f for f in files}
    answers, use = {}, {"input": 0, "output": 0}
    for item in client.messages.batches.results(batch.id):
        f = by_id[item.custom_id]
        if item.result.type != "succeeded":
            answers[f["id"]] = {"problem": f"request {item.result.type}"}
            continue
        msg = item.result.message
        use["input"] += msg.usage.input_tokens
        use["output"] += msg.usage.output_tokens
        if msg.stop_reason != "end_turn":
            answers[f["id"]] = {"problem": f"stopped: {msg.stop_reason}"}
            continue
        a = json.loads(next(b.text for b in msg.content if b.type == "text"))
        answers[f["id"]] = {**a, "problem": check(f, a)}
    return dict(sorted(answers.items())), use


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("--sample", action="store_true", help="tricky files and forms, plus every fourth other file")
    args = ap.parse_args()
    files = json.loads((ROOT / "data" / "company.json").read_text(encoding="utf-8"))["files"]
    if args.sample:
        files = [f for i, f in enumerate(files) if f["tricky"] or (f["form"] and i % 2) or i % 4 == 0]
    answers, use = run(anthropic.Anthropic(), files)
    wrong = [
        f["id"]
        for f in files
        if answers[f["id"]].get("problem")
        or (answers[f["id"]]["patient_data"], answers[f["id"]]["pay_data"]) != (f["truth"]["patient"], f["truth"]["pay"])
    ]
    cost = round((use["input"] * IN + use["output"] * OUT) / 1e6, 2)
    out = {
        "model": MODEL,
        "files": len(files),
        "right": len(files) - len(wrong),
        "wrong": wrong,
        "tokens": use,
        "cost_usd": cost,
        "answers": answers,
    }
    (ROOT / "results").mkdir(exist_ok=True)
    (ROOT / "results" / f"{args.name}.json").write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")
    print(f"{out['right']} of {len(files)} right, ${cost}", wrong)


if __name__ == "__main__":
    main()
