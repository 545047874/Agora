import type { Paper, Note } from "../data/types";
// DOM Range 与 String.slice 都按 UTF-16 偏移量定位。用所有边界切分，保留重叠区间。
export function splitText({ body, notes }: Paper) {
  const deltas = new Map<number, number>([
    [0, 0],
    [body.length, 0],
  ]);
  for (const { start, end } of notes) {
    deltas.set(start, (deltas.get(start) ?? 0) + 1);
    deltas.set(end, (deltas.get(end) ?? 0) - 1);
  }
  const edges = [...deltas.keys()].sort((a, b) => a - b);
  let depth = 0;
  return edges.slice(0, -1).map((a, i) => {
    depth += deltas.get(a)!;
    return { a, text: body.slice(a, edges[i + 1]), highlight: depth > 0 };
  });
}
export function readSelection(r?: HTMLElement): Note | undefined {
  const s = getSelection();
  if (!s?.rangeCount || !r || !s.toString().trim()) return;
  const range = s.getRangeAt(0);
  if (!r.contains(range.commonAncestorContainer)) return;
  const before = range.cloneRange();
  before.selectNodeContents(r);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  return {
    start,
    end: start + range.toString().length,
    note: "",
  };
}
