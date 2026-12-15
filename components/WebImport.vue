<script setup lang="ts">
import { ref, onBeforeUnmount } from "vue";
import type { importWeb } from "../reader/web";
import type { Draft } from "../data/types";
const props = defineProps<{
  submit: (draft: Draft) => Promise<boolean>;
  error: string;
}>();
const emit = defineEmits(["close", "saving"]);
const url = ref(""),
  message = ref(""),
  busy = ref(false),
  pending = ref(false);
const preview = ref<Awaited<ReturnType<typeof importWeb>>>();
const topic = ref("");
let task: AbortController | undefined;
function cancel() {
  task?.abort();
  task = undefined;
  busy.value = false;
}
onBeforeUnmount(cancel);
defineExpose({ cancel });
async function load() {
  if (busy.value || !url.value.trim()) return;
  const current = (task = new AbortController());
  busy.value = true;
  message.value = "";
  try {
    const { importWeb } = await import("../reader/web");
    const result = await importWeb(url.value.trim(), current.signal);
    if (current === task) preview.value = result;
  } catch (e) {
    if (current === task)
      message.value = e instanceof Error ? e.message : "加载失败，请重试。";
  } finally {
    if (current === task) cancel();
  }
}
async function save() {
  if (!preview.value || pending.value) return;
  const { title, body, sourceUrl, author } = preview.value;
  if (!title.trim() || !body.trim()) return;
  pending.value = true;
  emit("saving", true);
  try {
    if (
      await props.submit({
        title: title.trim(),
        body: body.trim(),
        sourceUrl,
        author,
        topic: topic.value.trim() || "网页收藏",
      })
    ) {
      preview.value = undefined;
      url.value = topic.value = "";
      emit("close");
    }
  } finally {
    pending.value = false;
    emit("saving", false);
  }
}
</script>
<template>
  <div>
    <form v-if="!preview" @submit.prevent="load">
      <input
        type="url"
        required
        placeholder="https://…"
        aria-label="网页地址"
        :disabled="busy"
        v-model="url"
        maxlength="4096"
      />
      <small>适用于公开文章。不会使用浏览器的登录信息。</small>
      <p role="status">{{ busy ? "正在读取正文…" : message }}</p>
      <button
        type="button"
        @click="
          cancel();
          emit('close');
        "
      >
        取消
      </button>
      <button class="primary" :disabled="busy || !url.trim()">提取正文</button>
    </form>
    <form v-else @submit.prevent="save">
      <a :href="preview.sourceUrl" target="_blank" rel="noopener noreferrer">{{
        preview.sourceUrl
      }}</a>
      <input v-model="preview.title" aria-label="网页标题" required />
      <input placeholder="网页主题（选填）" v-model="topic" />
      <textarea
        rows="9"
        v-model="preview.body"
        aria-label="正文预览"
        required
      ></textarea>
      <p v-if="error">{{ error }}</p>
      <button type="button" :disabled="pending" @click="preview = undefined">
        更换网址
      </button>
      <button type="button" @click="emit('close')">取消</button>
      <button
        class="primary"
        :disabled="pending || !preview.title.trim() || !preview.body.trim()"
      >
        保存并阅读
      </button>
    </form>
  </div>
</template>
<style scoped>
a,
small {
  display: block;
  color: var(--pine);
  overflow-wrap: anywhere;
  margin-bottom: 12px;
}
form {
  max-height: 64vh;
  overflow: auto;
}
</style>
