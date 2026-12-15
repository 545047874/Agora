<script setup lang="ts">
import { computed, ref, watch, nextTick } from "vue";
import { useLibraryStore } from "../stores/library";
import type { Paper } from "../data/types";
const store = useLibraryStore();
const emit = defineEmits(["open"]);
const strip = ref<HTMLElement>();
const key = "agora.tabs.v1";
function restore() {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(ids))
      return [
        ...new Set<string>(
          ids.filter((id) => store.docs.some((d) => d.id === id)),
        ),
      ];
  } catch {}
  return [];
}
const ids = ref<string[]>(restore());
const papers = computed(() => new Map(store.docs.map((d) => [d.id, d])));
const tabs = computed(() =>
  ids.value.map((id) => papers.value.get(id)).filter((p): p is Paper => !!p),
);
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(ids.value));
  } catch {}
}
watch(
  () => store.doc.id,
  async (id) => {
    if (!ids.value.includes(id)) ids.value.push(id);
    persist();
    await nextTick();
    const active = strip.value?.querySelector<HTMLElement>(
      "[aria-current=page]",
    );
    if (active && strip.value)
      strip.value.scrollLeft =
        active.offsetLeft -
        strip.value.clientWidth / 2 +
        active.offsetWidth / 2;
  },
  { immediate: true },
);
function close(i: number) {
  if (tabs.value.length < 2) return;
  const [closed] = ids.value.splice(i, 1);
  persist();
  if (closed === store.doc.id)
    emit("open", tabs.value[Math.min(i, tabs.value.length - 1)]);
}
</script>
<template>
  <div
    v-if="tabs.length > 1"
    ref="strip"
    class="strip"
    role="group"
    aria-label="阅读标签"
  >
    <div
      v-for="(paper, i) in tabs"
      :key="paper.id"
      :class="{ selected: store.doc.id === paper.id }"
    >
      <button
        class="title"
        :title="paper.title"
        :aria-current="store.doc.id === paper.id ? 'page' : undefined"
        @click="paper.id !== store.doc.id && emit('open', paper)"
      >
        {{ paper.title }}
      </button>
      <button :aria-label="'关闭标签 ' + paper.title" @click="close(i)">
        ×
      </button>
    </div>
  </div>
</template>
<style scoped>
.strip {
  display: flex;
  overflow-x: auto;
  position: relative;
  scrollbar-width: thin;
  background: #f3f7f4;
}
.strip div {
  display: flex;
  flex: none;
  border-right: var(--line);
  border-top: 2px solid transparent;
}
.strip .selected {
  background: white;
  border-top-color: var(--pine);
}
button {
  padding: 8px;
  font-size: 13px;
}
.title {
  max-width: 165px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
