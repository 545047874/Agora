<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from "vue";
import { ask } from "../ai/stream";
import { retrieve, type Passage } from "../research/retrieve";
import { useLibraryStore } from "../stores/library";
const library = useLibraryStore();
const emit = defineEmits(["jump"]);
const dialog = ref<HTMLDialogElement>();
const scope = ref(""),
  query = ref(""),
  answer = ref(""),
  status = ref(""),
  busy = ref(false);
const results = ref<Passage[]>([]);
let task: AbortController | undefined;
function stop() {
  if (!task) return;
  task.abort();
  task = undefined;
  busy.value = false;
  status.value = "已停止";
}
onBeforeUnmount(stop);
function clear() {
  if (!busy.value) {
    results.value = [];
    answer.value = status.value = "";
  }
}
function jump(item: Passage) {
  dialog.value?.close();
  emit("jump", item);
}
const parts = computed(() =>
  answer.value.split(/(\[\d+\])/).map((value) => {
    const match = value.match(/^\[(\d+)\]$/);
    return { value, number: match ? Number(match[1]) : undefined };
  }),
);
async function search() {
  if (busy.value || !query.value.trim()) return;
  clear();
  busy.value = true;
  const current = (task = new AbortController());
  const docs = library.docs.filter((d) => !scope.value || scope.value === d.id);
  status.value = "正在加载本地嵌入模型…";
  try {
    const passages = await retrieve(docs, query.value, current.signal, (s) => {
      if (current === task) status.value = s;
    });
    if (current !== task) return;
    results.value = passages;
    const context = passages
      .map(
        (p, i) =>
          "[" +
          (i + 1) +
          "] " +
          p.title.slice(0, 100) +
          (p.page ? " · 第 " + p.page + " 页" : "") +
          "\n" +
          p.text,
      )
      .join("\n\n");
    status.value = "正在根据原文回答…";
    await ask({
      text: context,
      question: query.value,
      research: true,
      signal: current.signal,
      onText(part) {
        if (current === task) answer.value += part;
      },
    });
    if (current === task)
      status.value = answer.value.trim()
        ? ""
        : "未生成回答，可直接查看下方原文。";
  } catch (e) {
    if (task === current)
      status.value = e instanceof Error ? e.message : "检索失败，请重试。";
  } finally {
    if (task === current) {
      busy.value = false;
      task = undefined;
    }
  }
}
defineExpose({ open: () => dialog.value?.showModal() });
</script>
<template>
  <dialog ref="dialog" aria-label="知识库问答" @close="stop">
    <div class="actions">
      <h3>知识库问答</h3>
      <button @click="dialog?.close()">关闭</button>
    </div>
    <small>仅使用本机 Ollama。首次提问会为所选资料的正文建立本地索引。</small>
    <form @submit.prevent="search">
      <textarea
        v-model="query"
        placeholder="想从资料中了解什么？"
        rows="2"
        :disabled="busy"
        maxlength="500"
        @input="clear"
        @keydown.ctrl.enter.prevent="search"
      />
      <div class="actions">
        <select
          v-model="scope"
          aria-label="检索范围"
          :disabled="busy"
          @change="clear"
        >
          <option value="">全部资料（{{ library.docs.length }}）</option>
          <option v-for="d in library.docs" :key="d.id" :value="d.id">
            {{ d.title }}
          </option>
        </select>
        <button v-if="busy" type="button" @click="stop">停止</button>
        <button v-else class="primary" :disabled="!query.trim()">
          检索并回答
        </button>
      </div>
    </form>
    <p role="status">{{ status }}</p>
    <div v-if="answer" class="reply">
      <template v-for="(part, i) in parts" :key="i"
        ><span v-if="part.number === undefined">{{ part.value }}</span
        ><button
          class="cite"
          v-else-if="results[part.number - 1]"
          @click="jump(results[part.number - 1])"
        >
          {{ part.value }}</button
        ><small v-else>〔无效引用〕</small></template
      >
    </div>
    <template v-if="results.length">
      <h4>检索到的原文 · 点击核对</h4>
      <button
        v-for="(item, i) of results"
        :key="i"
        class="source"
        @click="jump(item)"
      >
        <strong
          >[{{ i + 1 }}] {{ item.title }}
          <template v-if="item.page"> · 第 {{ item.page }} 页</template></strong
        >
        <span>{{ item.text }}</span>
      </button>
    </template>
  </dialog>
</template>
<style scoped>
dialog {
  width: min(680px, 94vw);
  max-height: 84vh;
  padding: 24px;
}
h3 {
  margin: 0;
  color: var(--pine);
  font-size: 19px;
}
form {
  margin-top: 18px;
}
textarea,
select {
  border: var(--line);
  border-radius: 8px;
  padding: 10px;
}
select {
  max-width: 55%;
  min-width: 0;
}
.reply {
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.cite {
  color: var(--pine);
  padding: 2px 6px;
  background: #e0f3eb;
  font-weight: bold;
}
.source {
  display: block;
  text-align: left;
  width: 100%;
  margin-top: 10px;
  border: var(--line);
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.source strong {
  display: block;
  width: auto;
  font: 600 14px system-ui;
  letter-spacing: normal;
}
.source span {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  margin-top: 6px;
}
</style>
