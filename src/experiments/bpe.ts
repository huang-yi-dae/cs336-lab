// ── EXP-A1-01 · BPE Tokenizer ──
// TS 移植，逐条对应 assignment1-basics/cs336_basics/bpe.py（作者的真实实现）。
// 正确性由 src/experiments/bpe.test.ts 对照 tools/gen_bpe_fixture.py 从真实实现生成的基准。
//
// 对应关系：
//   pretokenize()            ← split_text_on_special_tokens + count_pretoken_bytes
//   initWords()              ← initialize_pretoken_bytes
//   countPairs()             ← count_adjacent_pairs
//   selectMostFrequentPair() ← select_most_frequent_pair（max((freq, pair))，字典序 tie-break）
//   mergePairInWord()        ← merge_pair_in_pretoken（左到右非重叠）
//   trainBpe()               ← train_bpe 主循环

/** GPT-2 预分词正则（bpe.py 中的 PAT） */
const PAT = /'(?:[sdmt]|ll|ve|re)| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;

/** 一个符号 = 一段字节序列（初始为单字节，合并后变长） */
export type Sym = number[];

export interface Word {
  text: string;
  freq: number;
  syms: Sym[];
}

export interface Pair {
  a: Sym;
  b: Sym;
  count: number;
}

export interface MergeStep {
  pair: Pair;
  /** 合并后受影响的词（用于可视化高亮） */
  affected: number[];
}

export function symEq(a: Sym, b: Sym): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Python bytes 字典序：先逐字节，后长度 */
export function symCmp(a: Sym, b: Sym): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  if (a.length === b.length) return 0;
  return a.length < b.length ? -1 : 1;
}

export function symKey(s: Sym): string {
  return s.join(',');
}

export function pairKey(a: Sym, b: Sym): string {
  return symKey(a) + '|' + symKey(b);
}

export function utf8Bytes(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

/** 符号的人类可读标签（空格显示为 ␣，非打印字节显示 ·XX） */
export function symLabel(s: Sym): string {
  let out = '';
  for (const b of s) {
    if (b === 32) out += '␣';
    else if (b >= 33 && b <= 126) out += String.fromCharCode(b);
    else out += '·' + b.toString(16).padStart(2, '0');
  }
  return out;
}

/** 预分词 + 词频统计（对应 count_pretoken_bytes；特殊 token 文本被剔除） */
export function pretokenize(corpus: string[], specialTokens: string[] = []): Word[] {
  const counts = new Map<string, number>();
  for (const line of corpus) {
    const parts = specialTokens.length
      ? line.split(new RegExp(specialTokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g'))
      : [line];
    for (const part of parts) {
      if (!part) continue;
      PAT.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = PAT.exec(part)) !== null) {
        const t = m[0];
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .map(([text, freq]) => ({ text, freq, syms: utf8Bytes(text).map((b) => [b]) }))
    .sort((x, y) => y.freq - x.freq);
}

/** 统计所有相邻 pair（对应 count_adjacent_pairs） */
export function countPairs(words: Word[]): Map<string, Pair> {
  const pc = new Map<string, Pair>();
  for (const w of words) {
    for (let i = 0; i < w.syms.length - 1; i++) {
      const k = pairKey(w.syms[i], w.syms[i + 1]);
      const p = pc.get(k);
      if (p) p.count += w.freq;
      else pc.set(k, { a: w.syms[i], b: w.syms[i + 1], count: w.freq });
    }
  }
  return pc;
}

/** 选出最高频 pair：max((count, pair))，同频取字典序更大者（对应 select_most_frequent_pair） */
export function selectMostFrequentPair(words: Word[]): Pair | null {
  const pc = countPairs(words);
  let best: Pair | null = null;
  for (const p of pc.values()) {
    if (!best) {
      best = p;
      continue;
    }
    if (p.count > best.count) {
      best = p;
      continue;
    }
    if (p.count === best.count) {
      const c = symCmp(p.a, best.a);
      if (c > 0 || (c === 0 && symCmp(p.b, best.b) > 0)) best = p;
    }
  }
  return best;
}

/** 在一个词内合并所有出现处：左到右、非重叠（对应 merge_pair_in_pretoken） */
export function mergePairInWord(word: Word, pair: Pair): Sym[] {
  const out: Sym[] = [];
  let i = 0;
  while (i < word.syms.length) {
    if (i < word.syms.length - 1 && symEq(word.syms[i], pair.a) && symEq(word.syms[i + 1], pair.b)) {
      out.push([...pair.a, ...pair.b]);
      i += 2;
    } else {
      out.push(word.syms[i]);
      i += 1;
    }
  }
  return out;
}

/** 把 pair 应用到所有词，返回受影响的词下标 */
export function applyMerge(words: Word[], pair: Pair): { words: Word[]; affected: number[] } {
  const affected: number[] = [];
  const next = words.map((w, i) => {
    const has = w.syms.some(
      (s, j) => j < w.syms.length - 1 && symEq(s, pair.a) && symEq(w.syms[j + 1], pair.b),
    );
    if (!has) return w;
    affected.push(i);
    return { ...w, syms: mergePairInWord(w, pair) };
  });
  return { words: next, affected };
}

export interface BpeRunState {
  words: Word[];
  merges: { pair: Pair; affected: number[] }[];
  vocabSize: number;
}

/** 完整训练一次（对应 train_bpe 主循环），返回初始状态与每步合并 */
export function trainBpe(corpus: string[], numMerges: number, specialTokens: string[] = []): BpeRunState {
  const words = pretokenize(corpus, specialTokens);
  const merges: BpeRunState['merges'] = [];
  let cur = words;
  for (let k = 0; k < numMerges; k++) {
    const pair = selectMostFrequentPair(cur);
    if (!pair) break;
    const r = applyMerge(cur, pair);
    merges.push({ pair, affected: r.affected });
    cur = r.words;
  }
  return { words, merges, vocabSize: 256 + specialTokens.length + merges.length };
}

/** 默认教学语料（TinyStories 风格小样本） */
export const DEFAULT_CORPUS = [
  'the little cat sat on the warm mat',
  'she looked at the big red bird',
  'once upon a time there was a small girl',
  'the girl liked to play in the garden',
  'her dog ran to the park with her',
  'they were very happy and the sun was bright',
];
