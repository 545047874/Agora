import { db } from "./repository";
import { parseArchive, type Archive } from "./archive";

export type BackupPreview = {
  data: Archive;
  files: Map<string, Blob>;
  legacy: boolean;
  conflicts: number;
};

const tables = [db.papers, db.chats, db.words, db.pdfs];

function encodePdf(file: Blob) {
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
    archive.pdfs.push({ id, data: await encodePdf(file) });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(archive)], { type: "application/json" }),
  );
  a.download = "Agora-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export async function inspect(file: File): Promise<BackupPreview> {
  const archive = parseArchive(await file.text());
  const ids = archive.data.papers.map((paper) => paper.id);
  const existing = await db.papers.bulkGet(ids);
  return { ...archive, conflicts: existing.filter(Boolean).length };
}

export async function restore(
  { data, files }: BackupPreview,
  overwrite: boolean,
) {
  await db.transaction("rw", tables, async () => {
    for (const paper of data.papers) {
      const existing = await db.papers.get(paper.id);
      if (existing) {
        // Notes and vocabulary rely on immutable source offsets, even on overwrite.
        const samePages =
          JSON.stringify(existing.offsets) === JSON.stringify(paper.offsets);
        if (existing.body !== paper.body || !samePages)
          throw Error("同一编号对应不同正文，请在新的浏览器环境恢复。");
        if (!overwrite) continue;
      }
      await db.papers.put(paper);
      const file = files.get(paper.id);
      if (file) await db.pdfs.put({ id: paper.id, file });
    }
    for (const chat of data.chats) {
      if (overwrite || !(await db.chats.get(chat.id))) await db.chats.put(chat);
    }
    for (const word of data.words) {
      if (overwrite || !(await db.words.get(word.key)))
        await db.words.put(word);
    }
  });
}
