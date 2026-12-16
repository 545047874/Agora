import type { Paper, Chat } from "./types";
import { intervals, type Word } from "../reader/vocabulary";

export type Archive = {
  format: "agora-1";
  papers: Paper[];
  words: Word[];
  chats: Chat[];
  pdfs: { id: string; data: string }[];
};

function assertValid(condition: unknown): asserts condition {
  if (!condition) throw Error("文件格式或内容无效");
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function validatePageOffsets(body: string, offsets: number[]) {
  assertValid(Array.isArray(offsets) && offsets[0] === 0);
  // PDF pages are joined with two newlines. Offsets point after the separator.
  for (let page = 1; page < offsets.length; page++) {
    const start = offsets[page];
    assertValid(Number.isInteger(start) && start <= body.length);
    assertValid(start >= offsets[page - 1] + 2);
    assertValid(body.slice(start - 2, start) === "\n\n");
  }
}

function validatePaper(paper: Paper) {
  const { id, title, body, topic, notes, memo, author, sourceUrl, offsets } =
    paper;
  assertValid(isString(id) && id.length > 0);
  assertValid([title, body, topic].every(isString));
  assertValid(
    [memo, author, sourceUrl].every(
      (value) => value === undefined || isString(value),
    ),
  );
  if (sourceUrl) assertValid(/^https?:\/\//i.test(sourceUrl));

  assertValid(Array.isArray(notes));
  for (const { start, end, note } of notes) {
    assertValid(Number.isInteger(start) && Number.isInteger(end));
    assertValid(start >= 0 && start < end && end <= body.length);
    assertValid(isString(note));
  }
  if (offsets !== undefined) validatePageOffsets(body, offsets);
}

function validateChat(chat: Chat, papers: Map<string, Paper>) {
  assertValid(isString(chat.id) && papers.has(chat.paperId));
  assertValid(isString(chat.source) && Number.isFinite(chat.updated));
  assertValid(Array.isArray(chat.turns) && chat.turns.length > 0);
  for (const { question, answer } of chat.turns)
    assertValid(isString(question) && isString(answer));
}

function validateWord(word: Word, papers: Map<string, Paper>) {
  const { key, title, context, meaning, term, level, due, start, paperId } =
    word;
  assertValid([key, title, context, meaning, term].every(isString));
  assertValid(
    Number.isInteger(level) && level >= 0 && level < intervals.length,
  );
  assertValid(Number.isFinite(due) && Number.isInteger(start) && start >= 0);
  assertValid(
    papers.get(paperId)?.body.slice(start, start + term.length) === term,
  );
}

function decodePdfs(pdfs: Archive["pdfs"], papers: Map<string, Paper>) {
  const files = new Map<string, Blob>();
  for (const { id, data } of pdfs) {
    assertValid(papers.get(id)?.offsets && !files.has(id) && isString(data));
    const binary = atob(data);
    assertValid(binary.slice(0, 1024).includes("%PDF-"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    files.set(id, new Blob([bytes], { type: "application/pdf" }));
  }
  for (const paper of papers.values())
    if (paper.offsets) assertValid(files.has(paper.id));
  return files;
}

export function parseArchive(text: string) {
  const json = JSON.parse(text);
  const legacy = Array.isArray(json);
  const data: Archive = legacy
    ? { format: "agora-1", papers: json, chats: [], words: [], pdfs: [] }
    : json;
  assertValid(data?.format === "agora-1");
  assertValid(
    [data.papers, data.chats, data.words, data.pdfs].every(Array.isArray),
  );

  const papers = new Map<string, Paper>();
  for (const paper of data.papers) {
    // Article-only exports have no PDF original, so restore them as plain text.
    if (legacy) delete paper.offsets;
    validatePaper(paper);
    assertValid(!papers.has(paper.id));
    papers.set(paper.id, paper);
  }
  for (const chat of data.chats) validateChat(chat, papers);
  for (const word of data.words) validateWord(word, papers);
  return { data, legacy, files: decodePdfs(data.pdfs, papers) };
}
