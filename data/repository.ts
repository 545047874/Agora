import Dexie, { type EntityTable } from "dexie";
import type { Paper } from "./types";
import { samples } from "./samples";
const db = new Dexie("Agora") as Dexie & { papers: EntityTable<Paper, "id"> };
db.version(1).stores({ papers: "id" });

export async function loadPapers() {
  await db.transaction("rw", db.papers, async () => {
    if (!(await db.papers.count())) await db.papers.bulkPut(samples);
  });
  return db.papers.reverse().toArray();
}
export function storePaper(paper: Paper) {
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
