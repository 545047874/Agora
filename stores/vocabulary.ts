import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { db } from "../data/repository";
import type { Word } from "../reader/vocabulary";
export const useVocabulary = defineStore("vocabulary", () => {
  const words = ref<Word[]>([]);
  const now = ref(Date.now());
  const due = computed(() => words.value.filter((w) => w.due <= now.value));
  const refresh = () => {
    now.value = Date.now();
  };
  async function load() {
    words.value = await db.words.orderBy("due").toArray();
    refresh();
  }
  async function save(word: Word) {
    await db.words.put({ ...word });
    words.value = [...words.value.filter((w) => w.key !== word.key), word].sort(
      (a, b) => a.due - b.due,
    );
    refresh();
  }
  async function remove(key: string) {
    await db.words.delete(key);
    words.value = words.value.filter((w) => w.key !== key);
  }
  return { words, now, due, load, refresh, save, remove };
});
