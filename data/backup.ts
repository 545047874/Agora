import { db } from "./repository";
import type { Paper, Chat } from "./types";
import type { Word } from "../reader/vocabulary";
type Archive = {
  format: "agora-1";
  papers: Paper[];
  words: Word[];
  chats: Chat[];
  pdfs: { id: string; data: string }[];
};
const tables = [db.papers, db.chats, db.words, db.pdfs];
function encode(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
export async function downloadBackup() {
  const [papers, words, chats, files] = await db.transaction("r", tables, () =>
    Promise.all([
      db.papers.toArray(),
      db.words.toArray(),
      db.chats.toArray(),
      db.pdfs.toArray(),
    ]),
  );
  const archive: Archive = {
    format: "agora-1",
    papers,
    words,
    chats,
    pdfs: [],
  };
  for (const { id, file } of files)
    archive.pdfs.push({ id, data: await encode(file) });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(archive)], { type: "application/json" }),
  );
  a.download = "Agora-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("文件格式或内容无效");
}
function str(s: unknown) {
  return typeof s === "string";
}
export async function inspect(file: File) {
  const json = JSON.parse(await file.text());
  const legacy = Array.isArray(json);
  const data: Archive = legacy
    ? { format: "agora-1", papers: json, chats: [], words: [], pdfs: [] }
    : json;
  check(data.format === "agora-1");
  for (const list of [data.papers, data.chats, data.words, data.pdfs])
    check(Array.isArray(list));
  const ids = new Map<string, Paper>();
  for (const p of data.papers) {
    check(
      str(p.id) &&
        p.id &&
        !ids.has(p.id) &&
        str(p.title) &&
        str(p.body) &&
        str(p.topic) &&
        Array.isArray(p.notes),
    );
    check(
      [p.memo, p.author, p.sourceUrl].every((x) => x === undefined || str(x)),
    );
    if (p.sourceUrl) check(/^https?:\/\//i.test(p.sourceUrl));
    check(
      p.notes.every(
        (n) =>
          Number.isInteger(n.start) &&
          Number.isInteger(n.end) &&
          n.start >= 0 &&
          n.start < n.end &&
          n.end <= p.body.length &&
          str(n.note),
      ),
    );
    if (legacy) delete p.offsets;
    if (p.offsets !== undefined) {
      const pages = p.offsets;
      check(
        Array.isArray(pages) &&
          pages[0] === 0 &&
          pages.every(
            (x, i) =>
              Number.isInteger(x) &&
              x <= p.body.length &&
              (!i ||
                (x >= pages[i - 1] + 2 && p.body.slice(x - 2, x) === "\n\n")),
          ),
      );
    }
    ids.set(p.id, p);
  }
  for (const c of data.chats)
    check(
      str(c.id) &&
        ids.has(c.paperId) &&
        str(c.source) &&
        Number.isFinite(c.updated) &&
        Array.isArray(c.turns) &&
        c.turns.length &&
        c.turns.every((t) => str(t.answer) && str(t.question)),
    );
  for (const w of data.words)
    check(
      [w.key, w.title, w.context, w.meaning, w.term].every(str) &&
        Number.isInteger(w.level) &&
        w.level >= 0 &&
        w.level < 6 &&
        Number.isFinite(w.due) &&
        Number.isInteger(w.start) &&
        w.start >= 0 &&
        ids.get(w.paperId)?.body.slice(w.start, w.start + w.term.length) ===
          w.term,
    );
  const files = new Map<string, Blob>();
  for (const f of data.pdfs) {
    check(ids.get(f.id)?.offsets && str(f.data) && !files.has(f.id));
    const binary = atob(f.data);
    check(binary.slice(0, 1024).includes("%PDF-"));
    files.set(
      f.id,
      new Blob([Uint8Array.from(binary, (c) => c.charCodeAt(0))], {
        type: "application/pdf",
      }),
    );
  }
  check(data.papers.every((p) => !p.offsets || files.has(p.id)));
  const keys = await db.papers.bulkGet([...ids.keys()]);
  return { data, files, legacy, conflicts: keys.filter(Boolean).length };
}
export async function restore(
  bundle: Awaited<ReturnType<typeof inspect>>,
  overwrite: boolean,
) {
  const { data, files } = bundle;
  await db.transaction("rw", tables, async () => {
    for (const p of data.papers) {
      const existing = await db.papers.get(p.id);
      if (existing) {
        if (
          existing.body !== p.body ||
          JSON.stringify(existing.offsets) !== JSON.stringify(p.offsets)
        )
          throw Error("同一编号对应不同正文，请在新的浏览器环境恢复。");
        if (!overwrite) continue;
      }
      await db.papers.put(p);
      const file = files.get(p.id);
      if (file) await db.pdfs.put({ id: p.id, file });
    }
    for (const c of data.chats)
      if (overwrite || !(await db.chats.get(c.id))) await db.chats.put(c);
    for (const w of data.words)
      if (overwrite || !(await db.words.get(w.key))) await db.words.put(w);
  });
}
