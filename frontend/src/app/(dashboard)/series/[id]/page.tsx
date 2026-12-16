"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import ChapterFormDialog from "@/components/ChapterFormDialog";
import ChapterListItem from "@/components/ChapterListItem";
import CommentSection from "@/components/CommentSection";
import Cover from "@/components/Cover";
import FavoriteButton from "@/components/FavoriteButton";
import { ArrowLeftIcon, ArrowUpDownIcon, BookOpenIcon, PlusIcon, TrashIcon } from "@/components/icons";
import ProgressBar from "@/components/ProgressBar";
import ReadingStatusSelect from "@/components/ReadingStatusSelect";
import SeriesFormDialog from "@/components/SeriesFormDialog";
import StateMessage from "@/components/StateMessage";
import { deleteChapter, deleteSeries, errorMessage, getSeries, setChapterRead, setLibraryState } from "@/lib/api";
import { seriesStatusLabels } from "@/lib/labels";
import type { ReadingStatus, SeriesDetail } from "@/lib/types";
import { btnOutline, btnPrimary, card } from "@/lib/ui";

const statusColors = {
  ongoing: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  completed: "border-sky-400/30 bg-sky-400/10 text-sky-300",
  hiatus: "border-amber-400/30 bg-amber-400/10 text-amber-300",
};

export default function SeriesPage() {
  const { id } = useParams<{ id: string }>();
  const seriesId = Number(id);
  const router = useRouter();

  const [series, setSeries] = useState<SeriesDetail | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ascending, setAscending] = useState(true);
  const [showAddChapter, setShowAddChapter] = useState(false);

  const load = useCallback(async () => {
    try {
      setSeries(await getSeries(seriesId));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [seriesId]);

  useEffect(() => {
    let active = true;
    getSeries(seriesId)
      .then((data) => {
        if (!active) return;
        setSeries(data);
        setError(null);
      })
      .catch((e) => active && setError(errorMessage(e)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [seriesId]);

  // Runs a change, then reloads so progress numbers stay correct
  async function run(action: () => Promise<unknown>) {
    setActionError(null);
    setBusy(true);
    try {
      await action();
      await load();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <StateMessage type="loading" message="Loading series…" />;
  if (error || !series)
    return (
      <StateMessage type="error" message={error ?? "Series not found."} onRetry={() => { setLoading(true); load(); }}>
        <Link href="/library" className="mt-4 block text-sm text-accent-soft hover:underline">Back to library</Link>
      </StateMessage>
    );

  const current = series;
  const publisher = current.canManage;   // its own publisher, or an admin
  const chapters = ascending ? current.chapters : [...current.chapters].reverse();
  const nextNumber = Math.max(0, ...current.chapters.map((c) => c.chapterNumber)) + 1;
  const continueTarget = current.continueReading?.id ?? current.chapters[0]?.id;
  const continueLabel =
    current.readChapters === 0
      ? "Start reading"
      : current.continueReading
        ? `Continue Ch. ${current.continueReading.chapterNumber}`
        : "Read again";

  function changeShelf(readingStatus: ReadingStatus | null) {
    run(() => setLibraryState(current.id, { readingStatus, isFavorite: current.isFavorite }));
  }

  function toggleFavorite() {
    run(() => setLibraryState(current.id, { readingStatus: current.readingStatus, isFavorite: !current.isFavorite }));
  }

  function removeChapter(chapterId: number, number: number) {
    if (!confirm(`Delete chapter ${number}? This can't be undone.`)) return;
    run(() => deleteChapter(chapterId));
  }

  async function removeSeries() {
    if (!confirm(`Delete "${current.title}" and all its chapters? This can't be undone.`)) return;
    setBusy(true);
    try {
      await deleteSeries(current.id);
      router.replace("/library");
    } catch (e) {
      setActionError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <Link href="/library" className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white">
        <ArrowLeftIcon size={16} /> Back to library
      </Link>

      {/* Only the publisher and admins ever see unpublished series */}
      {current.approvalStatus !== "approved" && (
        <div
          role="status"
          className={`rounded-2xl border px-5 py-4 text-sm ${
            current.approvalStatus === "pending"
              ? "border-amber-400/30 bg-amber-400/10 text-amber-100"
              : "border-red-400/30 bg-red-400/10 text-red-100"
          }`}
        >
          {current.approvalStatus === "pending" ? (
            <>
              <span className="font-semibold">Waiting for review.</span> Readers can&apos;t see this series until an admin approves it.
            </>
          ) : (
            <>
              <span className="font-semibold">Rejected:</span> {current.reviewNote} — edit the series to send it back for review.
            </>
          )}
        </div>
      )}

      {/* Hero */}
      <section className={`${card} flex flex-col gap-8 p-6 sm:flex-row sm:p-8`}>
        <Cover
          url={current.coverImageUrl}
          title={current.title}
          className="aspect-[3/4] w-40 shrink-0 self-center rounded-xl shadow-xl shadow-black/40 sm:w-52 sm:self-start"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.15em] text-accent-soft">{current.genre}</span>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusColors[current.status]}`}>
              {seriesStatusLabels[current.status]}
            </span>
          </div>
          <h1 className="mt-3 font-display text-4xl font-bold text-white sm:text-5xl">{current.title}</h1>
          <p className="mt-2 text-slate-300">By {current.author}</p>
          {current.description && <p className="mt-5 max-w-2xl leading-relaxed text-slate-300">{current.description}</p>}

          <div className="mt-6 max-w-xl space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-200">Overall reading progress</span>
              <span className="text-accent-soft">
                {current.readChapters} / {current.chapterCount} chapters
              </span>
            </div>
            <ProgressBar value={current.readPercent} label="Overall reading progress" />
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {continueTarget && (
              <Link href={`/read/${continueTarget}`} className={btnPrimary}>
                <BookOpenIcon size={16} /> {continueLabel}
              </Link>
            )}
            {publisher && (
              <>
                <button onClick={() => setShowAddChapter(true)} className={continueTarget ? btnOutline : btnPrimary}>
                  <PlusIcon size={16} /> Add Chapter
                </button>
                <button onClick={() => setShowEdit(true)} className={btnOutline}>
                  Edit series
                </button>
                <button onClick={removeSeries} disabled={busy} className={`${btnOutline} hover:border-red-400/50 hover:text-red-300`}>
                  <TrashIcon size={16} /> Delete series
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Shelf */}
      <section className={`${card} flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between`}>
        <div>
          <h2 className="font-display font-semibold text-white">In your library</h2>
          <p className="text-sm text-muted">Choose a shelf and save your favorites. Plan to Read resets progress.</p>
        </div>
        <div className="sm:w-72">
          <p className="mb-1.5 text-xs text-muted">Reading status</p>
          <div className="flex gap-2">
            <ReadingStatusSelect value={current.readingStatus} onChange={changeShelf} label="Reading status" disabled={busy} />
            <FavoriteButton active={current.isFavorite} onClick={toggleFavorite} disabled={busy} />
          </div>
        </div>
      </section>

      {actionError && <StateMessage type="error" message={actionError} />}

      {/* Chapters */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-3 font-display text-2xl font-semibold text-white">
            Chapters
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm font-medium text-slate-300">{current.chapterCount}</span>
          </h2>
          {current.chapterCount > 1 && (
            <button onClick={() => setAscending((a) => !a)} className="inline-flex items-center gap-1.5 text-sm text-slate-300 hover:text-white">
              Chapter order {ascending ? "↑" : "↓"} <ArrowUpDownIcon size={14} className="sr-only" />
            </button>
          )}
        </div>

        {chapters.length === 0 ? (
          <StateMessage
            type="empty"
            message={publisher ? "No chapters yet. Add the first one with “Add Chapter”." : "No chapters have been published yet."}
          />
        ) : (
          <ul className={`${card} divide-y divide-line overflow-hidden`}>
            {chapters.map((chapter) => (
              <ChapterListItem
                key={chapter.id}
                chapter={chapter}
                busy={busy}
                onToggleRead={() => run(() => setChapterRead(chapter.id, !chapter.isRead))}
                onDelete={publisher ? () => removeChapter(chapter.id, chapter.chapterNumber) : undefined}
              />
            ))}
          </ul>
        )}
      </section>

      <CommentSection target={{ kind: "series", id: current.id }} title="Comments" />

      {showEdit && (
        <SeriesFormDialog
          open
          seriesId={current.id}
          initial={{
            title: current.title, author: current.author, genre: current.genre, description: current.description,
            coverImageUrl: current.coverImageUrl, status: current.status,
          }}
          onClose={() => setShowEdit(false)}
          onSaved={() => load()}
        />
      )}

      {showAddChapter && (
        <ChapterFormDialog
          seriesId={current.id}
          nextNumber={nextNumber}
          open
          onClose={() => setShowAddChapter(false)}
          onCreated={load}
        />
      )}
    </div>
  );
}
