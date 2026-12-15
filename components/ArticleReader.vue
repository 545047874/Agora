<script setup lang="ts">
import { capture } from "../reader/vocabulary";
import ReadingTabs from "./ReadingTabs.vue";
import AssistantDialog from "./AssistantDialog.vue";
import PdfPage from "./PdfPage.vue";
import { computed, ref, watch, nextTick } from "vue";
import type { Paper, Note } from "../data/types";
import { splitText, readSelection } from "../reader/annotations";
const assistant = ref<InstanceType<typeof AssistantDialog>>();
const props = defineProps<{ doc: Paper; active: number; notesOpen: boolean }>();
const emit = defineEmits(["highlight", "notes", "collect", "open"]);
const reader = ref<HTMLElement>(),
  viewport = ref<HTMLElement>();
const size = ref(19);
const selection = ref<Note>();
const page = ref(1),
  original = ref(true);
const start = computed(() => props.doc.offsets?.[page.value - 1] ?? 0);
const end = computed(() =>
  props.doc.offsets?.[page.value] === undefined
    ? props.doc.body.length
    : props.doc.offsets[page.value] - 2,
);
const text = computed(() => props.doc.body.slice(start.value, end.value));
const citation = ref<Note>();
async function showSource(offset: number, length: number) {
  citation.value = { start: offset, end: offset + length, note: "" };
  await nextTick();
  await locate(offset);
}
const segments = computed(() =>
  splitText({
    ...props.doc,
    body: text.value,
    notes: (citation.value
      ? [...props.doc.notes, citation.value]
      : props.doc.notes
    )
      .filter((n) => n.start >= start.value && n.end <= end.value)
      .map((n) => ({
        ...n,
        start: n.start - start.value,
        end: n.end - start.value,
      })),
  }).map((s) => ({ ...s, a: s.a + start.value })),
);
const positions = new Map<
  string,
  { top: number; page: number; original: boolean }
>();
let restoring = false;
watch(
  () => props.doc.id,
  async (id, old) => {
    if (viewport.value)
      positions.set(old, {
        top: viewport.value.scrollTop,
        page: page.value,
        original: original.value,
      });
    const position = positions.get(id);
    page.value = position?.page || 1;
    original.value = position?.original ?? true;
    reset();
    restoring = !!position;
    await nextTick();
    if (id === props.doc.id && restoring && viewport.value)
      viewport.value.scrollTop = position?.top || 0;
  },
);
function pageReady() {
  if (restoring && viewport.value)
    viewport.value.scrollTop = positions.get(props.doc.id)?.top || 0;
  restoring = false;
}
function navigate(n: number) {
  page.value = n;
  reset();
}

function select() {
  const result = readSelection(reader.value);
  selection.value = result
    ? {
        ...result,
        start: result.start + start.value,
        end: result.end + start.value,
      }
    : undefined;
}
function highlight(edit: boolean) {
  if (!selection.value) return;
  emit("highlight", selection.value, edit);
  selection.value = undefined;
  getSelection()?.removeAllRanges();
}
const canCollect = computed(() => {
  const s = selection.value;
  if (!s) return false;
  const term = props.doc.body.slice(s.start, s.end).trim();
  return term.length <= 100 && /[a-z]/i.test(term);
});
function collect(meaning = "") {
  if (!selection.value || !canCollect.value) return;
  emit("collect", capture(props.doc, selection.value, meaning));
  selection.value = undefined;
  getSelection()?.removeAllRanges();
}
function saveTranslation(text: string) {
  if (!selection.value) return;
  selection.value.note = text;
  highlight(false);
}
function reset() {
  restoring = false;
  citation.value = undefined;
  selection.value = undefined;
  viewport.value?.scrollTo(0, 0);
}
async function locate(start: number) {
  restoring = false;
  if (props.doc.offsets) {
    original.value = false;
    page.value = props.doc.offsets.filter((x) => x <= start).length;
    await nextTick();
  }
  reader.value
    ?.querySelector("#s" + start)
    ?.scrollIntoView({ block: "center" });
}
defineExpose({ reset, locate, showSource });
</script>
<template>
  <main ref="viewport">
    <ReadingTabs @open="$emit('open', $event)" />
    <div class="bar">
      <span>{{ doc.topic }}</span
      ><button :disabled="!text.trim()" @click="assistant?.open(text)">
        AI 问答</button
      ><b></b
      ><button aria-label="缩小字号" @click="size = Math.max(15, size - 2)">
        A−</button
      ><button aria-label="放大字号" @click="size = Math.min(29, size + 2)">
        A＋</button
      ><button
        :title="notesOpen ? '收起批注' : '展开批注'"
        :aria-expanded="notesOpen"
        @click="$emit('notes')"
      >
        批注 {{ doc.notes.length }}
      </button>
    </div>
    <div v-if="doc.offsets" class="pager">
      <button :disabled="page === 1" @click="navigate(page - 1)">上一页</button>
      <select
        aria-label="PDF 页码"
        :value="page"
        @change="navigate(Number(($event.target as HTMLSelectElement).value))"
      >
        <option v-for="n in doc.offsets.length" :key="n" :value="n">
          {{ n }} / {{ doc.offsets.length }}
        </option>
      </select>
      <button
        :disabled="page === doc.offsets.length"
        @click="navigate(page + 1)"
      >
        下一页
      </button>
      <button
        @click="
          original = !original;
          reset();
        "
      >
        {{ original ? "文本阅读" : "原版阅读" }}
      </button>
    </div>
    <PdfPage
      @ready="pageReady"
      v-if="doc.offsets && original"
      :key="doc.id"
      :id="doc.id"
      :page="page"
    />
    <article v-else>
      <h1>{{ doc.title }}</h1>
      <div v-if="doc.sourceUrl" class="origin">
        <span v-if="doc.author">{{ doc.author }} · </span
        ><a :href="doc.sourceUrl" target="_blank" rel="noopener noreferrer"
          >查看原文 ↗</a
        >
      </div>
      <small
        >{{ doc.id.length === 1 ? "Agora 双语练习" : "个人导入" }}　 /　
        选中文字即可高亮或批注</small
      >
      <p v-if="!text.trim()">本页没有文字层，请切换原版阅读。</p>
      <div
        v-else
        class="text"
        ref="reader"
        :style="{
          fontSize: size + 'px',
        }"
        @mouseup="select"
        @keyup="select"
        @touchend="select"
      >
        <span
          v-for="s in segments"
          :key="s.a"
          :id="'s' + s.a"
          :class="{
            marked: s.highlight,
            cited: citation && s.a >= citation.start && s.a < citation.end,
            focus: doc.notes[active]?.start === s.a,
          }"
          >{{ s.text }}</span
        >
      </div>
    </article>
    <div v-if="selection" class="tools">
      <button
        @mousedown.prevent
        @click="assistant?.open(doc.body.slice(selection.start, selection.end))"
      >
        提问</button
      ><button
        @mousedown.prevent
        @click="
          assistant?.open(doc.body.slice(selection.start, selection.end), true)
        "
      >
        翻译</button
      ><button v-if="canCollect" @mousedown.prevent @click="collect()">
        收词</button
      ><button @mousedown.prevent @click="highlight(false)">高亮</button
      ><button @mousedown.prevent @click="highlight(true)">写批注</button
      ><button @click="selection = undefined">×</button>
    </div>
    <AssistantDialog
      :paper-id="doc.id"
      :key="doc.id"
      ref="assistant"
      @translated="saveTranslation"
      :can-collect="canCollect"
      @collect="collect"
    />
  </main>
</template>

<style scoped>
.tools {
  display: flex;
  max-width: 96vw;
  flex-wrap: wrap;
  justify-content: center;
}
@media (max-width: 450px) {
  .tools button {
    padding: 10px 7px;
  }
}
.origin {
  margin-bottom: 10px;
}
.origin a {
  color: var(--pine);
}
.text .cited {
  background: #c9eddf;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  border-bottom: var(--line);
  padding: 6px 0;
}
.pager select {
  padding: 6px;
  border: var(--line);
  border-radius: 6px;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
