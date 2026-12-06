import { SOURCES, type ExperimentSource } from '../experiments/sources';

/** 轻量 Python 高亮（关键字/函数名/数字/注释） */
function highlight(code: string): string {
  const kw = /\b(def|class|return|if|else|elif|while|for|in|import|from|as|with|not|and|or|None|True|False|self|assert|lambda)\b/g;
  let html = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  html = html.replace(/(#[^\n]*)/g, '<span class="cm">$1</span>');
  html = html.replace(/(""")/g, '<span class="cm">$1</span>');
  html = html.replace(kw, '<span class="kw">$1</span>');
  html = html.replace(/\b(\d+\.?\d*)\b/g, '<span class="num">$1</span>');
  return html;
}

export function SourcePanel({ experimentId }: { experimentId: string }) {
  const src: ExperimentSource | undefined = SOURCES[experimentId];
  if (!src) return <div className="dim mono">未找到源码映射。</div>;
  return (
    <div>
      <div className="blk">
        <h4>SOURCE MAPPING</h4>
        <p style={{ fontSize: 12.5, lineHeight: 1.7 }}>{src.mapping}</p>
      </div>
      {src.snippets.map((s, i) => (
        <div key={i} style={{ marginBottom: 18 }}>
          <div className="src-row">
            <span className="k">ASSIGNMENT</span>
            <span className="v">
              {src.assignment} · {src.assignmentName}
            </span>
          </div>
          <div className="src-row">
            <span className="k">FILE</span>
            <span className="v">
              <code>{s.file}</code>
            </span>
          </div>
          <div className="src-row">
            <span className="k">LINES</span>
            <span className="v mono">{s.lines}</span>
          </div>
          <div className="src-row">
            <span className="k">SOURCE</span>
            <span className="v">
              <span className={`mode-badge ${s.mode}`}>{s.mode === 'real' ? 'REAL · 作者的实现' : 'SIMULATION'}</span>
              {s.note && <div style={{ marginTop: 4, fontSize: 11.5 }}>{s.note}</div>}
            </span>
          </div>
          <div className="src-row">
            <span className="k">ASSIGNMENT PATH</span>
            <span className="v mono" style={{ fontSize: 10.5 }}>
              {s.localPath}
            </span>
          </div>
          <div className="src-row">
            <span className="k">GITHUB</span>
            <span className="v">
              <a href={s.github} target="_blank" rel="noreferrer" style={{ color: 'var(--blu)' }}>
                {s.github.replace('https://github.com/', '')}
              </a>
            </span>
          </div>
          <pre className="src-code" dangerouslySetInnerHTML={{ __html: highlight(s.code) }} />
        </div>
      ))}
    </div>
  );
}
