import type { Paper } from "../data/types";
import type { relations } from "./relations";

export const NODE_LIMIT = 120;
export type GraphNode = {
  label: string;
  paper?: Paper;
  noteIndex?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
};
export type Edge = [from: number, to: number];
export type TopicGroups = ReturnType<typeof relations>;

export function buildGraph(groups: TopicGroups) {
  const nodes: GraphNode[] = [];
  const edges: Edge[] = [];
  const paperIndices = new Map<string, number>();
  let limited = false;

  function addNode(label: string, paper?: Paper, noteIndex?: number) {
    const index = nodes.length;
    const angle = index * 2.4;
    nodes.push({
      label,
      paper,
      noteIndex,
      x: 400 + 180 * Math.cos(angle),
      y: 215 + 120 * Math.sin(angle),
      vx: 0,
      vy: 0,
    });
    return index;
  }

  // Reserve space for at least one paper per topic. Notes use remaining slots.
  for (const group of groups) {
    if (nodes.length + 2 > NODE_LIMIT) {
      limited = true;
      break;
    }
    const topicIndex = addNode(group.topic);
    for (const { paper } of group.rows) {
      if (nodes.length >= NODE_LIMIT) {
        limited = true;
        break;
      }
      const paperIndex = addNode(paper.title, paper);
      paperIndices.set(paper.id, paperIndex);
      edges.push([topicIndex, paperIndex]);
    }
  }

  for (const { rows } of groups) {
    for (const { paper, related } of rows) {
      const from = paperIndices.get(paper.id);
      if (from === undefined) continue;
      // Relations are symmetric. Draw each pair once.
      for (const other of related) {
        const to = paperIndices.get(other.id);
        if (to !== undefined && to > from) edges.push([from, to]);
      }
      for (const [index, note] of paper.notes.entries()) {
        if (nodes.length >= NODE_LIMIT) {
          limited = true;
          break;
        }
        const label = note.note || paper.body.slice(note.start, note.end);
        edges.push([from, addNode(label, paper, index)]);
      }
    }
  }
  return { nodes, edges, limited };
}

function applyForce(a: GraphNode, b: GraphNode, mode: "spring" | "repulsion") {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = Math.max(Math.hypot(dx, dy), 1);
  const strength =
    mode === "spring"
      ? (distance - 115) * 0.035
      : -Math.min(10, 9600 / (distance * distance));
  const factor = strength / distance;
  a.vx += dx * factor;
  a.vy += dy * factor;
  b.vx -= dx * factor;
  b.vy -= dy * factor;
}

export function stepLayout(
  nodes: GraphNode[],
  edges: Edge[],
  draggedIndex?: number,
) {
  for (let i = 0; i < nodes.length; i++) {
    for (let j = 0; j < i; j++) applyForce(nodes[i], nodes[j], "repulsion");
  }
  for (const [from, to] of edges) applyForce(nodes[from], nodes[to], "spring");

  // Attract toward the center, damp velocity, then constrain labels to the viewBox.
  const damping = 0.74;
  nodes.forEach((node, index) => {
    node.vx = (node.vx + (400 - node.x) * 0.009) * damping;
    node.vy = (node.vy + (210 - node.y) * 0.015) * damping;
    if (index === draggedIndex) return;
    node.x = Math.min(724, Math.max(76, node.x + node.vx));
    node.y = Math.min(384, Math.max(32, node.y + node.vy));
  });
}
