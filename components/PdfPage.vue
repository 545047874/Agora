<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { openPdf, type Pdf } from "../reader/pdf";
import { db } from "../data/repository";
const emit = defineEmits(["ready"]);
const props = defineProps<{ id: string; page: number }>();
const canvas = ref<HTMLCanvasElement>();
const status = ref("读取原件…");
const zoom = ref(1);
let pdf: Pdf | undefined,
  generation = 0,
  cancel: (() => void) | undefined;
let disposed = false;
async function paint() {
  const el = canvas.value;
  if (!pdf || !el) return;
  const key = ++generation;
  cancel?.();
  status.value = "渲染中…";
  try {
    const page = await pdf.getPage(props.page);
    if (disposed || generation !== key) return;
    const natural = page.getViewport({ scale: 1 });
    const scale = Math.min(
      (1600 * zoom.value) / natural.width,
      4096 / Math.max(natural.width, natural.height),
    );
    const viewport = page.getViewport({ scale });
    el.width = viewport.width;
    el.height = viewport.height;
    const task = page.render({ canvasContext: el.getContext("2d")!, viewport });
    cancel = () => task.cancel();
    await task.promise;
    if (key === generation) {
      status.value = "";
      queueMicrotask(() => emit("ready"));
      cancel = undefined;
      page.cleanup();
    }
  } catch {
    if (key === generation) status.value = "此页无法显示，请切换到文本模式。";
  }
}
onMounted(async () => {
  try {
    const result = await db.pdfs.get(props.id);
    if (!result) throw Error();
    const loaded = await openPdf(result.file);
    if (disposed) {
      await loaded.destroy();
      return;
    }
    pdf = loaded;
    await paint();
  } catch {
    status.value = "原件加载失败，请切换到文本模式。";
  }
});
watch([() => props.page, zoom], paint);
onBeforeUnmount(() => {
  disposed = true;
  generation++;
  cancel?.();
  void pdf?.destroy();
});
</script>
<template>
  <div class="zoom">
    <button aria-label="缩小原页" :disabled="zoom <= 1" @click="zoom -= 0.25">
      −</button
    >{{ zoom * 100 }}%<button
      aria-label="放大原页"
      :disabled="zoom >= 2"
      @click="zoom += 0.25"
    >
      ＋
    </button>
  </div>
  <div class="sheet">
    <p v-if="status">{{ status }}</p>
    <canvas
      ref="canvas"
      v-show="!status"
      :aria-label="'PDF 第 ' + page + ' 页'"
      :style="{ width: zoom * 100 + '%' }"
    />
  </div>
</template>
<style scoped>
.zoom {
  text-align: center;
}
.sheet {
  overflow: auto;
  background: #edf1ee;
  padding: 10px;
}
canvas {
  display: block;
  box-shadow: 0 1px 5px #173e3026;
}
</style>
