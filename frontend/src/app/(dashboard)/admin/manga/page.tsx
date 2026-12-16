"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import ApprovalBadge from "@/components/ApprovalBadge";
import Cover from "@/components/Cover";
import { SearchIcon, TrashIcon } from "@/components/icons";
import StateMessage from "@/components/StateMessage";
import { deleteSeries, errorMessage, getAdminSeries } from "@/lib/api";
import type { SeriesAdminItem } from "@/lib/types";
import { btnOutline, card, input } from "@/lib/ui";

export default function AdminMangaPage() {
  const [items, setItems] = useState<SeriesAdminItem[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const reload = useCallback(async () => {
    try {
      setItems(await getAdminSeries());
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAdminSeries()
      .then((list) => active && setItems(list))
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (items ?? []).filter((s) => !q || s.title.toLowerCase().includes(q) || (s.submittedBy ?? "").toLowerCase().includes(q));
  }, [items, search]);

  async function remove(s: SeriesAdminItem) {
    if (!confirm(`Delete "${s.title}" with all ${s.chapterCount} chapters, its comments and everyone's progress? This can't be undone.`)) return;
    setBusyId(s.id);
    try {
      await deleteSeries(s.id);
      setNotice(`"${s.title}" was deleted.`);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="relative max-w-md">
        <SearchIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <label htmlFor="manga-search" className="sr-only">Search manga or publisher</label>
        <input id="manga-search" type="search" placeholder="Search title or publisher…" value={search} onChange={(e) => setSearch(e.target.value)} className={`${input} pl-10`} />
      </div>

      {notice && <p role="status" className="rounded-lg bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</p>}
      {error && <StateMessage type="error" message={error} />}

      {!items ? (
        !error && <StateMessage type="loading" message="Loading manga…" />
      ) : visible.length === 0 ? (
        <StateMessage type="empty" message="No manga found." />
      ) : (
        <ul className={`${card} divide-y divide-line`}>
          {visible.map((s) => (
            <li key={s.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <Cover url={s.coverImageUrl} title={s.title} className="aspect-[3/4] w-12 shrink-0 rounded-md" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium text-white">{s.title}</p>
                    <ApprovalBadge status={s.approvalStatus} />
                  </div>
                  <p className="text-xs text-muted">
                    by {s.submittedBy ?? "deleted account"} · {s.chapterCount} chapters · {s.readers} readers · {s.comments} comments
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Link href={`/series/${s.id}`} className={btnOutline}>Open</Link>
                <button onClick={() => remove(s)} disabled={busyId === s.id} className={`${btnOutline} hover:border-red-400/50 hover:text-red-300`}>
                  <TrashIcon size={16} /> Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
