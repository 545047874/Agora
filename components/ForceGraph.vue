<script setup lang="ts">
import { ref, watch, onBeforeUnmount, shallowRef, triggerRef } from "vue";
import type { relations } from "../graph/relations";
import type { Paper } from "../data/types";
type Point = {
  label: string;
  paper?: Paper;
  index?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
};
const props = defineProps<{
  groups: ReturnType<typeof relations>;
  current: string;
}>();
const emit = defineEmits(["jump", "filter"]);
const nodes = shallowRef<Point[]>([]),
  edges = shallowRef<[number, number][]>([]);
const scale = ref(1),
  x = ref(0),
  y = ref(0),
  svg = ref<SVGSVGElement>();
const limited = ref(false);
let drag: { index: number; x: number; y: number; moved: boolean } | undefined;
let frame = 0,
  steps = 0;
function fit() {
  x.value = y.value = 0;
  scale.value = 1;
}
function build() {
  fit();
  drag = undefined;
  const list: Point[] = [],
    links: [number, number][] = [];
  const ids = new Map<string, number>();
  function add(label: string, paper?: Paper, index?: number) {
    const a = list.length * 2.4;
    return (
      list.push({
        label,
        paper,
        index,
        x: 400 + 180 * Math.cos(a),
        y: 215 + 120 * Math.sin(a),
        vx: 0,
        vy: 0,
      }) - 1
    );
  }
  limited.value = false;
  outer: for (const group of props.groups) {
    if (list.length >= 119) {
      limited.value = true;
      break;
    }
    const hub = add(group.topic);
    for (const { paper } of group.rows) {
      if (list.length >= 120) {
        limited.value = true;
        break outer;
      }
      const id = add(paper.title, paper);
      ids.set(paper.id, id);
      links.push([hub, id]);
    }
  }
  for (const group of props.groups)
    for (const { paper, related } of group.rows) {
      const from = ids.get(paper.id);
      if (from === undefined) continue;
      for (const other of related) {
        const to = ids.get(other.id);
        if (to !== undefined && to > from) links.push([from, to]);
      }
      for (const [i, note] of paper.notes.entries()) {
        if (list.length >= 120) {
          limited.value = true;
          break;
        }
        links.push([
          from,
          add(note.note || paper.body.slice(note.start, note.end), paper, i),
        ]);
      }
    }
  nodes.value = list;
  edges.value = links;
  animate();
}
function animate() {
  cancelAnimationFrame(frame);
  steps = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 80;
  for (let i = 0; i < 36; i++) tick();
  if (steps) frame = requestAnimationFrame(loop);
}
function loop() {
  tick();
  triggerRef(nodes);
  if (--steps > 0) frame = requestAnimationFrame(loop);
}
function tick() {
  const list = nodes.value;
  function force(a: Point, b: Point, spring: boolean) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d = Math.max(Math.hypot(dx, dy), 1);
    const k = (spring ? (d - 115) * 0.035 : -Math.min(10, 9600 / (d * d))) / d;
    a.vx += dx * k;
    a.vy += dy * k;
    b.vx -= dx * k;
    b.vy -= dy * k;
  }
  for (let i = 0; i < list.length; i++)
    for (let j = 0; j < i; j++) force(list[i], list[j], false);
  for (const [i, j] of edges.value) force(list[i], list[j], true);
  list.forEach((n, i) => {
    n.vx = (n.vx + (400 - n.x) * 0.009) * 0.74;
    n.vy = (n.vy + (210 - n.y) * 0.015) * 0.74;
    if (i !== drag?.index) {
      n.x = Math.min(724, Math.max(76, n.x + n.vx));
      n.y = Math.min(384, Math.max(32, n.y + n.vy));
    }
  });
}
function zoom(delta: number) {
  scale.value = Math.min(3, Math.max(0.6, scale.value + delta));
}
function start(e: PointerEvent, i = -1) {
  if (!e.isPrimary) return;
  svg.value!.setPointerCapture(e.pointerId);
  drag = { index: i, x: e.clientX, y: e.clientY, moved: false };
}
function move(e: PointerEvent) {
  if (!drag || !e.isPrimary) return;
  const ratio = svg.value!.getScreenCTM()!.a;
  const dx = (e.clientX - drag.x) / ratio,
    dy = (e.clientY - drag.y) / ratio;
  if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
  drag.moved = true;
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (drag.index < 0) {
    x.value += dx;
    y.value += dy;
  } else {
    const node = nodes.value[drag.index];
    node.x += dx / scale.value;
    node.y += dy / scale.value;
    steps = 50;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(loop);
  }
}
function go(n: Point) {
  if (n.paper) emit("jump", n.paper, n.index);
  else emit("filter", n.label);
}
function end() {
  if (drag && !drag.moved && drag.index >= 0) go(nodes.value[drag.index]);
  drag = undefined;
}
watch(() => props.groups, build, { immediate: true });
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>
<template>
  <div class="controls">
    <small>● 主题　◉ 文章　<span>● 摘录</span></small>
    <div>
      <button aria-label="缩小图谱" @click="zoom(-0.2)">−</button
      ><button @click="fit">复位</button
      ><button aria-label="放大图谱" @click="zoom(0.2)">＋</button>
    </div>
  </div>
  <svg
    ref="svg"
    viewBox="0 0 800 430"
    aria-label="力导向知识图谱"
    @wheel.prevent="zoom($event.deltaY > 0 ? -0.12 : 0.12)"
    @pointerdown="start($event)"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="drag = undefined"
  >
    <g
      :transform="
        'translate(' +
        (x + 400) +
        ' ' +
        (y + 215) +
        ') scale(' +
        scale +
        ') translate(-400 -215)'
      "
    >
      <line
        v-for="([i, j], k) in edges"
        :key="'l' + k"
        :x1="nodes[i].x"
        :y1="nodes[i].y"
        :x2="nodes[j].x"
        :y2="nodes[j].y"
        :class="{
          linked:
            nodes[i].paper && nodes[j].paper && nodes[j].index === undefined,
        }"
      />
      <g
        v-for="(n, i) in nodes"
        :key="i"
        :transform="'translate(' + n.x + ' ' + n.y + ')'"
        role="button"
        :aria-label="n.label"
        tabindex="0"
        @keydown.enter="go(n)"
        @pointerdown.stop="start($event, i)"
      >
        <title>{{ n.label }}</title>
        <circle
          :r="n.paper ? (n.index === undefined ? 11 : 7) : 16"
          :fill="
            !n.paper ? '#155b49' : n.index === undefined ? '#fff' : '#f5c960'
          "
          :stroke="n.paper?.id === current ? '#00775e' : '#80aa9f'"
          stroke-width="2"
        />
        <text y="32" text-anchor="middle">
          {{ n.label.length > 15 ? n.label.slice(0, 14) + "…" : n.label }}
        </text>
      </g>
    </g>
  </svg>
  <small
    >{{
      limited ? "仅显示前 120 个节点，可搜索缩小范围。" : ""
    }}拖动节点或画布，点击主题筛选，点击文章或摘录定位。</small
  >
</template>
<style scoped>
.controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.controls span {
  color: #956312;
}
svg {
  display: block;
  width: 100%;
  background: #f2f7f5;
  touch-action: none;
  user-select: none;
  cursor: grab;
  border-radius: 10px;
  margin-bottom: 10px;
}
line {
  stroke: #9dbab2;
  stroke-width: 1.5;
}
.linked {
  stroke: #288d73;
  stroke-dasharray: 5 3;
}
g[role] {
  cursor: pointer;
}
text {
  fill: #163c32;
  font-size: 14px;
  stroke: #f2f7f5;
  paint-order: stroke;
  stroke-width: 4px;
}
g[role]:hover circle {
  stroke-width: 5px;
}
</style>
