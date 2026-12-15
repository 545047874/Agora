import { db } from "../data/repository";
import type { Paper } from "../data/types";
export type Passage = {
  id: string;
  title: string;
  page?: number;
  start: number;
  text: string;
};
export type Vector = { key: string; values: Float32Array };

// Offsets are UTF-16 indices into the immutable paper body, never into normalized text.
export function passages(paper: Paper) {
  const result: Passage[] = [];
  const pages = paper.offsets ?? [0];
  pages.forEach((from, i) => {
    const limit =
      pages[i + 1] === undefined ? paper.body.length : pages[i + 1] - 2;
    let start = from;
    while (start < limit) {
      let end = Math.min(limit, start + 680);
      if (end < limit) {
        const boundary = Math.max(
          ...["\n", "。", ". ", "！", "？"].map((s) =>
            paper.body.lastIndexOf(s, end - 1),
          ),
        );
        if (boundary >= start + 300) end = boundary + 1;
        if (/[\uD800-\uDBFF]/.test(paper.body[end - 1])) end--;
      }
      const text = paper.body.slice(start, end);
      if (text.trim())
        result.push({
          id: paper.id,
          title: paper.title,
          page: paper.offsets ? i + 1 : undefined,
          start,
          text,
        });
      if (end === limit) break;
      start = end - 64;
      if (/[\uDC00-\uDFFF]/.test(paper.body[start])) start--;
    }
  });
  return result;
}
async function embed(input: string[], signal: AbortSignal) {
  const res = await fetch("/api/assistant", {
    method: "POST",
    signal,
    headers: { "X-Agora": "reader", "Content-Type": "application/json" },
    body: JSON.stringify({ input }),
  });
  if (!res.ok) throw Error(await res.text());
  const { embeddings } = await res.json();
  if (!Array.isArray(embeddings) || embeddings.length !== input.length)
    throw Error("向量数量异常");
  return embeddings.map((v: number[]) => {
    if (!Array.isArray(v) || !v.length || !v.every(Number.isFinite))
      throw Error("无效的向量");
    const norm = Math.hypot(...v);
    if (!norm) throw Error("空向量");
    return Float32Array.from(v, (x) => x / norm);
  });
}
async function keyFor(text: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return (
    "nomic-v1:" +
    Array.from(new Uint8Array(hash), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("")
  );
}
export async function retrieve(
  papers: Paper[],
  question: string,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  const chunks = papers.flatMap(passages);
  if (!chunks.length)
    throw Error("所选资料没有可检索文字。扫描件需要先提取文字。");
  const [query] = await embed(["search_query: " + question], signal);
  const ranked: { chunk: Passage; score: number }[] = [];
  for (let i = 0; i < chunks.length; i += 12) {
    signal.throwIfAborted();
    const batch = chunks.slice(i, i + 12);
    progress(
      "检索资料 " + Math.min(i + 12, chunks.length) + " / " + chunks.length,
    );
    const input = batch.map(
      (c) => "search_document: " + c.title.slice(0, 100) + "\n" + c.text,
    );
    const keys = await Promise.all(input.map(keyFor));
    const vectors = await db.vectors.bulkGet(keys);
    const missing = input
      .map((_, j) => j)
      .filter((j) => vectors[j]?.values.length !== query.length);
    if (missing.length) {
      const generated = await embed(
        missing.map((j) => input[j]),
        signal,
      );
      const rows = missing.map((j, k) => ({
        key: keys[j],
        values: generated[k],
      }));
      await db.vectors.bulkPut(rows);
      missing.forEach((j, k) => (vectors[j] = rows[k]));
    }
    batch.forEach((chunk, j) => {
      const values = vectors[j]!.values;
      const score = query.reduce((total, x, k) => total + x * values[k], 0);
      ranked.push({ chunk, score });
    });
  }
  ranked.sort((a, b) => b.score - a.score);
  const counts = new Map<string, number>();
  const selected: Passage[] = [];
  for (const { chunk } of ranked) {
    const count = counts.get(chunk.id) || 0;
    if (count >= (papers.length === 1 ? 5 : 2)) continue;
    counts.set(chunk.id, count + 1);
    selected.push(chunk);
    if (selected.length === 5) break;
  }
  return selected;
}
