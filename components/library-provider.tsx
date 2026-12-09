"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { MediaItem } from "@/lib/app/types";

interface WatchEntry {
  slug: string;
  title: string;
  posterPath: string;
  isSeries?: boolean;
  source?: "idlix";
  addedAt: number;
}

interface HistoryEntry extends WatchEntry {
  watchedAt: number;
  progress?: number;
}

interface LibraryState {
  list: WatchEntry[];
  history: HistoryEntry[];
  inList: (slug: string) => boolean;
  toggleList: (item: Pick<MediaItem, "slug" | "title" | "posterPath" | "isSeries" | "source">) => void;
  pushHistory: (item: Pick<MediaItem, "slug" | "title" | "posterPath" | "isSeries" | "source">) => void;
  ready: boolean;
}

const KEY_LIST = "skyy:list";
const KEY_HISTORY = "skyy:history";

const LibraryContext = createContext<LibraryState | null>(null);

function read<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<WatchEntry[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Drop legacy NgeFilm entries — that source no longer exists.
    const current = (e: unknown) => (e as { source?: string }).source !== "ngefilm";
    setList(read<WatchEntry>(KEY_LIST).filter(current));
    setHistory(read<HistoryEntry>(KEY_HISTORY).filter(current));
    setReady(true);
  }, []);

  const persist = useCallback(
    (key: string, value: unknown[]) => {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // storage penuh / tidak tersedia
      }
    },
    [],
  );

  const inList = useCallback(
    (slug: string) => list.some((e) => e.slug === slug),
    [list],
  );

  const toggleList = useCallback<LibraryState["toggleList"]>(
    (item) => {
      setList((prev) => {
        const exists = prev.some((e) => e.slug === item.slug);
        const next = exists
          ? prev.filter((e) => e.slug !== item.slug)
          : [
              {
                slug: item.slug,
                title: item.title,
                posterPath: item.posterPath,
                isSeries: item.isSeries,
                source: item.source,
                addedAt: Date.now(),
              },
              ...prev,
            ];
        persist(KEY_LIST, next);
        return next;
      });
    },
    [persist],
  );

  const pushHistory = useCallback<LibraryState["pushHistory"]>(
    (item) => {
      setHistory((prev) => {
        const next = [
          {
            slug: item.slug,
            title: item.title,
            posterPath: item.posterPath,
            isSeries: item.isSeries,
            source: item.source,
            addedAt: Date.now(),
            watchedAt: Date.now(),
          },
          ...prev.filter((e) => e.slug !== item.slug),
        ].slice(0, 60);
        persist(KEY_HISTORY, next);
        return next as HistoryEntry[];
      });
    },
    [persist],
  );

  return (
    <LibraryContext.Provider
      value={{ list, history, inList, toggleList, pushHistory, ready }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary(): LibraryState {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary must be used within LibraryProvider");
  return ctx;
}
