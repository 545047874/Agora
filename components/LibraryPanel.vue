<script setup lang="ts">
import { useSearch } from "../search/useSearch";
import type { Paper } from "../data/types";
import { computed, ref, watch } from "vue";
import { useVocabulary } from "../stores/vocabulary";
import { useLibraryStore } from "../stores/library";
import { storeToRefs } from "pinia";
const vocabulary = useVocabulary();
const { docs, doc } = storeToRefs(useLibraryStore());
defineProps<{ open: boolean }>();
const emit = defineEmits([
  "locate",
  "choose",
  "graph",
  "research",
  "vocabulary",
]);
const q = ref("");
const search = ref<HTMLInputElement>();
defineExpose({
  focus: () => search.value?.focus(),
  reset: () => (q.value = ""),
});
const { results, hits, busy, query, fallback } = useSearch(docs, q);
const rows = computed(() =>
  results.value.map((d) => ({ d, hit: hits.value.get(d.id) })),
);
let pending = "";
function first(event: KeyboardEvent) {
  if (event.isComposing || !query.value) return;
  event.preventDefault();
  if (busy.value) pending = query.value;
  else if (results.value.length) openResult(results.value[0]);
}
watch(query, () => {
  pending = "";
});
watch(busy, (working) => {
  if (!working && pending && pending === query.value && results.value.length)
    openResult(results.value[0]);
  if (!working) pending = "";
});
function openResult(paper: Paper) {
  const hit = hits.value.get(paper.id);
  if (hit?.field === "body") emit("locate", hit);
  else emit("choose", paper);
}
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
      placeholder="搜索标题、主题、正文…"
      aria-label="搜索资料"
      v-model="q"
      maxlength="256"
      @keydown.enter="first"
      @keydown.esc="q = ''"
    />
    <button @click="$emit('research')">知识库问答</button>
    <button @click="$emit('graph')">知识图谱</button>
    <button @click="$emit('vocabulary')">
      英语生词本
      <span v-if="vocabulary.due.length">
        · {{ vocabulary.due.length }} 待复习</span
      >
    </button>
    <h4 aria-live="polite">
      {{
        busy
          ? "正在搜索…"
          : (query ? "匹配资料" : "全部资料") + "　" + results.length
      }}
    </h4>
    <small v-if="fallback && query">当前使用兼容搜索</small>
    <button
      v-for="{ d, hit } in rows"
      :key="d.id"
      :class="{
        current: doc.id === d.id,
      }"
      @click="openResult(d)"
    >
      <template v-if="hit?.field === 'title'"
        >{{ hit.before }}<mark>{{ hit.text }}</mark
        >{{ hit.after }}</template
      >
      <template v-else>{{ d.title }}</template>
      <span v-if="hit?.field === 'body'" class="snippet"
        >{{ hit.before }}<mark>{{ hit.text }}</mark
        >{{ hit.after }}</span
      >
      <small
        ><template v-if="hit?.page">第 {{ hit.page }} 页 · </template
        ><template v-if="hit?.field === 'topic'"
          >{{ hit.before }}<mark>{{ hit.text }}</mark
          >{{ hit.after }}</template
        ><template v-else>{{ d.topic }}</template
        >　/　{{ d.notes.length }} 条摘录</small
      >
    </button>
    <p v-if="!busy && !results.length">没有匹配的文章</p>
    <footer>仅保存在当前浏览器</footer>
  </nav>
</template>

<style scoped>
.snippet {
  display: block;
  font-size: 13px;
  line-height: 1.5;
  font-weight: 400;
  margin-top: 7px;
  white-space: normal;
  color: #425950;
}
mark {
  background: #ffe9a1;
  color: #213c32;
  border-radius: 2px;
}
</style>
