<script setup lang="ts">
import { ref } from "vue";
const props = defineProps<{
  label: string;
  right?: boolean;
  bounds: { min: number; max: number; width: number };
}>();
const emit = defineEmits(["resize"]);
const drag = ref<{ id: number; x: number; initial: number }>();
function start(e: PointerEvent) {
  if (!e.isPrimary || e.button !== 0) return;
  const el = e.currentTarget as HTMLElement;
  el.setPointerCapture(e.pointerId);
  drag.value = { id: e.pointerId, x: e.clientX, initial: props.bounds.width };
}
function move(e: PointerEvent) {
  const d = drag.value;
  if (d?.id === e.pointerId)
    emit("resize", d.initial + (e.clientX - d.x) * (props.right ? -1 : 1));
}
function keyboard(e: KeyboardEvent) {
  const { width, min, max } = props.bounds;
  const step = (props.right ? -1 : 1) * (e.shiftKey ? 40 : 10);
  const sizes: Record<string, number> = {
    ArrowLeft: width - step,
    ArrowRight: width + step,
    Home: min,
    End: max,
  };
  if (!Object.hasOwn(sizes, e.key)) return;
  e.preventDefault();
  emit("resize", sizes[e.key]);
}
</script>
<template>
  <div
    class="divider"
    :class="{ dragging: drag }"
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    :aria-label="label"
    :aria-valuenow="bounds.width"
    :aria-valuemin="bounds.min"
    :aria-valuemax="bounds.max"
    :title="label + ' · 拖动或使用左右方向键'"
    @pointerdown="start"
    @pointermove="move"
    @lostpointercapture="drag = undefined"
    @keydown="keyboard"
  ></div>
</template>
<style scoped>
.divider {
  align-self: stretch;
  width: 12px;
  margin-left: -6px;
  z-index: 1;
  cursor: col-resize;
  touch-action: none;
  user-select: none;
  position: relative;
}
.divider::before,
.divider::after {
  position: absolute;
  content: "";
  left: 50%;
  transform: translateX(-50%);
  border-radius: 6px;
}
.divider::before {
  height: 100%;
  width: 2px;
}
.divider::after {
  height: 38px;
  width: 4px;
  top: calc(50% - 19px);
  background: #aec4b9;
}
.divider:is(:hover, :focus-visible, .dragging)::before {
  background: #95bbaa;
}
.divider:is(:hover, :focus-visible, .dragging)::after {
  background: var(--pine);
}
</style>
