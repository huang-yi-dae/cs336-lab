import type { Snapshot, Trace } from './types';

/**
 * Timeline — 统一时间轴控制器（VCR）。
 * 播放 / 暂停 / 单步前进 / 单步后退 / 跳转 / 重置 / 倍速。
 * 所有实验共用；交互式实验（如 BPE 游戏）在玩家操作时 appendSnapshot。
 */
export class Timeline<S> {
  private trace: Trace<S>;
  private cursor = 0;
  private _playing = false;
  private _speed = 1;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private baseIntervalMs: number;

  constructor(trace: Trace<S>, baseIntervalMs = 420) {
    this.trace = trace;
    this.baseIntervalMs = baseIntervalMs;
  }

  get snapshots(): Snapshot<S>[] {
    return this.trace.snapshots;
  }
  get step(): number {
    return this.cursor;
  }
  /** 最大步号（snapshots.length - 1） */
  get total(): number {
    return this.trace.snapshots.length - 1;
  }
  get playing(): boolean {
    return this._playing;
  }
  get speed(): number {
    return this._speed;
  }
  current(): Snapshot<S> {
    return this.trace.snapshots[Math.min(this.cursor, this.total)];
  }
  at(i: number): Snapshot<S> {
    return this.trace.snapshots[Math.max(0, Math.min(i, this.total))];
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  play(): void {
    if (this._playing || this.cursor >= this.total) return;
    this._playing = true;
    this.timer = setInterval(() => {
      if (this.cursor >= this.total) {
        this.pause();
        return;
      }
      this.cursor += 1;
      this.emit();
    }, this.baseIntervalMs / this._speed);
    this.emit();
  }

  pause(): void {
    if (!this._playing && this.timer === null) return; // 幂等：未在播放时不发通知
    this._playing = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.emit();
  }

  toggle(): void {
    this._playing ? this.pause() : this.play();
  }

  stepForward(): void {
    this.pause();
    if (this.cursor < this.total) this.cursor += 1;
    this.emit();
  }

  stepBack(): void {
    this.pause();
    if (this.cursor > 0) this.cursor -= 1;
    this.emit();
  }

  jumpTo(step: number): void {
    this.pause();
    this.cursor = Math.max(0, Math.min(step, this.total));
    this.emit();
  }

  reset(): void {
    this.pause();
    this.cursor = 0;
    this.emit();
  }

  setSpeed(multiplier: number): void {
    this._speed = Math.max(0.25, multiplier);
    if (this._playing) {
      this.pause();
      this.play();
    } else {
      this.emit();
    }
  }

  /** 交互式实验：追加一个快照（时间轴增长） */
  appendSnapshot(state: S, event: Snapshot<S>['event']): void {
    this.trace.snapshots.push({ step: this.total + 1, state, event });
    this.cursor = this.total;
    this.emit();
  }

  /** 交互式实验：整体替换 trace（如重开一局） */
  replaceTrace(trace: Trace<S>): void {
    this.pause();
    this.trace = trace;
    this.cursor = 0;
    this.emit();
  }
}

export function makeTrace<S>(initial: S): Trace<S> {
  return { snapshots: [{ step: 0, state: initial, event: null }] };
}
