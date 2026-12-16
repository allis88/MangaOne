"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ContinueReadingCard from "@/components/ContinueReadingCard";
import { FlameIcon, GridIcon, ListIcon, PlusIcon, SearchIcon, StarIcon } from "@/components/icons";
import MangaCard from "@/components/MangaCard";
import MangaListRow from "@/components/MangaListRow";
import PopularCarousel from "@/components/PopularCarousel";
import RecommendationsSection from "@/components/RecommendationsSection";
import Link from "next/link";
import StateMessage from "@/components/StateMessage";
import { errorMessage, getContinueReading, getLibrary, getPopular, setLibraryState } from "@/lib/api";
import { canPublish, useAuth } from "@/lib/auth";
import type { ContinueItem, LibraryItem, PopularItem, ReadingStatus } from "@/lib/types";
import { btnPrimary, card, input } from "@/lib/ui";

type TabKey = "all" | "favorites" | ReadingStatus;
type SortKey = "recent" | "popular" | "title" | "progress";

const tabs: { key: TabKey; label: string }[] = [
  { key: "all", label: "All series" },
  { key: "favorites", label: "Favorites" },
  { key: "plan_to_read", label: "Plan to Read" },
  { key: "reading", label: "Reading" },
  { key: "completed", label: "Completed" },
  { key: "on_hold", label: "On Hold" },
  { key: "dropped", label: "Dropped" },
];

const sorts: { key: SortKey; label: string }[] = [
  { key: "recent", label: "Recently added" },
  { key: "popular", label: "Most popular" },
  { key: "title", label: "Title A–Z" },
  { key: "progress", label: "Most progress" },
];

const selectClass =
  "h-11 rounded-lg border border-line bg-surface pl-3.5 text-sm text-slate-100 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30";

function matchesTab(item: LibraryItem, tab: TabKey) {
  if (tab === "all") return true;
  if (tab === "favorites") return item.isFavorite;
  return item.readingStatus === tab;
}

export default function LibraryPage() {
  const { user } = useAuth();

  const [items, setItems] = useState<LibraryItem[]>([]);
  const [popular, setPopular] = useState<PopularItem[]>([]);
  const [continueItem, setContinueItem] = useState<ContinueItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [libraryVersion, setLibraryVersion] = useState(0);   // bumps after shelf/favorite changes -> fresh recommendations

  const [tab, setTab] = useState<TabKey>("all");
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("all");
  const [sort, setSort] = useState<SortKey>("recent");
  const [view, setView] = useState<"grid" | "list">("grid");

  const fetchAll = useCallback(() => Promise.all([getLibrary({}), getPopular(12), getContinueReading()]), []);

  const apply = useCallback(([library, top, cont]: Awaited<ReturnType<typeof fetchAll>>) => {
    setItems(library);
    setPopular(top);
    setContinueItem(cont);
    setError(null);
  }, []);

  useEffect(() => {
    let active = true;
    fetchAll()
      .then((data) => active && apply(data))
      .catch((e) => active && setError(errorMessage(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [fetchAll, apply]);

  const reload = useCallback(async () => {
    try {
      apply(await fetchAll());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [fetchAll, apply]);

  // ---------- Filtering, all in the browser ----------
  const genres = useMemo(() => [...new Set(items.map((i) => i.genre))].sort(), [items]);

  const counts = useMemo(() => {
    const result = {} as Record<TabKey, number>;
    for (const t of tabs) result[t.key] = items.filter((i) => matchesTab(i, t.key)).length;
    return result;
  }, [items]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = items.filter(
      (i) =>
        matchesTab(i, tab) &&
        (genre === "all" || i.genre === genre) &&
        (!q || i.title.toLowerCase().includes(q) || i.author.toLowerCase().includes(q)),
    );
    const sorters: Record<SortKey, (a: LibraryItem, b: LibraryItem) => number> = {
      recent: (a, b) => b.createdAt.localeCompare(a.createdAt),
      popular: (a, b) => b.popularity - a.popularity || a.title.localeCompare(b.title),
      title: (a, b) => a.title.localeCompare(b.title),
      progress: (a, b) => b.readPercent - a.readPercent || a.title.localeCompare(b.title),
    };
    return [...filtered].sort(sorters[sort]);
  }, [items, tab, genre, search, sort]);

  // ---------- Shelf + favorite ----------
  async function updateLibrary(item: LibraryItem, readingStatus: ReadingStatus | null, isFavorite: boolean) {
    setActionError(null);
    setBusyId(item.id);
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, readingStatus, isFavorite } : i)));
    try {
      await setLibraryState(item.id, { readingStatus, isFavorite });
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      await reload();   // progress and popularity can change too
      setBusyId(null);
      setLibraryVersion((v) => v + 1);
    }
  }

  if (loading) return <StateMessage type="loading" message="Loading manga…" />;
  if (error) return <StateMessage type="error" message={error} onRetry={() => { setLoading(true); reload(); }} />;

  const cardProps = (item: LibraryItem) => ({
    item,
    busy: busyId === item.id,
    onChangeStatus: (status: ReadingStatus | null) => updateLibrary(item, status, item.isFavorite),
    onToggleFavorite: () => updateLibrary(item, item.readingStatus, !item.isFavorite),
  });

  return (
    <div className="space-y-10">
      {/* Popular */}
      {popular.length > 0 && (
        <section>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-bold text-white">
                Popular Manga<span className="text-accent">.</span>
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                <FlameIcon size={15} className="text-orange-400" />
                Ranked by readers, favorites and chapters read
              </p>
            </div>
          </div>
          <PopularCarousel items={popular} />
        </section>
      )}

      {continueItem && <ContinueReadingCard item={continueItem} />}

      <RecommendationsSection refreshKey={libraryVersion} />

      {/* Browse */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-3xl font-bold text-white">
            All Manga<span className="text-accent">.</span>
          </h2>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-line bg-surface px-3 py-1 text-sm text-accent-soft">
              {items.length} series
            </span>
            {canPublish(user) && (
              <Link href="/publisher#submit" className={btnPrimary}>
                <PlusIcon size={16} /> Submit a series
              </Link>
            )}
          </div>
        </div>

        {/* Tabs + view toggle */}
        <div className="flex items-center justify-between gap-4">
          <div role="tablist" aria-label="Filter by shelf" className="no-scrollbar flex gap-1 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                  tab === t.key ? "bg-accent/15 text-white" : "text-slate-300 hover:bg-surface hover:text-white"
                }`}
              >
                {t.key === "favorites" && <StarIcon size={15} />}
                {t.label}
                <span
                  className={`rounded px-1.5 text-xs tabular-nums ${
                    tab === t.key ? "bg-accent text-white" : "bg-surface-2 text-slate-400"
                  }`}
                >
                  {counts[t.key]}
                </span>
              </button>
            ))}
          </div>

          <div className="hidden shrink-0 rounded-xl border border-line bg-surface p-1 sm:flex" role="group" aria-label="View">
            {(["grid", "list"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-pressed={view === v}
                aria-label={v === "grid" ? "Grid view" : "List view"}
                className={`flex h-9 w-10 items-center justify-center rounded-lg transition ${
                  view === v ? "bg-surface-3 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {v === "grid" ? <GridIcon size={17} /> : <ListIcon size={17} />}
              </button>
            ))}
          </div>
        </div>

        {/* Search + genre + sort */}
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <SearchIcon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <label htmlFor="search" className="sr-only">Search series or author</label>
            <input
              id="search"
              type="search"
              placeholder="Search series or author…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${input} h-11 bg-surface pl-11`}
            />
          </div>
          <div className="flex gap-3">
            <select aria-label="Genre" value={genre} onChange={(e) => setGenre(e.target.value)} className={`${selectClass} min-w-0 flex-1 md:w-44`}>
              <option value="all">All genres</option>
              {genres.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={`${selectClass} min-w-0 flex-1 md:w-44`}>
              {sorts.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>

        {actionError && <StateMessage type="error" message={actionError} />}

        {visible.length === 0 ? (
          <StateMessage
            type="empty"
            message={
              items.length === 0
                ? canPublish(user) ? "The catalog is empty. Add the first series!" : "No series yet. Check back soon."
                : tab === "favorites" && !search && genre === "all"
                  ? "No favorites yet. Tap the ☆ on a series to add it."
                  : "No series match your filters."
            }
          />
        ) : view === "grid" ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
            {visible.map((item) => (
              <MangaCard key={item.id} {...cardProps(item)} />
            ))}
          </div>
        ) : (
          <ul className={`${card} divide-y divide-line`}>
            {visible.map((item) => (
              <MangaListRow key={item.id} {...cardProps(item)} />
            ))}
          </ul>
        )}
      </section>

    </div>
  );
}
