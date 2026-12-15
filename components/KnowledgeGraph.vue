<script setup lang="ts">
import { ref, computed } from "vue";
import { relations } from "../graph/relations";
import ForceGraph from "./ForceGraph.vue";
import type { Paper } from "../data/types";
const network = ref(false);
const props = defineProps<{ papers: Paper[]; current: string }>();
const emit = defineEmits(["jump"]);
const dialog = ref<HTMLDialogElement>();
const query = ref("");
const visible = ref(false);
const groups = computed(() =>
  visible.value ? relations(props.papers, query.value) : [],
);
function open() {
  query.value = "";
  visible.value = true;
  dialog.value?.showModal();
}
function jump(paper: Paper, index?: number) {
  dialog.value?.close();
  emit("jump", paper, index);
}
defineExpose({ open });
</script>
<template>
  <dialog ref="dialog" aria-label="知识图谱" @close="visible = false">
    <div class="actions">
      <h3>知识图谱</h3>
      <button @click="dialog?.close()">关闭</button>
    </div>
    <input
      type="search"
      v-model="query"
      placeholder="搜索主题、标题、摘录或批注…"
      aria-label="搜索图谱"
    />
    <p>
      主题 → 文章 → 摘录　<small
        >在批注里写入 [[文章标题]]，建立双向关联。</small
      >
    </p>
    <button :aria-pressed="!network" @click="network = false">树状视图</button>
    <button :aria-pressed="network" @click="network = true">力导向图</button>
    <p v-if="!groups.length">没有匹配的节点</p>
    <ForceGraph
      v-else-if="network"
      :groups="groups"
      :current="current"
      @filter="query = $event"
      @jump="jump"
    />
    <div v-else class="canvas">
      <div v-for="group in groups" :key="group.topic" class="tree">
        <div class="topic">{{ group.topic }}</div>
        <div>
          <div
            class="branch"
            v-for="{ paper, related } in group.rows"
            :key="paper.id"
          >
            <button
              class="paper"
              :class="{ reading: paper.id === current }"
              @click="jump(paper)"
            >
              {{ paper.title }}
            </button>
            <div>
              <button
                class="leaf"
                v-for="(n, i) in paper.notes"
                :key="i"
                @click="jump(paper, i)"
              >
                <span>{{ paper.body.slice(n.start, n.end) }}</span>
                <small v-if="n.note">{{ n.note }}</small>
              </button>
              <button
                v-for="link in related"
                :key="link.id"
                class="leaf link"
                @click="jump(link)"
              >
                ↔ {{ link.title }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </dialog>
</template>
<style scoped>
dialog {
  width: min(910px, 96vw);
  padding: 22px;
}
h3 {
  color: var(--pine);
  margin: 0;
  font-size: 20px;
}
input {
  margin-top: 12px;
}
.canvas {
  overflow: auto;
  max-height: 58vh;
  background: radial-gradient(#dce6e0 1px, transparent 1px) 0 0/17px 17px
    #f7faf8;
  padding: 24px 16px;
  border-radius: 12px;
}
.tree,
.branch {
  display: grid;
  grid-template-columns: 24% 1fr;
  align-items: center;
  gap: 32px;
  min-width: 560px;
}
.tree + .tree {
  margin-top: 24px;
}
.branch {
  grid-template-columns: 42% 1fr;
  min-width: 0;
}
.topic,
.paper,
.leaf {
  position: relative;
  text-align: left;
  overflow-wrap: anywhere;
  background: white;
  border: 1px solid #cadbd0;
  padding: 12px;
  border-radius: 9px;
  width: 100%;
  margin: 6px 0;
}
.topic {
  color: white;
  background: var(--pine);
}
.paper {
  font:
    600 17px Georgia,
    serif;
}
.reading {
  outline: 2px solid var(--pine);
}
.leaf {
  border-left: 4px solid #ebc361;
}
.leaf span,
.leaf small {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.link {
  border-color: #86b6aa;
  color: var(--pine);
}
button:hover {
  background: #dcebe2;
}
.branch,
.leaf {
  position: relative;
}
.branch:before,
.leaf:before,
.topic:after,
.branch > div:not(:empty):before {
  content: "";
  position: absolute;
  width: 17px;
  height: 1px;
  background: #94ad9f;
  top: 50%;
  right: 100%;
}
.topic:after {
  left: 100%;
}
.branch > div {
  position: relative;
}
.branch > div:not(:empty):before {
  margin-right: 16px;
}
.tree > div:last-child,
.branch > div {
  border-left: 1px solid #94ad9f;
  padding-left: 16px;
  margin-left: -16px;
}
.branch > div:empty {
  border: none;
}
.leaf:before {
  width: 20px;
}
@media (max-width: 640px) {
  dialog {
    padding: 12px;
  }
  .tree {
    min-width: 0;
    display: block;
  }
  .topic:after {
    display: none;
  }
  .tree > div:last-child {
    margin-left: 6px;
  }
  .branch {
    gap: 26px;
  }
  .paper {
    font-size: 14px;
  }
  .paper,
  .leaf {
    padding: 8px;
  }
  .branch > div:not(:empty):before {
    width: 11px;
  }
}
</style>
