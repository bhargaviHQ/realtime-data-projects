"""Write results/crashes.md from results/crashes.json, and results/designs.json for the page.

python -m crashtests.report [--check]
"""

import json
import sys

from crashtests.designs import DESIGNS
from crashtests.run import BATCH, COUNT, CRASH_BATCH, OUT


def what_happened(result: dict) -> str:
    parts = [f"{len(result[key])} {key}" for key in ("lost", "repeated") if result[key]]
    if result["rewritten"]:
        parts.append(f"correct ({result['rewritten']} written twice in place)")
    return ", ".join(parts) or "correct"


def report(results: list[dict]) -> str:
    lines = [
        "# What each crash does",
        "",
        "Written by `python -m crashtests.report`; do not edit by hand.",
        "",
        f"{COUNT} payments in batches of {BATCH}. The worker is killed in batch {CRASH_BATCH + 1}, right after the step in the first column, and started again.",
    ]
    for name, design in DESIGNS.items():
        mine = [r for r in results if r["design"] == name]
        crashes = [r for r in mine if r["crash_after"]]
        wrong = sum(bool(r["lost"] or r["repeated"]) for r in crashes)
        lines += [
            "",
            f"## {design.title}",
            "",
            f"Wrong after {wrong} of {len(crashes)} crashes.",
            "",
            "| Crash after | Payments in the table |",
            "|---|---|",
            *(f"| {r['crash_after'] or 'no crash'} | {what_happened(r)} |" for r in mine),
        ]
    return "\n".join(lines) + "\n"


def main() -> None:
    text = report(json.loads(OUT.read_text()))
    designs = {name: {"title": d.title, "steps": d.steps, "upsert": d.upsert} for name, d in DESIGNS.items()}
    about = {"count": COUNT, "batch": BATCH, "designs": designs}
    files = {OUT.with_suffix(".md"): text, OUT.with_name("designs.json"): json.dumps(about, indent=1) + "\n"}
    for path, content in files.items():
        if "--check" not in sys.argv:
            path.write_text(content)
        elif not path.exists() or path.read_text() != content:
            sys.exit(f"{path.name} is out of date: run python -m crashtests.report")


if __name__ == "__main__":
    main()
