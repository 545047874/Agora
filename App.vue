<script setup lang="ts">
import { ref, nextTick } from "vue";
import VocabularyDialog from "./components/VocabularyDialog.vue";
import KnowledgeGraph from "./components/KnowledgeGraph.vue";
import PanelDivider from "./components/PanelDivider.vue";
import { useWorkspace } from "./composables/useWorkspace";
import BackupDialog from "./components/BackupDialog.vue";
import WorkspaceHeader from "./components/WorkspaceHeader.vue";
import ImportDialog from "./components/ImportDialog.vue";
import LibraryPanel from "./components/LibraryPanel.vue";
import ArticleReader from "./components/ArticleReader.vue";
import NotesPanel from "./components/NotesPanel.vue";
import { useLibraryStore } from "./stores/library";
import { storeToRefs } from "pinia";
import type { Draft, Paper, Note } from "./data/types";
import ResearchDialog from "./components/ResearchDialog.vue";
import type { Passage } from "./research/retrieve";

const store = useLibraryStore();
const { docs, doc, error } = storeToRefs(store);
const { choose, add, append, edit, remove } = store;
void store.initialize();
const vocabulary = ref<InstanceType<typeof VocabularyDialog>>();
const research = ref<InstanceType<typeof ResearchDialog>>();
async function showSource(source: Pick<Passage, "id" | "start" | "text">) {
  const paper = docs.value.find((p) => p.id === source.id);
  if (!paper) return;
  openPaper(paper);
  await nextTick();
  reader.value?.showSource(source.start, source.text.length);
}
const graph = ref<InstanceType<typeof KnowledgeGraph>>();
const library = ref<InstanceType<typeof LibraryPanel>>();
const notes = ref<InstanceType<typeof NotesPanel>>();
const reader = ref<InstanceType<typeof ArticleReader>>();
const backup = ref<InstanceType<typeof BackupDialog>>();
const dialog = ref<InstanceType<typeof ImportDialog>>();
const {
  compact,
  overlay: side,
  focus,
  visible,
  layout,
  resize,
  toggle,
  openNotes,
  reset,
} = useWorkspace();
const active = ref(-1);

function resetView() {
  side.value = "";
  active.value = -1;
  reader.value?.reset();
}
function openPaper(paper: Paper) {
  if (doc.value?.id === paper.id) resetView();
  choose(paper);
  side.value = "";
  active.value = -1;
}
async function importPaper(draft: Draft) {
  if (!(await add(draft))) return false;
  library.value?.reset();
  side.value = "";
  active.value = -1;
  return true;
}
async function highlight(note: Note, write: boolean) {
  active.value = append(note);
  if (write) openNotes();
  else side.value = "";
  await nextTick();
  notes.value?.reveal(active.value, write);
}
function locate(index: number) {
  active.value = index;
  side.value = "";
  reader.value?.locate(doc.value.notes[index].start);
}
async function jump(paper: Paper, index?: number) {
  openPaper(paper);
  if (index !== undefined) {
    await nextTick();
    locate(index);
  }
}
function removeNote(index: number) {
  active.value = -1;
  remove(index);
}
</script>
<template>
  <div v-if="error" role="alert">{{ error }}</div>
  <WorkspaceHeader
    :expanded="visible('library')"
    :focused="focus"
    :compact="compact"
    @library="toggle('library')"
    @focus="focus = !focus"
    @reset="reset"
    @backup="backup?.open()"
    @import="dialog?.open()"
  />
  <section
    v-if="doc"
    :style="{
      '--left': layout.library.width + 'px',
      '--right': layout.notes.width + 'px',
    }"
  >
    <LibraryPanel
      v-show="visible('library')"
      ref="library"
      :open="side === 'library'"
      @choose="openPaper"
      @locate="showSource"
      @graph="graph?.open()"
      @research="research?.open()"
      @vocabulary="vocabulary?.open()"
    />
    <PanelDivider
      v-if="!compact && visible('library')"
      style="grid-column: 2"
      label="调整资料库宽度"
      :bounds="layout.library"
      @resize="resize('library', $event)"
    />
    <ArticleReader
      :notes-open="visible('notes')"
      ref="reader"
      :doc="doc"
      :active="active"
      @notes="toggle('notes')"
      @open="openPaper"
      @highlight="highlight"
      @collect="vocabulary?.open($event)"
    />
    <PanelDivider
      v-if="!compact && visible('notes')"
      style="grid-column: 4"
      label="调整批注宽度"
      right
      :bounds="layout.notes"
      @resize="resize('notes', $event)"
    />
    <NotesPanel
      v-show="visible('notes')"
      ref="notes"
      :doc="doc"
      :open="side === 'notes'"
      @locate="locate"
      @edit="edit"
      @remove="removeNote"
    />
  </section>
  <VocabularyDialog ref="vocabulary" @locate="showSource" />
  <ResearchDialog ref="research" @jump="showSource" />
  <KnowledgeGraph
    v-if="doc"
    ref="graph"
    :papers="docs"
    :current="doc.id"
    @jump="jump"
  />
  <BackupDialog ref="backup" />
  <ImportDialog ref="dialog" :error="error" :submit="importPaper" />
</template>
