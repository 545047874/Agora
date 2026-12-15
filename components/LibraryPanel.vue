<script setup lang="ts">
import { computed, ref } from "vue";
import { useVocabulary } from "../stores/vocabulary";
import { useLibraryStore } from "../stores/library";
import { storeToRefs } from "pinia";
const vocabulary = useVocabulary();
const { docs, doc } = storeToRefs(useLibraryStore());
defineProps<{ open: boolean }>();
defineEmits(["choose", "graph", "research", "vocabulary"]);
const q = ref("");
const search = ref<HTMLInputElement>();
defineExpose({
  focus: () => search.value?.focus(),
  reset: () => (q.value = ""),
});
const results = computed(() =>
  docs.value.filter((d) =>
    [d.title, d.body, d.topic]
      .join(" ")
      .toLowerCase()
      .includes(q.value.trim().toLowerCase()),
  ),
);
</script>
<template>
  <nav
    :class="{
      show: open,
    }"
  >
    <input
      ref="search"
      type="search"
      placeholder="搜索标题、正文…"
      aria-label="搜索资料"
      v-model="q"
    />
    <button @click="$emit('research')">知识库问答</button>
    <button @click="$emit('graph')">知识图谱</button>
    <button @click="$emit('vocabulary')">
      英语生词本
      <span v-if="vocabulary.due.length">
        · {{ vocabulary.due.length }} 待复习</span
      >
    </button>
    <h4>全部资料　{{ results.length }}</h4>
    <button
      v-for="d in results"
      :key="d.id"
      :class="{
        current: doc.id === d.id,
      }"
      @click="$emit('choose', d)"
    >
      {{ d.title }}<small>{{ d.topic }}　/　{{ d.notes.length }} 条摘录</small>
    </button>
    <p v-if="!results.length">没有匹配的文章</p>
    <footer>仅保存在当前浏览器</footer>
  </nav>
</template>
