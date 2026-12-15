import {
  computed,
  ref,
  shallowRef,
  watch,
  onBeforeUnmount,
  type Ref,
} from "vue";
import LibraryWorker from "./library.worker?worker";
import {
  matchDocuments,
  type Hit,
  type DocumentText,
  type Reply,
  type Request,
} from "./index";
import type { Paper } from "../data/types";

export function useSearch(docs: Ref<Paper[]>, input: Ref<string>) {
  const query = computed(() => input.value.trim());
  const hits = shallowRef(new Map<string, Hit>());
  const busy = ref(false);
  const fallback = ref(false);
  let worker: Worker | undefined;
  let sent = new Map<string, DocumentText>();
  let version = 0;
  let timer: number | undefined;
  const records = computed(() =>
    docs.value.map(({ id, title, topic, body, offsets }) => ({
      id,
      title,
      topic,
      body,
      offsets: offsets?.slice(),
    })),
  );
  function receive(reply: Reply) {
    if (reply.version !== version) return;
    hits.value = new Map(reply.hits.map((h) => [h.id, h]));
    busy.value = false;
  }
  function local() {
    worker?.terminate();
    worker = undefined;
    fallback.value = true;
    if (query.value)
      receive({ version, hits: matchDocuments(records.value, query.value) });
  }
  function post(data: Request) {
    worker?.postMessage(data);
  }
  try {
    worker = new LibraryWorker();
    worker.onmessage = ({ data }: MessageEvent<Reply>) => receive(data);
    worker.onerror = worker.onmessageerror = local;
  } catch {
    local();
  }
  watch(
    records,
    (rows) => {
      if (!worker) return;
      const next = new Map(rows.map((row) => [row.id, row]));
      const added = rows.filter((row) => {
        const old = sent.get(row.id);
        return (
          !old ||
          old.body !== row.body ||
          old.title !== row.title ||
          old.topic !== row.topic
        );
      });
      const changed = new Set(added.map((row) => row.id));
      const removed = [...sent.keys()].filter(
        (id) => !next.has(id) || changed.has(id),
      );
      try {
        post({ type: "sync", added, removed });
        sent = next;
      } catch {
        local();
      }
    },
    { immediate: true },
  );
  watch(
    [records, query],
    () => {
      version++;
      clearTimeout(timer);
      hits.value = new Map();
      busy.value = !!query.value;
      if (!query.value) return;
      timer = window.setTimeout(() => {
        if (!worker) return local();
        try {
          post({ type: "query", query: query.value, version });
        } catch {
          local();
        }
      }, 100);
    },
    { immediate: true },
  );
  onBeforeUnmount(() => {
    clearTimeout(timer);
    worker?.terminate();
  });
  const results = computed(() =>
    query.value ? docs.value.filter((d) => hits.value.has(d.id)) : docs.value,
  );
  return { query, busy, hits, results, fallback };
}
