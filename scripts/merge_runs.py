"""Combine the three reading runs into one label per file (two of three agree) and score them.

python scripts/merge_runs.py
"""

from __future__ import annotations

import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = {"patient": "patient_data", "pay": "pay_data"}


def main() -> None:
    files = json.loads((ROOT / "data" / "company.json").read_text(encoding="utf-8"))["files"]
    runs = [json.loads(p.read_text(encoding="utf-8")) for p in sorted((ROOT / "results").glob("run?.json"))]
    labels, split, wrong = {}, [], []
    for f in files:
        got = [r["answers"][f["id"]] for r in runs]
        good = [a for a in got if not a["problem"]]
        if len(good) < 2:
            raise SystemExit(f"{f['id']}: fewer than two usable readings, a person has to label it")
        lab = {k: sum(bool(a[v]) for a in good) * 2 > len(good) for k, v in FIELDS.items()}
        best = next((a for a in good if all(a[v] == lab[k] for k, v in FIELDS.items())), {"quote": "", "why": ""})
        labels[f["id"]] = {**lab, "quote": best["quote"], "why": best["why"]}
        if len(good) < len(got) or len({tuple(a[v] for v in FIELDS.values()) for a in good}) > 1:
            split.append(f["id"])
        if lab != f["truth"]:
            wrong.append(f["id"])
    summary = {
        "model": runs[0]["model"],
        "files": len(files),
        "right_each_run": [r["right"] for r in runs],
        "right_combined": len(files) - len(wrong),
        "wrong": wrong,
        "runs_disagreed_or_failed_a_check": split,
        "cost_usd_per_run": [r["cost_usd"] for r in runs],
        "cost_usd_total": round(math.fsum(r["cost_usd"] for r in runs), 2),
    }
    (ROOT / "data" / "labels.json").write_text(json.dumps(labels, indent=1) + "\n", encoding="utf-8")
    (ROOT / "results" / "summary.json").write_text(json.dumps(summary, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
