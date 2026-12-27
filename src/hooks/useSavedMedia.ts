"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "kroma:saved-media";
const STORAGE_EVENT = "kroma:saved-media-changed";

let cachedRaw: string | null = null;
let cachedList: string[] = [];
const EMPTY_LIST: string[] = [];

function readSavedSlugs(): string[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    if (!raw) {
      cachedList = EMPTY_LIST;
      return cachedList;
    }
    const parsed = JSON.parse(raw);
    cachedList = Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : EMPTY_LIST;
    return cachedList;
  } catch {
    return EMPTY_LIST;
  }
}

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(STORAGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(STORAGE_EVENT, handler);
  };
}

export function useSavedMedia() {
  const savedSlugs = useSyncExternalStore(subscribe, readSavedSlugs, () => EMPTY_LIST);

  const toggleSaved = useCallback((slug: string) => {
    if (typeof window === "undefined") return;
    const current = readSavedSlugs();
    const exists = current.includes(slug);
    const next = exists ? current.filter((item) => item !== slug) : [...current, slug];
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedList = next;
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, []);

  const isSaved = useCallback(
    (slug: string) => savedSlugs.includes(slug),
    [savedSlugs]
  );

  return { savedSlugs, toggleSaved, isSaved };
}
