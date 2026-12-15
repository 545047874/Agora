<script setup lang="ts">
import { ref, onBeforeUnmount } from "vue";
import { ask } from "../ai/stream";
const emit = defineEmits(["translated"]);
const target = ref("");
const dialog = ref<HTMLDialogElement>();
const source = ref(""),
  question = ref(""),
  answer = ref(""),
  status = ref(""),
  busy = ref(false);
let controller: AbortController | undefined;
function stop() {
  controller?.abort();
  controller = undefined;
  busy.value = false;
  status.value = "已停止";
}
onBeforeUnmount(stop);
function open(text: string, translate = false) {
  target.value = translate ? "中文" : "";
  stop();
  source.value = text;
  question.value = answer.value = status.value = "";
  dialog.value?.showModal();
}
async function run() {
  if (busy.value) return;
  const task = (controller = new AbortController());
  busy.value = true;
  answer.value = status.value = "";
  try {
    await ask(
      source.value,
      target.value || question.value,
      target.value,
      task.signal,
      (part) => {
        if (controller === task) answer.value += part;
      },
    );
    if (controller === task && !answer.value.trim())
      status.value = "模型未返回正文，请重试。";
  } catch (e) {
    if (controller === task)
      status.value = e instanceof Error ? e.message : "请求失败";
  } finally {
    if (controller === task) busy.value = false;
  }
}
defineExpose({ open });
</script>
<template>
  <dialog ref="dialog" @close="stop" aria-label="阅读助手">
    <div class="actions">
      <h3>{{ target ? "选段翻译" : "AI 阅读助手" }}</h3>
      <button @click="dialog?.close()">关闭</button>
    </div>
    <small
      >本地 Ollama ·
      {{ target ? "仅翻译下方选文" : "只发送下方原文和问题" }}</small
    >
    <blockquote>{{ source }}</blockquote>
    <p v-if="source.length > 6000">超过 6000 字，请关闭后选取较短段落。</p>
    <form v-else @submit.prevent="run">
      <template v-if="target"
        ><label
          >译为
          <select
            :disabled="busy"
            v-model="target"
            @change="answer = status = ''"
          >
            <option>中文</option>
            <option>英文</option>
          </select></label
        >
      </template>
      <template v-else>
        <textarea
          v-model="question"
          :disabled="busy"
          rows="2"
          maxlength="500"
          placeholder="根据原文提问…"
        />
        <button
          type="button"
          :disabled="busy"
          @click="question = '请概括核心观点，并列出支持观点的证据。'"
        >
          概括观点
        </button> </template
      ><button v-if="busy" type="button" @click="stop">停止生成</button>
      <button v-else class="primary" :disabled="!target && !question.trim()">
        {{ target ? "开始翻译" : "发送" }}
      </button>
    </form>
    <div class="answer">{{ answer }}</div>
    <button
      v-if="target && answer.trim() && !busy && !status"
      @click="
        emit('translated', answer);
        dialog?.close();
      "
    >
      保存为批注
    </button>
    <p role="status">
      {{ busy ? (answer ? "生成中…" : "等待本地模型…") : status }}
    </p>
  </dialog>
</template>
<style scoped>
dialog {
  width: min(620px, 94vw);
}
blockquote,
.answer {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  overflow: auto;
  line-height: 1.75;
  max-height: 32vh;
}
blockquote {
  margin: 16px 0;
  padding: 12px;
  background: #f3f7f4;
  max-height: 15vh;
}
textarea {
  border: var(--line);
}
</style>
