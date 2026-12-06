"""Generate parameter-count ground truth from the author's real model implementation.

Read-only usage of the local CS336 assignment checkout:
  <CS336_HOME>/assignment4-data/cs336_basics/model.py  (BasicsTransformerLM)
Instantiates the real model with a small config and counts parameters per module.
Does NOT modify the assignment repo.

CS336_HOME defaults to a sibling `../CS336` directory; override with the
CS336_HOME environment variable.
"""
import importlib.util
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


model_mod = load_module(
    "a4_model", CS336_HOME / "assignment4-data" / "cs336_basics" / "model.py"
)
BasicsTransformerLM = model_mod.BasicsTransformerLM

CONFIG = dict(
    vocab_size=1000,
    context_length=128,
    d_model=256,
    num_layers=4,
    num_heads=4,
    d_ff=1024,
    rope_theta=10000.0,
)

torch.manual_seed(0)
model = BasicsTransformerLM(**CONFIG)

total = sum(p.numel() for p in model.parameters())
embed = model.token_embeddings.weight.numel()
lm_head = model.lm_head.weight.numel()
ln_final = model.ln_final.weight.numel()
layers = sum(p.numel() for p in model.layers.parameters())
# 每层参数：q/k/v/o = 4·d²；SwiGLU w1/w2/w3 = 3·d·d_ff；两个 RMSNorm = 2·d
per_layer = 4 * CONFIG["d_model"] ** 2 + 3 * CONFIG["d_model"] * CONFIG["d_ff"] + 2 * CONFIG["d_model"]
# 每层分解
layer0 = model.layers[0]
qkvo = sum(
    p.numel()
    for m in (layer0.attn.q_proj, layer0.attn.k_proj, layer0.attn.v_proj, layer0.attn.output_proj)
    for p in m.parameters()
)
swiglu = sum(p.numel() for m in (layer0.ffn.w1, layer0.ffn.w2, layer0.ffn.w3) for p in m.parameters())
norms = layer0.ln1.weight.numel() + layer0.ln2.weight.numel()

fixture = {
    "config": CONFIG,
    "total_params": total,
    "token_embeddings": embed,
    "lm_head": lm_head,
    "ln_final": ln_final,
    "layers_total": layers,
    "layers_per_layer": per_layer,
    "layer_breakdown": {"qkvo": qkvo, "swiglu": swiglu, "norms": norms},
    "non_embedding_params": total - embed - lm_head,
}

out = PROJECT_ROOT / "src" / "experiments" / "__fixtures__" / "memory_truth.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(fixture, indent=2), encoding="utf-8")

print(f"total={total:,} embed={embed:,} lm_head={lm_head:,} layers={layers:,}")
print(f"per_layer formula={per_layer:,} actual={layers // CONFIG['num_layers']:,}")
print(f"qkvo={qkvo:,} swiglu={swiglu:,} norms={norms:,}")
print(f"fixture written: {out}")
