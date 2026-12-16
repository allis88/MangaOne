"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Cover from "@/components/Cover";
import { BookOpenIcon, CheckIcon, SearchIcon } from "@/components/icons";
import ProgressBar from "@/components/ProgressBar";
import StateMessage from "@/components/StateMessage";
import { errorMessage, getHistory } from "@/lib/api";
import type { HistoryItem } from "@/lib/types";
import { card, input } from "@/lib/ui";

// "Today", "Yesterday", or the date
function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getHistory(300)
      .then((list) => {
        if (!active) return;
        setItems(list);
        setError(null);
      })
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [attempt]);

  // Group by day, newest first (the API already sorts newest first)
  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result: { day: string; items: HistoryItem[] }[] = [];
    for (const item of items ?? []) {
      if (q && !item.seriesTitle.toLowerCase().includes(q) && !item.chapterTitle.toLowerCase().includes(q)) continue;
      const day = dayLabel(item.lastReadAt);
      if (result.at(-1)?.day !== day) result.push({ day, items: [] });
      result.at(-1)!.items.push(item);
    }
    return result;
  }, [items, search]);

  const seriesCount = new Set(items?.map((i) => i.seriesId)).size;
  const finished = items?.filter((i) => i.isRead).length ?? 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Reading history<span className="text-accent">.</span>
          </h1>
          <p className="mt-1 text-muted">Every chapter you opened. Manga Buddy uses this to recommend what to read next.</p>
        </div>
        {items && items.length > 0 && (
          <div className="flex gap-2 text-sm">
            <span className="rounded-full border border-line bg-surface px-3 py-1 text-accent-soft">{seriesCount} series</span>
            <span className="rounded-full border border-line bg-surface px-3 py-1 text-emerald-300">{finished} chapters finished</span>
          </div>
        )}
      </div>

      {error ? (
        <StateMessage type="error" message={error} onRetry={() => { setError(null); setAttempt((a) => a + 1); }} />
      ) : !items ? (
        <StateMessage type="loading" message="Loading your history…" />
      ) : items.length === 0 ? (
        <StateMessage type="empty" message="No history yet. Open a chapter and it will show up here.">
          <Link href="/library" className="mt-4 inline-block text-sm text-accent-soft hover:underline">Find something to read</Link>
        </StateMessage>
      ) : (
        <>
          <div className="relative">
            <SearchIcon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <label htmlFor="history-search" className="sr-only">Search your history</label>
            <input
              id="history-search"
              type="search"
              placeholder="Search your history…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${input} h-11 bg-surface pl-11`}
            />
          </div>

          {groups.length === 0 ? (
            <StateMessage type="empty" message="Nothing in your history matches that search." />
          ) : (
            groups.map((group) => (
              <section key={group.day} className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{group.day}</h2>
                <ul className={`${card} divide-y divide-line`}>
                  {group.items.map((item) => {
                    const percent = item.isRead ? 100 : Math.round((item.page / Math.max(1, item.pageCount)) * 100);
                    return (
                      <li key={item.chapterId} className="flex items-center gap-4 p-3 sm:p-4">
                        <Link href={`/series/${item.seriesId}`} className="shrink-0">
                          <Cover url={item.coverImageUrl} title={item.seriesTitle} className="aspect-[3/4] w-12 rounded-md sm:w-14" />
                        </Link>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="min-w-0">
                            <Link href={`/series/${item.seriesId}`} className="block truncate font-display font-semibold text-white hover:text-accent-soft">
                              {item.seriesTitle}
                            </Link>
                            <p className="truncate text-sm text-slate-300">
                              Ch. {item.chapterNumber}: {item.chapterTitle}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="w-full max-w-48">
                              <ProgressBar value={percent} label={`Chapter ${item.chapterNumber} progress`} />
                            </div>
                            <span className={`shrink-0 text-xs ${item.isRead ? "text-emerald-300" : "text-muted"}`}>
                              {item.isRead ? (
                                <span className="inline-flex items-center gap-1"><CheckIcon size={13} /> Finished</span>
                              ) : (
                                `Page ${item.page} / ${item.pageCount}`
                              )}
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-2">
                          <span className="hidden text-xs text-muted sm:block">
                            {new Date(item.lastReadAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                          <Link
                            href={`/read/${item.chapterId}`}
                            aria-label={`${item.isRead ? "Read again" : "Continue"}: ${item.seriesTitle} chapter ${item.chapterNumber}`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface-2/40 px-3 text-sm text-slate-100 transition hover:bg-surface-2"
                          >
                            <BookOpenIcon size={15} />
                            <span className="hidden sm:inline">{item.isRead ? "Read again" : "Continue"}</span>
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
}
