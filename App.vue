<script setup lang="ts">
import { ref, nextTick } from "vue";
import VocabularyDialog from "./components/VocabularyDialog.vue";
import KnowledgeGraph from "./components/KnowledgeGraph.vue";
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
const { choose, add, append, edit, remove, backup } = store;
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
const dialog = ref<InstanceType<typeof ImportDialog>>();
type Panel = "library" | "notes";
const side = ref<Panel | "">("");
const active = ref(-1);

function panel(name: Panel) {
  if (matchMedia("(max-width:980px)").matches) {
    side.value = side.value === name ? "" : name;
  } else if (name === "library") library.value?.focus();
  else notes.value?.focus();
}
function resetView() {
  side.value = "";
  active.value = -1;
  reader.value?.reset();
}
function openPaper(paper: Paper) {
  choose(paper);
  resetView();
}
async function importPaper(draft: Draft) {
  if (!(await add(draft))) return false;
  library.value?.reset();
  resetView();
  return true;
}
async function highlight(note: Note, write: boolean) {
  active.value = append(note);
  side.value = write ? "notes" : "";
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
    @library="panel('library')"
    @backup="backup"
    @import="dialog?.open()"
  />
  <section v-if="doc">
    <LibraryPanel
      ref="library"
      :open="side === 'library'"
      @choose="openPaper"
      @locate="showSource"
      @graph="graph?.open()"
      @research="research?.open()"
      @vocabulary="vocabulary?.open()"
    />
    <ArticleReader
      ref="reader"
      :doc="doc"
      :active="active"
      @notes="panel('notes')"
      @highlight="highlight"
      @collect="vocabulary?.open($event)"
    />
    <NotesPanel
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
  <ImportDialog ref="dialog" :error="error" :submit="importPaper" />
</template>
