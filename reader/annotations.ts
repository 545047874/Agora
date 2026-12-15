import type { Paper, Note } from "../data/types";
// DOM Range 与 String.slice 都按 UTF-16 偏移量定位。用所有边界切分，保留重叠区间。
export function splitText({ body, notes }: Paper) {
  const edges = [
    ...new Set([0, body.length, ...notes.flatMap((n) => [n.start, n.end])]),
  ].sort((a, b) => a - b);
  return edges.slice(0, -1).map((a, i) => ({
    a,
    text: body.slice(a, edges[i + 1]),
    highlight: notes.some((n) => n.start <= a && n.end > a),
  }));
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
