import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const b = await chromium.launch();
try {
  const p = await b.newPage();
  p.setDefaultTimeout(5000);
  await p.setContent("<h1>Backup PDF</h1>");
  const pdf = await p.pdf();
  await p.goto("http://127.0.0.1:5173/");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.waitForSelector("article");
  await click("备份恢复");
  const done = p.waitForEvent("download");
  await click("下载完整备份");
  const data = JSON.parse(await readFile(await (await done).path(), "utf8"));
  const send = (obj) =>
    p.getByLabel("选择备份文件").setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(obj)),
    });
  await send({ format: "bad" });
  await p.getByText(/无法读取备份/).waitFor();
  const paper = {
    id: "example",
    title: "Imported file",
    body: "Backup PDF",
    notes: [],
    topic: "Testing",
    offsets: [0],
    memo: "## Restored",
  };
  data.papers.push(paper);
  data.pdfs.push({ id: paper.id, data: pdf.toString("base64") });
  data.words.push({
    key: "backup",
    term: "Backup",
    context: "Backup PDF",
    title: paper.title,
    paperId: paper.id,
    start: 0,
    meaning: "备份",
    level: 2,
    due: 1,
  });
  data.chats.push({
    paperId: paper.id,
    id: "c",
    source: paper.body,
    turns: [{ question: "Q", answer: "A" }],
    updated: 1,
  });
  // A damaged record must never reach the restore confirmation.
  for (const corrupt of [
    (archive) => archive.papers.push(paper),
    (archive) =>
      archive.papers.at(-1).notes.push({ start: 0, end: 100, note: "" }),
    (archive) => archive.papers.at(-1).offsets.push(3),
    (archive) => archive.pdfs.pop(),
    (archive) => archive.words[0].start++,
    (archive) => archive.chats[0].turns.pop(),
  ]) {
    const invalid = structuredClone(data);
    corrupt(invalid);
    await send(invalid);
    await p.getByText(/无法读取备份/).waitFor();
    assert.equal(await p.getByText("确认恢复").count(), 0);
  }
  await send(data);
  await p.getByText(/4 篇文章/).waitFor();
  p.once("dialog", (d) => d.accept());
  await click("确认恢复");
  await p.locator("nav button").filter({ hasText: paper.title }).click();
  await p.locator("canvas").waitFor();
  await click("备份恢复");
  const result = p.waitForEvent("download");
  await click("下载完整备份");
  const out = JSON.parse(await readFile(await (await result).path(), "utf8"));
  assert.deepEqual(out.pdfs, data.pdfs);
  assert.deepEqual(out.words, data.words);
  assert.deepEqual(out.chats, data.chats);
  assert.equal(out.papers.find((d) => d.id === paper.id).memo, paper.memo);
} finally {
  await b.close();
}
