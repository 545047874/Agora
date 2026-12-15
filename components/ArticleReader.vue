<script setup lang="ts">
import AssistantDialog from "./AssistantDialog.vue";
import { computed, ref } from "vue";
import type { Paper, Note } from "../data/types";
import { splitText, readSelection } from "../reader/annotations";
const assistant = ref<InstanceType<typeof AssistantDialog>>();
const props = defineProps<{ doc: Paper; active: number }>();
const emit = defineEmits(["highlight", "notes"]);
const reader = ref<HTMLElement>(),
  viewport = ref<HTMLElement>();
const size = ref(19);
const selection = ref<Note>();
const segments = computed(() => splitText(props.doc));
function select() {
  selection.value = readSelection(reader.value);
}
function highlight(edit: boolean) {
  if (!selection.value) return;
  emit("highlight", selection.value, edit);
  selection.value = undefined;
  getSelection()?.removeAllRanges();
}
function saveTranslation(text: string) {
  if (!selection.value) return;
  selection.value.note = text;
  highlight(false);
}
function reset() {
  selection.value = undefined;
  viewport.value?.scrollTo(0, 0);
}
function locate(start: number) {
  reader.value
    ?.querySelector("#s" + start)
    ?.scrollIntoView({ block: "center" });
}
defineExpose({ reset, locate });
</script>
<template>
  <main ref="viewport">
    <div class="bar">
      <span>{{ doc.topic }}</span
      ><button @click="assistant?.open(doc.body)">AI 问答</button><b></b
      ><button aria-label="缩小字号" @click="size = Math.max(15, size - 2)">
        A−</button
      ><button aria-label="放大字号" @click="size = Math.min(29, size + 2)">
        A＋</button
      ><button @click="$emit('notes')">批注 {{ doc.notes.length }}</button>
    </div>
    <article>
      <h1>{{ doc.title }}</h1>
      <small
        >{{ doc.id.length === 1 ? "Agora 双语练习" : "个人导入" }}　 /　
        选中文字即可高亮或批注</small
      >
      <div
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
      ><button @mousedown.prevent @click="highlight(false)">高亮</button
      ><button @mousedown.prevent @click="highlight(true)">写批注</button
      ><button @click="selection = undefined">×</button>
    </div>
    <AssistantDialog
      :paper-id="doc.id"
      :key="doc.id"
      ref="assistant"
      @translated="saveTranslation"
    />
  </main>
</template>
