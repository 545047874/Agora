<script setup lang="ts">
import { useChatStore } from "../stores/chat";
import { ref, nextTick, computed, onBeforeUnmount } from "vue";
import { ask } from "../ai/stream";

const props = defineProps<{ paperId: string; canCollect: boolean }>();
const emit = defineEmits(["translated", "collect"]);
const chat = useChatStore();
const dialog = ref<HTMLDialogElement>();
const transcript = ref<HTMLElement>();

const source = ref("");
const target = ref("");
const question = ref("");
const answer = ref("");
const status = ref("");
const loading = ref(false);
const saving = ref(false);
const busy = ref(false);
let controller: AbortController | undefined;

const translationReady = computed(() =>
  Boolean(target.value && answer.value.trim() && !busy.value && !status.value),
);
const excerpt = computed(() =>
  target.value ? source.value : (chat.current?.source ?? source.value),
);

async function scrollToLatestTurn() {
  await nextTick();
  if (transcript.value)
    transcript.value.scrollTop = transcript.value.scrollHeight;
}

function reset() {
  answer.value = question.value = status.value = "";
  scrollToLatestTurn();
}

async function deleteSession() {
  if (!confirm("删除这段对话及其所有记录？")) return;
  try {
    await chat.remove();
    reset();
  } catch {
    status.value = "删除失败，请重试";
  }
}

function stop() {
  controller?.abort();
  controller = undefined;
  busy.value = false;
  status.value = "已停止";
}
onBeforeUnmount(stop);

async function open(text: string, translate = false) {
  target.value = translate ? "中文" : "";
  stop();
  source.value = text;
  question.value = answer.value = status.value = "";
  dialog.value?.showModal();
  if (translate) return;

  loading.value = true;
  try {
    await chat.load(props.paperId, text);
    scrollToLatestTurn();
  } catch {
    status.value = "无法读取历史记录";
  } finally {
    loading.value = false;
  }
}

async function saveTurn(task: AbortController) {
  saving.value = true;
  try {
    await chat.record(props.paperId, excerpt.value, {
      question: question.value,
      answer: answer.value,
    });
    if (controller === task) reset();
  } catch {
    if (controller === task) status.value = "本轮保存失败，请复制回答后重试。";
  } finally {
    saving.value = false;
  }
}

async function run() {
  if (busy.value || loading.value || saving.value) return;
  const task = new AbortController();
  controller = task;
  busy.value = true;
  answer.value = status.value = "";
  try {
    await ask({
      text: excerpt.value,
      question: target.value || question.value,
      target: target.value,
      history: target.value ? [] : chat.current?.turns,
      signal: task.signal,
      onText(part) {
        if (controller === task) answer.value += part;
      },
    });

    // Ignore late completions after cancellation or switching to another request.
    if (controller !== task) return;
    if (!answer.value.trim()) {
      status.value = "模型未返回正文，请重试。";
      return;
    }
    if (!target.value) await saveTurn(task);
  } catch (error) {
    if (controller === task)
      status.value = error instanceof Error ? error.message : "请求失败";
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
      {{ target ? "仅翻译下方选文" : "原文和近期对话仅发送给本机模型" }}</small
    >
    <div class="sessions" v-if="!target">
      <select
        aria-label="历史对话"
        :disabled="busy || loading"
        v-model="chat.selected"
        @change="reset"
      >
        <option value="">新对话</option>
        <option v-for="s in chat.sessions" :key="s.id" :value="s.id">
          {{ s.turns[0].question.slice(0, 26) }} · {{ s.turns.length }} 轮 ·
          {{ new Date(s.updated).toLocaleString() }}
        </option>
      </select>
      <button
        :disabled="busy || loading"
        @click="
          chat.selected = '';
          reset();
        "
      >
        新对话
      </button>
      <button v-if="chat.current" :disabled="busy" @click="deleteSession">
        删除对话
      </button>
    </div>
    <blockquote>{{ excerpt }}</blockquote>
    <div class="transcript" ref="transcript" v-if="!target && chat.current">
      <div v-for="(turn, i) in chat.current.turns" :key="i">
        <p>{{ turn.question }}</p>
        <div>{{ turn.answer }}</div>
      </div>
    </div>
    <p v-if="excerpt.length > 6000">超过 6000 字，请关闭后选取较短段落。</p>
    <form v-else-if="!loading" @submit.prevent="run">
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
      ><button v-if="busy" :disabled="saving" type="button" @click="stop">
        停止生成
      </button>
      <button v-else class="primary" :disabled="!target && !question.trim()">
        {{ target ? "开始翻译" : "发送" }}
      </button>
    </form>
    <div class="answer">{{ answer }}</div>
    <button
      v-if="translationReady"
      @click="
        emit('translated', answer);
        dialog?.close();
      "
    >
      保存为批注
    </button>
    <button
      v-if="canCollect && target === '中文' && translationReady"
      @click="
        dialog?.close();
        emit('collect', answer);
      "
    >
      存入生词本
    </button>
    <p role="status">
      {{ busy ? (answer ? "生成中…" : "等待本地模型…") : status }}
    </p>
  </dialog>
</template>
<style scoped>
.sessions {
  display: flex;
  align-items: center;
  margin-top: 12px;
}
.sessions select {
  flex: 1;
  min-width: 0;
  padding: 8px;
  border: var(--line);
  border-radius: 6px;
}
.transcript {
  max-height: 28vh;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.7;
  margin-bottom: 14px;
}
.transcript p {
  background: #dfefe7;
  padding: 8px 12px;
  border-radius: 12px;
  margin: 12px 0 8px auto;
  width: fit-content;
  max-width: 90%;
}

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
