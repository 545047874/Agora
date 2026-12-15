import type { Note, Paper } from "../data/types";
export type Word = {
  key: string;
  term: string;
  meaning: string;
  context: string;
  paperId: string;
  title: string;
  start: number;
  due: number;
  level: number;
};
export function capture(paper: Paper, note: Note, meaning = ""): Word {
  const raw = paper.body.slice(note.start, note.end);
  const term = raw.trim();
  const start = note.start + raw.indexOf(term);
  const before =
    paper.body
      .slice(Math.max(0, start - 160), start)
      .split(/[.!?。！？\n]/)
      .pop() || "";
  const after =
    paper.body
      .slice(start + term.length, start + term.length + 160)
      .match(/^[^.!?。！？\n]*[.!?。！？]?/)?.[0] || "";
  return {
    key: term.toLowerCase().replace(/\s+/g, " "),
    term,
    meaning,
    context: (before + term + after).trim(),
    paperId: paper.id,
    title: paper.title,
    start,
    due: Date.now(),
    level: 0,
  };
}
export const intervals = [1, 3, 7, 14, 30, 60];
export function schedule(word: Word, remembered: boolean, now: number): Word {
  if (!remembered) return { ...word, level: 0, due: now + 600000 };
  const date = new Date(now);
  date.setDate(date.getDate() + intervals[word.level]);
  return {
    ...word,
    level: Math.min(word.level + 1, intervals.length - 1),
    due: date.getTime(),
  };
}
