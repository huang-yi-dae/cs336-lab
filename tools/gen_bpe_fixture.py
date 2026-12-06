"""Generate BPE ground-truth fixture from the author's real implementation.

Read-only usage of the local CS336 assignment checkout:
  <CS336_HOME>/assignment1-basics/cs336_basics/bpe.py
Does NOT modify the assignment repo. Output: src/experiments/__fixtures__/bpe_truth.json

CS336_HOME defaults to a sibling `../CS336` directory; override with the
CS336_HOME environment variable.
"""
import json
import os
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
CS336_HOME = Path(os.environ.get("CS336_HOME", PROJECT_ROOT.parent / "CS336"))
ASSIGNMENT_DIR = CS336_HOME / "assignment1-basics"
sys.path.insert(0, str(ASSIGNMENT_DIR))

from cs336_basics.bpe import train_bpe  # noqa: E402  (author's real implementation)

CORPUS = [
    "the little cat sat on the warm mat",
    "she looked at the big red bird",
    "once upon a time there was a small girl",
    "the girl liked to play in the garden",
    "her dog ran to the park with her",
    "they were very happy and the sun was bright",
]
NUM_MERGES = 12
SPECIAL_TOKENS = ["<|endoftext|>"]

corpus_path = Path(__file__).parent / "bpe_corpus.txt"
corpus_path.write_text("\n".join(CORPUS) + "\n", encoding="utf-8")

vocab, merges = train_bpe(str(corpus_path), 256 + len(SPECIAL_TOKENS) + NUM_MERGES, SPECIAL_TOKENS)


def b(x: bytes) -> list[int]:
    return list(x)


fixture = {
    "corpus": CORPUS,
    "num_merges": NUM_MERGES,
    "special_tokens": SPECIAL_TOKENS,
    "merges": [[b(a), b(bb)] for (a, bb) in merges],
    "vocab_size": len(vocab),
}

out = PROJECT_ROOT / "src" / "experiments" / "__fixtures__" / "bpe_truth.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(fixture, ensure_ascii=False, indent=2), encoding="utf-8")

print(f"vocab_size={len(vocab)} merges={len(merges)}")
for i, (a, bb) in enumerate(merges):
    print(f"  merge {i}: {a!r} + {bb!r} -> {a + bb!r}")
print(f"fixture written: {out}")
