<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from "vue";
import { useVocabulary } from "../stores/vocabulary";
import { intervals, schedule, type Word } from "../reader/vocabulary";
const store = useVocabulary();
const emit = defineEmits(["locate"]);
const dialog = ref<HTMLDialogElement>();
const mode = ref<"list" | "edit" | "review">("list");
const draft = ref<Word>();
const reveal = ref(false),
  busy = ref(false),
  error = ref(""),
  query = ref("");
const current = computed(() => store.due[0]);
const results = computed(() =>
  store.words.filter((w) =>
    [w.term, w.meaning, w.title].some((s) =>
      s.toLowerCase().includes(query.value.trim().toLowerCase()),
    ),
  ),
);
const existing = computed(() =>
  store.words.some((w) => w.key === draft.value?.key),
);
const timer = window.setInterval(store.refresh, 15000);
onBeforeUnmount(() => clearInterval(timer));
const ready = store.load().catch(() => {
  error.value = "生词本读取失败，请刷新后重试。";
});
function list() {
  mode.value = "list";
  query.value = "";
  draft.value = undefined;
}
function edit(word: Word) {
  draft.value = { ...word };
  mode.value = "edit";
}
async function open(word?: Word) {
  await ready;
  store.refresh();
  list();
  reveal.value = false;
  if (word) {
    const saved = store.words.find((w) => w.key === word.key);
    edit(saved || word);
  }
  dialog.value?.showModal();
}
async function write(action: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await action();
    reveal.value = false;
    if (mode.value === "edit") list();
  } catch {
    error.value = "生词本保存失败，请重试。";
  } finally {
    busy.value = false;
  }
}
function save() {
  if (!draft.value?.meaning.trim()) return;
  const word = { ...draft.value, meaning: draft.value.meaning.trim() };
  write(() => store.save(word));
}
function remove(word: Word) {
  if (confirm("移除生词「" + word.term + "」和复习记录？"))
    write(() => store.remove(word.key));
}
function grade(ok: boolean) {
  if (!current.value || !reveal.value) return;
  const next = schedule(current.value, ok, Date.now());
  write(() => store.save(next));
}
function locate(word: Word) {
  dialog.value?.close();
  emit("locate", { id: word.paperId, start: word.start, text: word.term });
}
function time(w: Word) {
  return w.due <= store.now
    ? "待复习"
    : new Date(w.due).toLocaleString("zh-CN", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}
defineExpose({ open });
</script>
<template>
  <dialog ref="dialog" aria-label="英语生词本">
    <div class="actions">
      <h3>英语生词本</h3>
      <button @click="dialog?.close()">关闭</button>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-if="mode === 'edit' && draft">
      <small>{{
        existing ? "已收藏 · 修改释义会保留原句和复习进度" : "新词卡"
      }}</small>
      <h2>{{ draft.term }}</h2>
      <blockquote>{{ draft.context }}</blockquote>
      <form @submit.prevent="save">
        <textarea
          v-model="draft.meaning"
          rows="3"
          required
          aria-label="释义"
          placeholder="写下这个词在句中的意思…"
        />
        <div class="actions">
          <button type="button" @click="list">返回词表</button>
          <button class="primary" :disabled="busy || !draft.meaning.trim()">
            保存词卡
          </button>
        </div>
      </form>
    </template>
    <template v-else-if="mode === 'review'">
      <div class="actions">
        <button @click="list">返回词表</button
        ><small>待复习 {{ store.due.length }}</small>
      </div>
      <template v-if="current">
        <h2>{{ current.term }}</h2>
        <blockquote>{{ current.context }}</blockquote>
        <button v-if="!reveal" class="primary" @click="reveal = true">
          显示释义
        </button>
        <template v-else>
          <p class="definition">{{ current.meaning }}</p>
          <div class="actions">
            <button :disabled="busy" @click="grade(false)">
              没记住 · 10 分钟</button
            ><button class="primary" :disabled="busy" @click="grade(true)">
              记住了 · {{ intervals[current.level] }} 天
            </button>
          </div>
        </template>
      </template>
      <p v-else>
        本轮复习完成。<span v-if="store.words.length"
          >下次复习 {{ time(store.words[0]) }}</span
        >
      </p>
    </template>
    <template v-else>
      <div class="actions">
        <small>共 {{ store.words.length }} 个词</small
        ><button
          class="primary"
          :disabled="busy || !current"
          @click="
            store.refresh();
            mode = 'review';
            reveal = false;
          "
        >
          开始复习（{{ store.due.length }}）
        </button>
      </div>
      <p v-if="!store.words.length">
        在原文中选中单词或短语，点击「收词」。也可以翻译后将译文存为释义。
      </p>
      <template v-else>
        <input
          type="search"
          v-model="query"
          placeholder="搜索单词、释义或来源"
        />
        <p v-if="!results.length">未找到匹配词卡。</p>
        <div class="entry" v-for="w in results" :key="w.key">
          <div class="actions">
            <h2>{{ w.term }}</h2>
            <small>{{ time(w) }}</small>
          </div>
          <p class="definition">{{ w.meaning }}</p>
          <blockquote>{{ w.context }}</blockquote>
          <button class="source" @click="locate(w)">{{ w.title }} ↗</button>
          <div class="actions">
            <button @click="edit(w)">编辑释义</button
            ><button :disabled="busy" @click="remove(w)">移除生词</button>
          </div>
        </div>
      </template>
    </template>
  </dialog>
</template>
<style scoped>
dialog {
  width: min(560px, 94vw);
  max-height: 82vh;
  padding: 22px;
  overflow-wrap: anywhere;
}
h2 {
  font: 600 26px Georgia;
  margin: 10px 0;
  color: var(--pine);
}
h3 {
  margin: 0;
}
.actions {
  gap: 8px;
  margin-bottom: 12px;
}
blockquote {
  background: #f2f6f3;
  margin: 12px 0;
  padding: 14px;
  border-left: 3px solid #8ab1a4;
  font: 18px/1.5 Georgia;
}
textarea {
  border: var(--line);
}
.definition {
  white-space: pre-wrap;
  line-height: 1.7;
}
.entry {
  border-top: var(--line);
  padding-top: 12px;
}
.entry small {
  flex-shrink: 0;
}
.entry h2 {
  margin: 0;
  font-size: 22px;
}
.source {
  color: var(--pine);
  font-size: 13px;
  text-align: left;
  overflow-wrap: anywhere;
}
input {
  margin-bottom: 18px;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
</style>
