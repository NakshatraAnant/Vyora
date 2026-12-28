import { useCallback, useSyncExternalStore } from "react";

/** Boards a visitor saved, kept only in their browser. */
const KEY = "vyora.boards";
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: string[] } = { raw: null, value: [] };
const EMPTY: string[] = [];

function read(): string[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return cache.value; // storage blocked: keep this visit's choices in memory
  }
  if (raw === cache.raw) return cache.value;
  let value: string[] = [];
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    if (Array.isArray(v)) value = v.filter((x): x is string => typeof x === "string").slice(0, 12);
  } catch {
    /* damaged value: start again */
  }
  cache = { raw, value };
  return value;
}

export function useSavedBoards() {
  const saved = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => EMPTY,
  );
  const toggle = useCallback((slug: string) => {
    const cur = read();
    const value = cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug].slice(-12);
    const raw = JSON.stringify(value);
    try {
      localStorage.setItem(KEY, raw);
      cache = { raw, value };
    } catch {
      cache = { ...cache, value };
    }
    listeners.forEach((l) => l());
  }, []);
  return { saved, toggle };
}
