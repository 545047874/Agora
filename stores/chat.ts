import { defineStore } from "pinia";
import { db } from "../data/repository";
import type { Chat, Turn } from "../data/types";
import { ref, computed, toRaw } from "vue";

export const useChatStore = defineStore("chat", () => {
  const sessions = ref<Chat[]>([]);
  const selected = ref("");
  const current = computed(() =>
    sessions.value.find((s) => s.id === selected.value),
  );
  let version = 0;
  async function load(paperId: string, source: string) {
    const key = ++version;
    sessions.value = [];
    selected.value = "";
    const rows = await db.chats
      .where("paperId")
      .equals(paperId)
      .reverse()
      .sortBy("updated");
    if (key !== version) return;
    sessions.value = rows;
    selected.value = rows.find((row) => row.source === source)?.id || "";
  }
  async function record(paperId: string, source: string, turn: Turn) {
    const key = version;
    const previous = current.value;
    const chat: Chat = {
      id: previous?.id || crypto.randomUUID(),
      paperId,
      source,
      updated: Date.now(),
      turns: [...toRaw(previous?.turns || []), turn],
    };
    await db.chats.put(chat);
    if (version !== key) return;
    sessions.value = [chat, ...sessions.value.filter((s) => s.id !== chat.id)];
    selected.value = chat.id;
  }
  async function remove() {
    const id = selected.value;
    await db.chats.delete(id);
    sessions.value = sessions.value.filter((s) => s.id !== id);
    if (selected.value === id) selected.value = "";
  }
  return { sessions, selected, current, load, record, remove };
});
