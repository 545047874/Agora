import { computed, onBeforeUnmount, ref, watch } from "vue";
export type Panel = "library" | "notes";
const key = "agora.workspace.v1";
const min = { library: 220, notes: 260 };
const max = { library: 440, notes: 480 };
const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
function defaults() {
  return { library: 0, notes: 0, libraryOpen: true, notesOpen: true };
}
function read() {
  const values = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "{}");
    for (const name of ["library", "notes"] as const) {
      if (Number.isFinite(raw[name]) && raw[name] > 0)
        values[name] = clamp(raw[name], min[name], max[name]);
      if (typeof raw[name + "Open"] === "boolean")
        values[`${name}Open`] = raw[name + "Open"];
    }
  } catch {
    /* A corrupted preference must not prevent reading. */
  }
  return values;
}
export function useWorkspace() {
  const prefs = ref(read());
  const width = ref(window.innerWidth);
  const compact = computed(() => width.value <= 980);
  const overlay = ref<Panel | "">("");
  const focus = ref(false);
  const visible = (name: Panel) =>
    compact.value
      ? overlay.value === name
      : !focus.value && prefs.value[`${name}Open`];
  const layout = computed(() => {
    const w = width.value;
    const left = visible("library"),
      right = visible("notes");
    const available = w - 420;
    const library = left
      ? clamp(
          prefs.value.library || Math.round(Math.min(w * 0.2, 310)),
          min.library,
          Math.min(max.library, available - (right ? min.notes : 0)),
        )
      : 0;
    const notes = right
      ? clamp(
          prefs.value.notes || Math.round(Math.min(w * 0.24, 390)),
          min.notes,
          Math.min(max.notes, available - library),
        )
      : 0;
    return {
      library: {
        width: library,
        min: min.library,
        max: Math.min(max.library, available - notes),
      },
      notes: {
        width: notes,
        min: min.notes,
        max: Math.min(max.notes, available - library),
      },
    };
  });
  function resize(name: Panel, value: number) {
    const bounds = layout.value[name];
    prefs.value[name] = clamp(Math.round(value), bounds.min, bounds.max);
  }
  function toggle(name: Panel) {
    if (compact.value) {
      overlay.value = overlay.value === name ? "" : name;
      return;
    }
    const open = visible(name);
    focus.value = false;
    prefs.value[`${name}Open`] = !open;
  }
  function openNotes() {
    if (compact.value) overlay.value = "notes";
    else {
      focus.value = false;
      prefs.value.notesOpen = true;
    }
  }
  function reset() {
    focus.value = false;
    overlay.value = "";
    prefs.value = defaults();
  }
  function onResize() {
    width.value = window.innerWidth;
  }
  function onKey(e: KeyboardEvent) {
    if (
      e.key !== "Escape" ||
      e.defaultPrevented ||
      document.querySelector("dialog[open]")
    )
      return;
    if (overlay.value) overlay.value = "";
    else focus.value = false;
  }
  watch(compact, () => {
    overlay.value = "";
    focus.value = false;
  });
  let timer: number | undefined;
  function persist() {
    clearTimeout(timer);
    try {
      localStorage.setItem(key, JSON.stringify(prefs.value));
    } catch {
      /* Storage may be disabled. */
    }
  }
  watch(
    prefs,
    () => {
      clearTimeout(timer);
      timer = window.setTimeout(persist, 120);
    },
    { deep: true },
  );
  window.addEventListener("resize", onResize);
  window.addEventListener("keydown", onKey);
  window.addEventListener("pagehide", persist);
  onBeforeUnmount(() => {
    persist();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("pagehide", persist);
  });
  return {
    compact,
    overlay,
    focus,
    visible,
    layout,
    resize,
    toggle,
    openNotes,
    reset,
  };
}
