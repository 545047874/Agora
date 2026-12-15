import type { Paper } from "../data/types";

// Exact, unambiguous titles only. Rebuild on edits so the graph never needs a second database.
export function relations(papers: Paper[], query: string) {
  const titles = new Map<string, Paper | null>();
  const links = new Map<Paper, Set<Paper>>();
  for (const paper of papers) {
    titles.set(paper.title, titles.has(paper.title) ? null : paper);
    links.set(paper, new Set());
  }
  for (const paper of papers) {
    for (const { note } of paper.notes) {
      for (const match of note.matchAll(/\[\[([^\[\]\n]+)\]\]/g)) {
        const target = titles.get(match[1].trim());
        if (target && target !== paper) {
          links.get(paper)?.add(target);
          links.get(target)?.add(paper);
        }
      }
    }
  }
  const needle = query.trim().toLowerCase();
  const groups = new Map<string, { paper: Paper; related: Paper[] }[]>();
  for (const paper of papers) {
    if (
      needle &&
      ![
        paper.title,
        paper.topic,
        ...paper.notes.flatMap((n) => [
          n.note,
          paper.body.slice(n.start, n.end),
        ]),
      ].some((t) => t.toLowerCase().includes(needle))
    )
      continue;
    if (!groups.has(paper.topic)) groups.set(paper.topic, []);
    groups
      .get(paper.topic)!
      .push({ paper, related: Array.from(links.get(paper)!) });
  }
  return Array.from(groups, ([topic, rows]) => ({ topic, rows }));
}
