// ── Phase 4 · 源码映射 ──
// Experiment → Assignment → Source File → Function → Explanation → GitHub Link
// 代码片段逐字取自用户本地真实实现（只读引用，不修改作业仓库）。

export interface CodeSnippet {
  file: string;
  localPath: string;
  lines: string;
  github: string;
  mode: 'real' | 'sim';
  note?: string;
  code: string;
}

export interface ExperimentSource {
  experimentId: string;
  title: string;
  assignment: string;
  assignmentName: string;
  snippets: CodeSnippet[];
  /** 模拟器与真实实现的对应说明 */
  mapping: string;
}

export const SOURCES: Record<string, ExperimentSource> = {
  'bpe-game': {
    experimentId: 'bpe-game',
    title: 'BPE Tokenizer Game',
    assignment: 'A1',
    assignmentName: 'Basics',
    mapping:
      '本站 TS 模拟器逐函数复刻 bpe.py：预分词（GPT-2 正则）→ 相邻 pair 计数 → select_most_frequent_pair（max((freq, pair))，同频字典序大者胜）→ merge_pair_in_pretoken（左到右非重叠）。合并序列已用 vitest 对照真实 train_bpe 输出逐位验证（src/experiments/bpe.test.ts）。',
    snippets: [
      {
        file: 'cs336_basics/bpe.py',
        localPath: 'assignment1-basics/cs336_basics/bpe.py',
        lines: 'L78-87',
        github:
          'https://github.com/stanford-cs336/assignment1-basics/blob/main/cs336_basics/bpe.py',
        mode: 'real',
        note: '作者的实现：选最高频 pair，tie-break 用字典序',
        code: `def select_most_frequent_pair(
        words_freq: dict[tuple[bytes, bytes], int],
) -> tuple[bytes,bytes]:

    most_freq_pair = max(
        words_freq,
        key=lambda pair: (words_freq[pair], pair),
    )

    return most_freq_pair`,
      },
      {
        file: 'cs336_basics/bpe.py',
        localPath: 'assignment1-basics/cs336_basics/bpe.py',
        lines: 'L91-109',
        github:
          'https://github.com/stanford-cs336/assignment1-basics/blob/main/cs336_basics/bpe.py',
        mode: 'real',
        note: '作者的实现：词内左到右、非重叠合并',
        code: `def merge_pair_in_pretoken(
        word: tuple[bytes, ...],
        pair: tuple[bytes, bytes],
) -> tuple[bytes, ...]:

    index = 0
    merged_word = []
    while index < len(word) - 1:
        current_pair = (word[index], word[index+1])
        if current_pair == pair:
            merged_word.append(pair[0]+pair[1])
            index+=2
        else:
            merged_word.append(word[index])
            index += 1  
    if index < len(word):
        merged_word.append(word[index])

    return tuple(merged_word)`,
      },
      {
        file: 'cs336_basics/bpe.py',
        localPath: 'assignment1-basics/cs336_basics/bpe.py',
        lines: 'L155-195',
        github:
          'https://github.com/stanford-cs336/assignment1-basics/blob/main/cs336_basics/bpe.py',
        mode: 'real',
        note: '作者的实现：train_bpe 主循环（本游戏复刻的正是这个循环）',
        code: `def train_bpe(
        input_path: str | os.PathLike,
        vocab_size: int,
        special_tokens: list[str],
) -> tuple[dict[int, bytes], list[tuple[bytes, bytes]]]:
    ...
    while index < vocab_size:
        if not pair_freq :
            break
        most_freq_pair = select_most_frequent_pair(pair_freq)

        words = merge_pair_across_pretokens(word_list,word_freq,most_freq_pair,pair_freq,pair_to_ids)
        vocab[index] = most_freq_pair[0]+most_freq_pair[1]
        merges.append(most_freq_pair)
        index+=1

    return (vocab, merges)`,
      },
    ],
  },

  'rope-visualizer': {
    experimentId: 'rope-visualizer',
    title: 'RoPE Visualizer',
    assignment: 'A1',
    assignmentName: 'Basics',
    mapping:
      '可视化中的旋转矩阵与 applyRope 逐位对应 rope.py：角 = pos × theta^(-(2k-2)/d_k)，每个二维对乘 [[cos,-sin],[sin,cos]]。数值已用 vitest 对照真实 RotaryPositionalEmbedding.forward() 输出验证（容差 1e-4）。',
    snippets: [
      {
        file: 'cs336_basics/rope.py',
        localPath: 'assignment1-basics/cs336_basics/rope.py',
        lines: 'L40-50',
        github:
          'https://github.com/stanford-cs336/assignment1-basics/blob/main/cs336_basics/rope.py',
        mode: 'real',
        note: '作者的实现：compute_table — 位置 × 频率 → 旋转矩阵表',
        code: `def compute_table(self,theta,d_k:int,max_seq_len:int):
    thetas = [[i / theta ** ((2*k - 2) / d_k) for k in np.arange(1,int(d_k/2)+1)] for i in range(max_seq_len)]
    rotation_matrixs = list()
    for theta_i in thetas:
        rotation_matrix_i = list() 
        for theta_i_k in theta_i:
            rotation_matrix_i_k = [[np.cos(theta_i_k),-np.sin(theta_i_k)],
                                 [np.sin(theta_i_k), np.cos(theta_i_k)]]
            rotation_matrix_i.append(rotation_matrix_i_k)
        rotation_matrixs.append(rotation_matrix_i)
    return torch.tensor(rotation_matrixs)`,
      },
      {
        file: 'cs336_basics/rope.py',
        localPath: 'assignment1-basics/cs336_basics/rope.py',
        lines: 'L24-38',
        github:
          'https://github.com/stanford-cs336/assignment1-basics/blob/main/cs336_basics/rope.py',
        mode: 'real',
        note: '作者的实现：forward — 按 token 位置取旋转矩阵作用于 (x1, x2) 对',
        code: `def forward(self) -> torch.Tensor:
    x = self.in_query_or_key.reshape(
        *self.in_query_or_key.shape[:-1],
        self.d_k // 2,
        2,)

    # get the rotation_matrix at position i
    rotation_matrix = self.rotation_matrixs[self.token_positions]
    rotation_matrix = rotation_matrix.to(dtype=x.dtype)

    result = rotation_matrix.unsqueeze(0) @ x.unsqueeze(-1)
    result = result.squeeze(-1)

    return result.reshape(*result.shape[:-2], self.d_k)`,
      },
    ],
  },

  'training-dynamics': {
    experimentId: 'training-dynamics',
    title: 'Training Dynamics Playground',
    assignment: 'A1 / A4',
    assignmentName: 'Basics + Data',
    mapping:
      'LR 曲线逐行对应 assignment4-data/cs336_basics/optimizer.py::get_cosine_lr（warmup + 余弦衰减），数值已用 vitest 对照真实实现验证。loss 曲线为小 LM 动力学仿真（SIMULATION），官方作业 A1 的训练循环在本机未完整落地，此处不冒充真实运行。',
    snippets: [
      {
        file: 'cs336_basics/optimizer.py',
        localPath: 'assignment4-data/cs336_basics/optimizer.py',
        lines: 'L8-22',
        github:
          'https://github.com/stanford-cs336/assignment4-data/blob/main/cs336_basics/optimizer.py',
        mode: 'real',
        note: '作者的实现：get_cosine_lr — 本实验 LR 读数即此函数',
        code: `def get_cosine_lr(
    it: int,
    max_learning_rate: float,
    min_learning_rate: float,
    warmup_iters: int,
    cosine_cycle_iters: int,
):
    """Cosine with warmup learning rate scheduler."""
    # First, we linearly warmup for warmup_iters steps.
    if it < warmup_iters:
        return max_learning_rate * it / warmup_iters
    # Then, if it > cosine_cycle_iters, we return min learning rate.
    if it > cosine_cycle_iters:
        return min_learning_rate
    # Else, we use cosine decay down to min learning rate.
    decay_ratio = (it - warmup_iters) / (cosine_cycle_iters - warmup_iters)
    assert 0 <= decay_ratio <= 1
    coeff = 0.5 * (1.0 + math.cos(math.pi * decay_ratio))
    return min_learning_rate + coeff * (max_learning_rate - min_learning_rate)`,
      },
      {
        file: 'cs336_basics/model.py',
        localPath: 'assignment4-data/cs336_basics/model.py',
        lines: 'L73-106',
        github:
          'https://github.com/stanford-cs336/assignment4-data/blob/main/cs336_basics/model.py',
        mode: 'real',
        note: '作者的实现：RotaryEmbedding（A4 优化版，einx 实现，供 A1↔A4 对照）',
        code: `class RotaryEmbedding(nn.Module):
    def __init__(self, context_length: int, dim: int, theta: float = 10000.0):
        super().__init__()
        self.register_buffer(
            "_freq_cis_cache", RotaryEmbedding._init_cache(context_length, dim, theta), persistent=False
        )

    @staticmethod
    def _init_cache(context_length: int, dim: int, theta: float) -> Float[Tensor, " 2 context_length half_dim"]:
        assert dim % 2 == 0
        d = torch.arange(0, dim, 2) / dim
        freqs = theta**-d
        t = torch.arange(context_length)
        freqs = einsum(t, freqs, "t, f -> t f")
        cos, sin = torch.cos(freqs), torch.sin(freqs)
        return torch.stack((cos, sin))`,
      },
    ],
  },
  'memory-accounting': {
    experimentId: 'memory-accounting',
    title: 'GPU Memory Accounting',
    assignment: 'A2 / A4',
    assignmentName: 'Systems + Data',
    mapping:
      '参数量公式已对照真实 BasicsTransformerLM（assignment4-data/cs336_basics/model.py）逐位验证（vitest + tools/gen_memory_fixture.py）。显存分解为教学简化模型（SIMULATION）：ZeRO 分片规则对应 A2 的 DDP/FSDP/sharded optimizer 问题，激活项系数在 UI 中逐项列出可核对。',
    snippets: [
      {
        file: 'cs336_basics/model.py',
        localPath: 'assignment4-data/cs336_basics/model.py',
        lines: 'L112-170',
        github:
          'https://github.com/stanford-cs336/assignment4-data/blob/main/cs336_basics/model.py',
        mode: 'real',
        note: '作者的实现：BasicsTransformerLM.__init__ — 参数量基准来源（每层 4d² + 3·d·d_ff + 2d 已验证）',
        code: `class BasicsTransformerLM(nn.Module):
    def __init__(self, vocab_size, context_length, d_model, num_layers, num_heads, d_ff, rope_theta):
        self.config = {...}
        self.token_embeddings = Embedding(vocab_size, d_model)
        d_head = d_model // num_heads
        self.positional_encoder = RotaryEmbedding(context_length=context_length, dim=d_head, theta=rope_theta)
        self.layers = nn.ModuleList([
            TransformerBlock(d_model=d_model, num_heads=num_heads, d_ff=d_ff,
                             positional_encoder=self.positional_encoder)
            for _ in range(num_layers)
        ])
        self.ln_final = nn.RMSNorm(d_model)
        self.lm_head = Linear(d_model, vocab_size)`,
      },
      {
        file: 'cs336_assignment2_systems.pdf',
        localPath: 'assignment2-systems/cs336_assignment2_systems.pdf',
        lines: 'memory accounting 问题',
        github: 'https://github.com/stanford-cs336/assignment2-systems',
        mode: 'sim',
        note: '官方作业（PDF）：显存账本 / DDP / FSDP / sharded optimizer — 本地 adapters 全部 NotImplementedError，本站为教学模拟',
        code: `# Assignment 2 · Systems（官方作业说明）
# - Profile and benchmark the Assignment 1 model and layers
# - Optimize Attention with your own Triton FlashAttention2
# - Build a memory-efficient, distributed version of training
#   (DDP / FSDP / sharded optimizer)
#
# 本地状态：cs336_systems/ 仅 __init__.py；tests/adapters.py 8 项全部
# raise NotImplementedError → 本站显存模型为 SIMULATION，不用假装真实。`,
      },
    ],
  },
};

/** cpp-llm-engine 跨实验链接（路径已核实，2026-11-19） */
export const CROSS_LINKS = [
  {
    cs336: 'RoPE · A1 位置编码（旋转查询与键）',
    cs336File: 'cs336_basics/rope.py',
    cpp: 'code/core/include/cpp_llm_engine/core/rope_contract.h',
    cppSymbol: 'RotaryEmbeddingRequest',
    note: '训练侧手写旋转表 ↔ 推理侧 backend 请求契约',
  },
  {
    cs336: 'Attention · A1 缩放点积 + 因果掩码',
    cs336File: 'cs336_basics/bpe.py →（架构见 A4 model.py CausalMultiHeadSelfAttention）',
    cpp: 'code/chapter04_attention/attention.h',
    cppSymbol: 'MultiHeadAttention',
    note: '训练侧 is_causal=True ↔ 推理侧 prefill/decode 双路径',
  },
  {
    cs336: 'Transformer · A1 pre-norm 解码器块',
    cs336File: 'assignment4-data/cs336_basics/model.py',
    cpp: 'code/chapter04_attention/decoder_layer.h',
    cppSymbol: 'DecoderLayer',
    note: '同一架构，训练与推理两种生命周期',
  },
  {
    cs336: 'GPU 优化 · A2 显存账与内核融合',
    cs336File: '（A2 未实现 → 算法模拟）',
    cpp: 'code/cuda/',
    cppSymbol: 'CUDA backend / kernel',
    note: 'backend 可替换：CPU 参考 ↔ CUDA kernel',
  },
];
