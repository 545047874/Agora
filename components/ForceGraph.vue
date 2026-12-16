<script setup lang="ts">
import {
  computed,
  ref,
  watch,
  onBeforeUnmount,
  shallowRef,
  triggerRef,
} from "vue";
import {
  buildGraph,
  stepLayout,
  NODE_LIMIT,
  type GraphNode,
  type Edge,
  type TopicGroups,
} from "../graph/layout";

const props = defineProps<{ groups: TopicGroups; current: string }>();
const emit = defineEmits(["jump", "filter"]);
const nodes = shallowRef<GraphNode[]>([]);
const edges = shallowRef<Edge[]>([]);
const limited = ref(false);
const svg = ref<SVGSVGElement>();
const scale = ref(1);
const panX = ref(0);
const panY = ref(0);
const transform = computed(
  () =>
    `translate(${panX.value + 400} ${panY.value + 215}) scale(${scale.value}) translate(-400 -215)`,
);

let drag: { index: number; x: number; y: number; moved: boolean } | undefined;
let frame = 0;
let remainingSteps = 0;

function resetView() {
  panX.value = panY.value = 0;
  scale.value = 1;
}

function rebuildGraph() {
  resetView();
  drag = undefined;
  const graph = buildGraph(props.groups);
  nodes.value = graph.nodes;
  edges.value = graph.edges;
  limited.value = graph.limited;

  // Settle initial positions before the first paint, even with motion disabled.
  cancelAnimationFrame(frame);
  for (let i = 0; i < 36; i++) stepLayout(nodes.value, edges.value);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) animate(80);
}

function animate(steps: number) {
  cancelAnimationFrame(frame);
  remainingSteps = steps;
  frame = requestAnimationFrame(renderFrame);
}

function renderFrame() {
  stepLayout(nodes.value, edges.value, drag?.index);
  triggerRef(nodes);
  if (--remainingSteps > 0) frame = requestAnimationFrame(renderFrame);
}

function zoom(delta: number) {
  scale.value = Math.min(3, Math.max(0.6, scale.value + delta));
}
function startDrag(e: PointerEvent, i = -1) {
  if (!e.isPrimary) return;
  svg.value!.setPointerCapture(e.pointerId);
  drag = { index: i, x: e.clientX, y: e.clientY, moved: false };
}
function moveDrag(e: PointerEvent) {
  if (!drag || !e.isPrimary) return;
  const ratio = svg.value!.getScreenCTM()!.a;
  const dx = (e.clientX - drag.x) / ratio,
    dy = (e.clientY - drag.y) / ratio;
  if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
  drag.moved = true;
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (drag.index < 0) {
    panX.value += dx;
    panY.value += dy;
  } else {
    const node = nodes.value[drag.index];
    node.x += dx / scale.value;
    node.y += dy / scale.value;
    animate(50);
  }
}
function activateNode(node: GraphNode) {
  if (node.paper) emit("jump", node.paper, node.noteIndex);
  else emit("filter", node.label);
}
function endDrag() {
  if (drag && !drag.moved && drag.index >= 0)
    activateNode(nodes.value[drag.index]);
  drag = undefined;
}
watch(() => props.groups, rebuildGraph, { immediate: true });
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>
<template>
  <div class="controls">
    <small>● 主题　◉ 文章　<span>● 摘录</span></small>
    <div>
      <button aria-label="缩小图谱" @click="zoom(-0.2)">−</button
      ><button @click="resetView">复位</button
      ><button aria-label="放大图谱" @click="zoom(0.2)">＋</button>
    </div>
  </div>
  <svg
    ref="svg"
    viewBox="0 0 800 430"
    aria-label="力导向知识图谱"
    @wheel.prevent="zoom($event.deltaY > 0 ? -0.12 : 0.12)"
    @pointerdown="startDrag($event)"
    @pointermove="moveDrag"
    @pointerup="endDrag"
    @pointercancel="drag = undefined"
  >
    <g :transform="transform">
      <line
        v-for="([i, j], k) in edges"
        :key="'l' + k"
        :x1="nodes[i].x"
        :y1="nodes[i].y"
        :x2="nodes[j].x"
        :y2="nodes[j].y"
        :class="{
          linked:
            nodes[i].paper &&
            nodes[j].paper &&
            nodes[j].noteIndex === undefined,
        }"
      />
      <g
        v-for="(node, i) in nodes"
        :key="i"
        :transform="'translate(' + node.x + ' ' + node.y + ')'"
        role="button"
        :aria-label="node.label"
        tabindex="0"
        @keydown.enter="activateNode(node)"
        @pointerdown.stop="startDrag($event, i)"
      >
        <title>{{ node.label }}</title>
        <circle
          :r="node.paper ? (node.noteIndex === undefined ? 11 : 7) : 16"
          :fill="
            !node.paper
              ? '#155b49'
              : node.noteIndex === undefined
                ? '#fff'
                : '#f5c960'
          "
          :stroke="node.paper?.id === current ? '#00775e' : '#80aa9f'"
          stroke-width="2"
        />
        <text y="32" text-anchor="middle">
          {{
            node.label.length > 15 ? node.label.slice(0, 14) + "…" : node.label
          }}
        </text>
      </g>
    </g>
  </svg>
  <small
    >{{
      limited ? `仅显示前 ${NODE_LIMIT} 个节点，可搜索缩小范围。` : ""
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
