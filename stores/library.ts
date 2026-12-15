import { defineStore } from "pinia";
import { ref, computed, toRaw } from "vue";
import { loadPapers, storePaper, exportPapers } from "../data/repository";
import type { Paper, Note, Draft } from "../data/types";
export const useLibraryStore = defineStore("library", () => {
  const docs = ref<Paper[]>([]);
  const id = ref(localStorage.agora || "0");
  const error = ref("");
  const doc = computed(
    () => docs.value.find((p) => p.id === id.value) ?? docs.value[0],
  );
  async function initialize() {
    try {
      docs.value = await loadPapers();
    } catch {
      error.value = "无法打开本地资料库，请允许浏览器使用 IndexedDB。";
    }
  }
  function choose(paper: Paper) {
    id.value = localStorage.agora = paper.id;
  }
  async function save(d = doc.value, file?: File) {
    try {
      await storePaper(toRaw(d), file);
      error.value = "";
      return true;
    } catch {
      error.value = "本地保存失败，请导出资料备份。";
      return false;
    }
  }

  async function add(draft: Draft) {
    const { file, ...content } = draft;
    const paper: Paper = { ...content, id: Date.now().toString(), notes: [] };
    if (!(await save(paper, file))) return false;
    docs.value.unshift(paper);
    choose(paper);
    return true;
  }
  async function saveMemo(memo: string) {
    const paper = doc.value;
    if (!(await save({ ...toRaw(paper), memo }))) return false;
    paper.memo = memo;
    return true;
  }
  function append(note: Note) {
    const index = doc.value.notes.push(note) - 1;
    void save();
    return index;
  }
  function edit(index: number, text: string) {
    doc.value.notes[index].note = text;
    void save();
  }
  function remove(index: number) {
    doc.value.notes.splice(index, 1);
    void save();
  }
  return {
    id,
    initialize,
    docs,
    doc,
    error,
    choose,
    add,
    append,
    saveMemo,
    edit,
    remove,
    backup: () => exportPapers(docs.value),
  };
});
