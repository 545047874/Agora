<script setup lang="ts">
import { ref, nextTick } from "vue";

import { useLibraryStore } from "../stores/library";
let tools: typeof import("../editor/markdown");
const store = useLibraryStore();
const dialog = ref<HTMLDialogElement>(),
  editor = ref<HTMLElement>();
const text = ref(""),
  mode = ref<"rich" | "source" | "preview">("rich");
const dirty = ref(false),
  busy = ref(false);
async function change(next: typeof mode.value) {
  if (mode.value === "rich" && dirty.value && editor.value)
    text.value = tools.markdown(editor.value);
  mode.value = next;
  dirty.value = false;
  await nextTick();
  if (next !== "source" && editor.value) tools.render(editor.value, text.value);
}
async function open() {
  tools = await import("../editor/markdown");
  text.value = store.doc.memo || "";
  dirty.value = false;
  dialog.value?.showModal();
  await change("rich");
}
function sync() {
  if (mode.value === "rich" && dirty.value && editor.value)
    text.value = tools.markdown(editor.value);
}
function close() {
  sync();
  if (
    !busy.value &&
    (text.value === (store.doc.memo || "") || confirm("放弃未保存的修改？"))
  )
    dialog.value?.close();
}
async function save() {
  sync();
  busy.value = true;
  try {
    if (await store.saveMemo(text.value)) dialog.value?.close();
  } finally {
    busy.value = false;
  }
}
function format(command: string, value?: string) {
  editor.value?.focus();
  document.execCommand(command, false, value);
  dirty.value = true;
}
function download() {
  sync();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text.value], { type: "text/markdown;charset=utf-8" }),
  );
  a.download = store.doc.title + ".md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
defineExpose({ open });
</script>
<template>
  <dialog ref="dialog" aria-label="阅读笔记" @cancel.prevent="close">
    <div class="actions">
      <h3>阅读笔记</h3>
      <button @click="close">关闭</button>
    </div>
    <p>{{ store.doc.title }}</p>
    <div class="toolbar">
      <button :aria-pressed="mode === 'rich'" @click="change('rich')">
        富文本
      </button>
      <button :aria-pressed="mode === 'source'" @click="change('source')">
        Markdown
      </button>
      <button :aria-pressed="mode === 'preview'" @click="change('preview')">
        预览
      </button>
    </div>
    <div v-if="mode === 'rich'" class="toolbar" @mousedown.prevent>
      <button @click="format('formatBlock', 'h2')">标题</button>
      <button @click="format('formatBlock', 'p')">正文</button>
      <button @click="format('bold')">加粗</button>
      <button @click="format('italic')">斜体</button>
      <button @click="format('insertUnorderedList')">列表</button>
      <button @click="format('formatBlock', 'blockquote')">引用</button>
    </div>
    <textarea
      v-if="mode === 'source'"
      aria-label="Markdown 源码"
      v-model="text"
    />
    <div
      v-else
      ref="editor"
      class="editor"
      :contenteditable="mode === 'rich'"
      @input="dirty = true"
      @paste.prevent="
        format('insertText', $event.clipboardData?.getData('text/plain'))
      "
      @drop.prevent
    ></div>
    <p v-if="store.error" role="alert">{{ store.error }}</p>
    <div class="actions">
      <button @click="download">导出 Markdown</button
      ><button class="primary" :disabled="busy" @click="save">保存笔记</button>
    </div>
  </dialog>
</template>
<style scoped>
dialog {
  width: min(730px, 94vw);
  overflow-wrap: anywhere;
}
h3 {
  font-size: 18px;
  color: var(--pine);
  margin: 0;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.editor,
textarea {
  height: 40vh;
  overflow: auto;
  padding: 16px;
  border: var(--line);
  border-radius: 8px;
  margin: 10px 0;
  line-height: 1.65;
}
textarea {
  font-family: monospace;
}
.editor :deep(strong) {
  display: inline;
  font: inherit;
  font-weight: bold;
  letter-spacing: normal;
}
.editor :deep(b) {
  display: inline;
}
.editor :deep(blockquote) {
  border-left: 3px solid var(--pine);
  padding-left: 14px;
  margin-left: 6px;
}
.editor :deep(pre) {
  white-space: pre-wrap;
  background: #edf5f0;
  padding: 10px;
}
</style>
