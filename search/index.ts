import type { Paper } from "../data/types";
export type DocumentText = Pick<
  Paper,
  "title" | "body" | "topic" | "id" | "offsets"
>;
export type Hit = {
  id: string;
  field: "title" | "topic" | "body";
  start: number;
  text: string;
  before: string;
  after: string;
  page?: number;
};
export type Request =
  | { type: "sync"; added: DocumentText[]; removed: string[] }
  | { type: "query"; version: number; query: string };
export type Reply = { version: number; hits: Hit[] };

// A compact document-level shortlist. Hash collisions only cause extra exact checks.
function pairs(value: string) {
  const text = value.toLowerCase().replace(/ſ/g, "s");
  const keys = new Set<number>();
  for (let i = 1; i < text.length; i++)
    keys.add((text.charCodeAt(i - 1) * 257 + text.charCodeAt(i)) & 65535);
  return keys;
}
export function matchDocuments(docs: Iterable<DocumentText>, query: string) {
  const pattern = new RegExp(
    query.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, "\\$&"),
    "iu",
  );
  const hits: Hit[] = [];
  for (const doc of docs) {
    for (const field of ["body", "title", "topic"] as const) {
      const value = doc[field];
      const match = pattern.exec(value);
      if (!match) continue;
      const start = match.index,
        end = start + match[0].length;
      const page =
        field === "body" && doc.offsets
          ? doc.offsets.filter((offset) => offset <= start).length
          : undefined;
      const from = page ? doc.offsets![page - 1] : 0;
      const until =
        page && doc.offsets![page] !== undefined
          ? doc.offsets![page] - 2
          : value.length;
      hits.push({
        id: doc.id,
        field,
        start,
        text: match[0],
        page,
        before:
          (field === "body" && start - from > 22 ? "…" : "") +
          value.slice(field === "body" ? Math.max(from, start - 22) : 0, start),
        after:
          value.slice(
            end,
            field === "body" ? Math.min(until, end + 36) : until,
          ) + (field === "body" && until - end > 36 ? "…" : ""),
      });
      break;
    }
  }
  return hits;
}
export class SearchIndex {
  private docs = new Map<string, DocumentText>();
  private postings = new Map<number, Set<string>>();
  sync(added: DocumentText[], removed: string[]) {
    if (removed.length) {
      for (const id of removed) this.docs.delete(id);
      for (const [key, ids] of this.postings) {
        for (const id of removed) ids.delete(id);
        if (!ids.size) this.postings.delete(key);
      }
    }
    for (const doc of added) {
      this.docs.set(doc.id, doc);
      for (const key of pairs([doc.title, doc.topic, doc.body].join("\n"))) {
        let ids = this.postings.get(key);
        if (!ids) this.postings.set(key, (ids = new Set()));
        ids.add(doc.id);
      }
    }
  }
  search(query: string) {
    const lists: Set<string>[] = [];
    // Only index fragments with predictable case folding. Verify against the original
    // string for accurate UTF-16 offsets even when a preceding character expands.
    for (const part of query.match(/[a-zA-Z0-9\u4e00-\u9fff]+/g) || []) {
      for (const key of pairs(part)) {
        const ids = this.postings.get(key);
        if (!ids) return [];
        lists.push(ids);
      }
    }
    if (!lists.length) return matchDocuments(this.docs.values(), query);
    lists.sort((a, b) => a.size - b.size);
    const ids = Array.from(lists[0]).filter((id) =>
      lists.every((set) => set.has(id)),
    );
    return matchDocuments(
      ids.map((id) => this.docs.get(id)!),
      query,
    );
  }
}
