import type { Vector } from "../research/retrieve";
import type { Word } from "../reader/vocabulary";
import Dexie, { type EntityTable } from "dexie";
import type { Paper, Chat } from "./types";
import { samples } from "./samples";
export const db = new Dexie("Agora") as Dexie & {
  words: EntityTable<Word, "key">;
  vectors: EntityTable<Vector, "key">;
  pdfs: EntityTable<{ id: string; file: Blob }, "id">;
  papers: EntityTable<Paper, "id">;
  chats: EntityTable<Chat, "id">;
};
db.version(1).stores({ papers: "id" });
db.version(2).stores({ chats: "id,paperId" });

db.version(3).stores({ pdfs: "id" });
db.version(4).stores({ vectors: "key" });
db.version(5).stores({ words: "key,due" });
export async function loadPapers() {
  await db.transaction("rw", db.papers, async () => {
    if (!(await db.papers.count())) await db.papers.bulkPut(samples);
  });
  return db.papers.reverse().toArray();
}
export function storePaper(paper: Paper, file?: File) {
  if (file)
    return db.transaction("rw", db.pdfs, db.papers, async () => {
      await db.pdfs.put({ id: paper.id, file });
      await db.papers.put(paper);
    });
  return db.papers.put(structuredClone(paper));
}
export function exportPapers(papers: Paper[]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(papers, null, 2)], {
      type: "application/json",
    }),
  );
  a.download = "Agora.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
