<script setup lang="ts">
import { ref, shallowRef } from "vue";
import {
  downloadBackup,
  inspect,
  restore,
  type BackupPreview,
} from "../data/backup";
import { useLibraryStore } from "../stores/library";
const library = useLibraryStore();
const dialog = ref<HTMLDialogElement>();
const file = ref<HTMLInputElement>();
const bundle = shallowRef<BackupPreview>();
const overwrite = ref(false),
  busy = ref(false),
  info = ref("");
function open() {
  bundle.value = undefined;
  overwrite.value = false;
  info.value = "";
  if (file.value) file.value.value = "";
  dialog.value?.showModal();
}
async function check() {
  bundle.value = undefined;
  overwrite.value = false;
  info.value = "";
  const input = file.value?.files?.[0];
  if (!input) return;
  busy.value = true;
  try {
    bundle.value = await inspect(input);
  } catch {
    info.value = "无法读取备份，请检查文件格式。尚未写入任何数据。";
  } finally {
    busy.value = false;
  }
}
async function backup() {
  busy.value = true;
  try {
    await downloadBackup();
    info.value = "已生成备份，请妥善保存。";
  } catch {
    info.value = "备份失败，请检查可用内存。";
  } finally {
    busy.value = false;
  }
}
async function apply() {
  if (
    !bundle.value ||
    !confirm(
      (overwrite.value ? "将覆盖相同记录。" : "将跳过相同记录。") +
        "恢复后刷新页面，是否继续？",
    )
  )
    return;
  busy.value = true;
  try {
    await restore(bundle.value, overwrite.value);
    location.reload();
  } catch (e) {
    info.value =
      "恢复失败，已撤销本次写入。" + (e instanceof Error ? e.message : "");
    busy.value = false;
  }
}
defineExpose({ open });
</script>
<template>
  <dialog
    ref="dialog"
    aria-label="备份与恢复"
    @cancel="busy && $event.preventDefault()"
  >
    <div class="actions">
      <h3>备份与恢复</h3>
      <button @click="dialog?.close()" :disabled="busy">关闭</button>
    </div>
    <p>
      完整备份包含原文、PDF
      原件、批注、阅读笔记、生词及对话。文件未经加密，请勿公开分享。
    </p>
    <button class="primary" @click="backup" :disabled="busy">
      下载完整备份
    </button>
    <button @click="library.backup()">仅导出文章</button>
    <h4>从本地恢复</h4>
    <input
      aria-label="选择备份文件"
      ref="file"
      type="file"
      accept=".json"
      :disabled="busy"
      @change="check"
    />
    <template v-if="bundle">
      <p>
        {{ bundle.data.papers.length }} 篇文章（{{
          bundle.conflicts
        }}
        篇已存在），{{ bundle.files.size }} 个 PDF，{{
          bundle.data.words.length
        }}
        个生词，{{ bundle.data.chats.length }} 段对话。
      </p>
      <p v-if="bundle.legacy">仅文章文件，PDF 按提取的文字恢复。</p>
      <label
        ><input
          type="checkbox"
          v-model="overwrite"
          :disabled="busy"
        />覆盖相同记录的笔记、批注和进度</label
      >
      <p>默认跳过已有记录，保留其他资料。</p>
      <button class="primary" @click="apply" :disabled="busy">确认恢复</button>
    </template>
    <p role="status">{{ busy ? "处理中…" : info }}</p>
  </dialog>
</template>
<style scoped>
p {
  line-height: 1.65;
}
input[type="checkbox"] {
  width: auto;
}
h4 {
  border-top: var(--line);
  padding-top: 16px;
  margin: 20px 0 10px;
}
</style>
