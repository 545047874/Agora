import assert from "node:assert/strict";
import { splitText } from "../reader/annotations.ts";
import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
// Reference implementation from the original reader.
function baseline({ body, notes }) {
  const edges = [
    ...new Set([0, body.length, ...notes.flatMap((n) => [n.start, n.end])]),
  ].sort((a, b) => a - b);
  return edges
    .slice(0, -1)
    .map((a, i) => ({
      a,
      text: body.slice(a, edges[i + 1]),
      highlight: notes.some((n) => n.start <= a && n.end > a),
    }));
}
const sample = {
  body: "一二三四五六七八九十".repeat(20000),
  notes: Array.from({ length: 3000 }, (_, i) => ({
    start: i * 60,
    end: i * 60 + (i % 3 === 0 ? 90 : 30),
    note: "",
  })),
};
assert.deepEqual(splitText(sample), baseline(sample));
function median(fn) {
  const time = [];
  for (let i = 0; i < 10; i++) {
    const t = performance.now();
    fn(sample);
    if (i > 0) time.push(performance.now() - t);
  }
  return time.sort((a, b) => a - b)[4].toFixed(2);
}
console.log("Median ms", {
  baseline: median(baseline),
  splitText: median(splitText),
});
const entry = readdirSync("dist/assets").find((n) => /^index\..+\.js$/.test(n));
const bytes = gzipSync(readFileSync("dist/assets/" + entry)).length;
console.log("Entry gzip bytes:", bytes);
assert.ok(bytes < 106 * 1024, "Entry exceeds 106 KiB gzip");
