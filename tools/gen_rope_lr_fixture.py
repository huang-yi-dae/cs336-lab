"""Generate RoPE + LR ground-truth fixtures from the author's real implementations.

Read-only usage of the local CS336 assignment checkout:
  <CS336_HOME>/assignment1-basics/cs336_basics/rope.py      (RotaryPositionalEmbedding)
  <CS336_HOME>/assignment4-data/cs336_basics/optimizer.py   (get_cosine_lr)
Does NOT modify the assignment repos.
Modules are loaded by file path to avoid package shadowing (A1 and A4 both
contain a `cs336_basics` package).

CS336_HOME defaults to a sibling `../CS336` directory; override with the
CS336_HOME environment variable.
"""
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path

import torch

PROJECT_ROOT = Path(__file__).resolve().parent.parent
CS336_HOME = Path(os.environ.get("CS336_HOME", PROJECT_ROOT.parent / "CS336"))


def load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


rope_mod = load_module(
    "a1_rope", CS336_HOME / "assignment1-basics" / "cs336_basics" / "rope.py"
)
opt_mod = load_module(
    "a4_optimizer", CS336_HOME / "assignment4-data" / "cs336_basics" / "optimizer.py"
)
RotaryPositionalEmbedding = rope_mod.RotaryPositionalEmbedding
get_cosine_lr = opt_mod.get_cosine_lr

# ── RoPE fixture ──
torch.manual_seed(0)
THETA, D_K, MAX_SEQ = 10000.0, 8, 16
vec = [0.31, -1.27, 0.65, 2.14, -0.88, 1.02, -1.55, 0.47]  # 固定输入向量

rope_rows = []
for pos in range(6):
    x = torch.tensor([[vec]], dtype=torch.float32)  # (batch=1, seq=1, d_k)
    token_positions = torch.tensor([[pos]])
    rope = RotaryPositionalEmbedding(THETA, D_K, MAX_SEQ, x, token_positions, device=None)
    with contextlib.redirect_stdout(io.StringIO()):  # rope.py forward 里有 print
        out = rope.forward()
    rope_rows.append({"pos": pos, "in": vec, "out": [round(v, 6) for v in out.reshape(-1).tolist()]})

# ── LR fixture（参数与 src/experiments/training.ts DEFAULT_TRAIN_PARAMS 一致） ──
lr_rows = []
for it in [0, 1, 5, 10, 19, 20, 21, 40, 80, 120, 160, 200, 239, 240, 241, 260, 300]:
    lr = get_cosine_lr(it, 3e-4, 3e-5, 20, 240)
    lr_rows.append({"it": it, "lr": lr})

fixture = {
    "rope": {"theta": THETA, "d_k": D_K, "max_seq_len": MAX_SEQ, "rows": rope_rows},
    "lr": {"max_lr": 3e-4, "min_lr": 3e-5, "warmup": 20, "cycle": 240, "rows": lr_rows},
}

out_path = PROJECT_ROOT / "src" / "experiments" / "__fixtures__" / "rope_lr_truth.json"
out_path.parent.mkdir(parents=True, exist_ok=True)
out_path.write_text(json.dumps(fixture, indent=2), encoding="utf-8")

print("rope rows:", len(rope_rows), "| lr rows:", len(lr_rows))
print("rope pos=3 out:", rope_rows[3]["out"])
print("lr it=120:", lr_rows[7])
print(f"fixture written: {out_path}")
