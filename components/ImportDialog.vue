<script setup lang="ts">
import { ref, shallowRef } from "vue";
import type { Draft } from "../data/types";
const props = defineProps<{
  error: string;
  submit: (draft: Draft) => Promise<boolean>;
}>();
const dialog = ref<HTMLDialogElement>();
const title = ref(""),
  body = ref(""),
  topic = ref("");
const pdf = shallowRef<{ file: File; offsets: number[] }>();
const info = ref("");
const parsing = ref(false);
const pending = ref(false);
defineExpose({ open: () => dialog.value?.showModal() });
async function add() {
  if (
    pending.value ||
    !title.value.trim() ||
    parsing.value ||
    (!pdf.value && !body.value.trim())
  )
    return;
  pending.value = true;
  try {
    const ok = await props.submit({
      title: title.value.trim(),
      topic: topic.value.trim() || "我的资料",
      body: pdf.value ? body.value : body.value.trim(),
      ...pdf.value,
    });
    if (ok) {
      pdf.value = undefined;
      info.value = "";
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
    pdf.value = undefined;
    title.value = f.name.replace(/\.[^.]+$/, "");
    body.value = info.value = "";
    parsing.value = true;
    try {
      if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") {
        const { extract } = await import("../reader/pdf");
        const result = await extract(f, (msg) => (info.value = msg));
        pdf.value = { file: f, offsets: result.offsets };
        body.value = result.body;
        info.value =
          result.offsets.length +
          " 页 · " +
          (result.body.trim()
            ? "已提取正文，可切换原页与文本"
            : "未检测到文字层，仅显示原页");
      } else body.value = await f.text();
    } catch (e) {
      info.value =
        f.size > 50 * 1024 * 1024
          ? "请选择 50 MB 以内的 PDF。"
          : "文件读取失败，请检查文件是否损坏或加密。";
    } finally {
      parsing.value = false;
    }
  }
}
</script>
<template>
  <dialog ref="dialog">
    <form @submit.prevent="add">
      <h3>导入文章</h3>
      <input
        type="file"
        accept=".txt,.md,.pdf"
        :disabled="parsing || pending"
        @change="file"
      /><input placeholder="文章标题" required v-model="title" /><input
        placeholder="主题（选填）"
        v-model="topic"
      /><textarea
        required
        v-if="!pdf"
        :disabled="parsing"
        placeholder="粘贴原文或选择 TXT、Markdown、PDF 文件"
        v-model="body"
        rows="10"
      ></textarea>
      <p role="status">{{ info }}</p>
      <div>{{ error }}</div>
      <button type="button" @click="dialog?.close()">取消</button
      ><button
        class="primary"
        :disabled="
          pending || parsing || !title.trim() || (!pdf && !body.trim())
        "
      >
        保存并阅读
      </button>
    </form>
  </dialog>
</template>
