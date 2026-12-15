export type Note = { start: number; end: number; note: string };
export type Paper = {
  id: string;
  title: string;
  topic: string;
  body: string;
  notes: Note[];
};
export type Draft = Pick<Paper, "title" | "topic" | "body">;
export type Turn = { question: string; answer: string };
export type Chat = {
  id: string;
  paperId: string;
  source: string;
  turns: Turn[];
  updated: number;
};
