import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CORPUS,
  applyMerge,
  mergePairInWord,
  pretokenize,
  selectMostFrequentPair,
  symCmp,
  symLabel,
  trainBpe,
} from './bpe';
import truth from './__fixtures__/bpe_truth.json';

// 基准由 tools/gen_bpe_fixture.py 调用作者的真实实现
// assignment1-basics/cs336_basics/bpe.py::train_bpe 生成。
describe('BPE TS 移植 ↔ 真实实现 (cs336_basics/bpe.py)', () => {
  it('预分词与词频统计一致', () => {
    const words = pretokenize(truth.corpus);
    const the = words.find((w) => w.text === ' the');
    const theNoSpace = words.find((w) => w.text === 'the');
    expect(the?.freq).toBe(5);
    expect(theNoSpace?.freq).toBe(2);
  });

  it('合并序列与真实 train_bpe 完全一致（顺序 + 内容）', () => {
    const run = trainBpe(truth.corpus, truth.num_merges, truth.special_tokens);
    expect(run.merges.length).toBe(truth.merges.length);
    run.merges.forEach((m, i) => {
      const expected = truth.merges[i];
      expect(m.pair.a).toEqual(expected[0]);
      expect(m.pair.b).toEqual(expected[1]);
      expect(m.pair.count).toBeGreaterThan(0);
    });
  });

  it('第一步最高频 pair 是 h+e（与真实实现相同）', () => {
    const words = pretokenize(DEFAULT_CORPUS);
    const best = selectMostFrequentPair(words)!;
    expect(symLabel(best.a)).toBe('h');
    expect(symLabel(best.b)).toBe('e');
    expect(best.count).toBe(12);
  });

  it('合并后词汇表大小 = 256 + special + merges', () => {
    const run = trainBpe(truth.corpus, truth.num_merges, truth.special_tokens);
    expect(run.vocabSize).toBe(256 + truth.special_tokens.length + truth.num_merges);
    expect(run.vocabSize).toBe(truth.vocab_size);
  });

  it('同频时取字典序更大者（max((freq, pair))）', () => {
    expect(symCmp([97], [98])).toBeLessThan(0); // 'a' < 'b'
    expect(symCmp([97, 98], [97])).toBeGreaterThan(0); // 'ab' > 'a'
    const words = [
      { text: 'ab', freq: 1, syms: [[97], [98]] },
      { text: 'ba', freq: 1, syms: [[98], [97]] },
    ];
    // (b,a) 与 (a,b) 同频 → 字典序更大的是 (b,a)
    expect(selectMostFrequentPair(words)!.a).toEqual([98]);
  });

  it('mergePairInWord 左到右非重叠（aaa + (a,a) → [aa, a]）', () => {
    const word = { text: 'aaa', freq: 1, syms: [[97], [97], [97]] };
    const out = mergePairInWord(word, { a: [97], b: [97], count: 1 });
    expect(out).toEqual([[97, 97], [97]]);
  });

  it('applyMerge 只影响含该 pair 的词', () => {
    const words = [
      { text: ' the', freq: 5, syms: [[32], [116], [104], [101]] },
      { text: ' cat', freq: 1, syms: [[32], [99], [97], [116]] },
    ];
    const r = applyMerge(words, { a: [104], b: [101], count: 8 });
    expect(r.affected).toEqual([0]);
    expect(symLabel(r.words[0].syms[2])).toBe('he');
    expect(r.words[1].syms.length).toBe(4);
  });
});
