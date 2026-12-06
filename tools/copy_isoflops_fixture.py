"""Copy the author's real IsoFLOPs experiment data into the project as a fixture.

Read-only usage of the local CS336 assignment checkout:
  <CS336_HOME>/assignment3-scaling/data/isoflops_curves.json
Output: src/experiments/__fixtures__/isoflops.json (compact form, with provenance)

CS336_HOME defaults to a sibling `../CS336` directory; override with the
CS336_HOME environment variable.
"""
import json
import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
CS336_HOME = Path(os.environ.get("CS336_HOME", PROJECT_ROOT.parent / "CS336"))

SRC = CS336_HOME / "assignment3-scaling" / "data" / "isoflops_curves.json"
OUT = PROJECT_ROOT / "src" / "experiments" / "__fixtures__" / "isoflops.json"

data = json.loads(SRC.read_text(encoding="utf-8"))

rows = [
    {
        "params": r["parameters"],
        "compute": r["compute_budget"],
        "loss": r["final_loss"],
    }
    for r in data
]

fixture = {
    "provenance": (
        "Copied verbatim from the author's local CS336 Assignment 3 experiment results "
        "(assignment3-scaling/data/isoflops_curves.json, read-only)."
    ),
    "source": "assignment3-scaling/data/isoflops_curves.json",
    "rows": rows,
}

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(fixture), encoding="utf-8")
print(f"rows={len(rows)} -> {OUT} ({OUT.stat().st_size} bytes)")
