<script setup lang="ts">
import Notebook from "./Notebook.vue";
import { ref } from "vue";
import type { Paper } from "../data/types";
defineProps<{ doc: Paper; open: boolean }>();
const emit = defineEmits(["locate", "edit", "remove"]);
const notebook = ref<InstanceType<typeof Notebook>>();
const panel = ref<HTMLElement>();
function reveal(index: number, edit: boolean) {
  const el = panel.value?.querySelector("#note" + index);
  el?.scrollIntoView({ block: "nearest" });
  if (edit) el?.querySelector("textarea")?.focus();
}
function input(i: number, event: Event) {
  emit("edit", i, (event.target as HTMLTextAreaElement).value);
}
defineExpose({
  reveal,
  focus: () => panel.value?.querySelector("textarea")?.focus(),
});
</script>
<template>
  <aside
    ref="panel"
    :class="{
      show: open,
    }"
  >
    <button
      class="primary"
      style="margin-bottom: 16px"
      @click="notebook?.open()"
    >
      {{ doc.memo ? "编辑阅读笔记" : "写阅读笔记" }}
    </button>
    <Notebook ref="notebook" />
    <h3>
      摘录与批注 <small>{{ doc.notes.length }}</small>
    </h3>
    <p v-if="!doc.notes.length">选中原文，留下第一条摘录。</p>
    <div
      v-for="(n, i) in doc.notes"
      :key="doc.id + '-' + i"
      :id="'note' + i"
      class="note"
    >
      <button class="quote" @click="$emit('locate', i)">
        {{ doc.body.slice(n.start, n.end) }}
      </button>
      <textarea
        rows="3"
        aria-label="批注内容"
        :value="n.note"
        @input="input(i, $event)"
        placeholder="写下你的想法…"
      ></textarea>
      <div class="actions">
        <button @click="$emit('locate', i)">定位原文 ↗</button
        ><button @click="$emit('remove', i)">移除</button>
      </div>
    </div>
  </aside>
</template>
