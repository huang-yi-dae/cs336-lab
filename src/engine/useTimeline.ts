import { useEffect, useReducer } from 'react';
import type { Timeline } from './timeline';

/** 把 Timeline 绑定到 React：任何 play/step/append 都触发重渲染 */
export function useTimeline<S>(timeline: Timeline<S>): Timeline<S> {
  const [, force] = useReducer((c: number) => c + 1, 0);
  useEffect(() => timeline.subscribe(force), [timeline]);
  return timeline;
}
