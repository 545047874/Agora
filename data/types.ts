export type Note = { start: number; end: number; note: string };
export type Paper = {
  id: string;
  title: string;
  topic: string;
  body: string;
  notes: Note[];
};
export type Draft = Pick<Paper, "title" | "topic" | "body">;
