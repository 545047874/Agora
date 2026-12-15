<script setup lang="ts">
import { ref } from "vue";
import type { Draft } from "../data/types";
const props = defineProps<{
  error: string;
  submit: (draft: Draft) => Promise<boolean>;
}>();
const dialog = ref<HTMLDialogElement>();
const title = ref(""),
  body = ref(""),
  topic = ref("");
const pending = ref(false);
defineExpose({ open: () => dialog.value?.showModal() });
async function add() {
  if (pending.value || !title.value.trim() || !body.value.trim()) return;
  pending.value = true;
  try {
    const ok = await props.submit({
      title: title.value.trim(),
      topic: topic.value.trim() || "我的资料",
      body: body.value.trim(),
    });
    if (ok) {
      title.value = body.value = topic.value = "";
      dialog.value?.querySelector("form")?.reset();
      dialog.value?.close();
    }
  } finally {
    pending.value = false;
  }
}
async function file(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) {
    title.value = f.name.replace(/\.[^.]+$/, "");
    body.value = await f.text();
  }
}
</script>
<template>
  <dialog ref="dialog">
    <form @submit.prevent="add">
      <h3>导入文章</h3>
      <input type="file" accept=".txt,.md" @change="file" /><input
        placeholder="文章标题"
        required
        v-model="title"
      /><input placeholder="主题（选填）" v-model="topic" /><textarea
        required
        placeholder="粘贴原文或选择 TXT、Markdown 文件"
        v-model="body"
        rows="10"
      ></textarea>
      <div>{{ error }}</div>
      <button type="button" @click="dialog?.close()">取消</button
      ><button
        class="primary"
        :disabled="pending || !title.trim() || !body.trim()"
      >
        保存并阅读
      </button>
    </form>
  </dialog>
</template>
