"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import ChatBubble from "@/components/ChatBubble";
import CommentSection from "@/components/CommentSection";
import MangaReader from "@/components/MangaReader";
import RequireAuth from "@/components/RequireAuth";
import StateMessage from "@/components/StateMessage";
import { errorMessage, getChapter, saveChapterPage, setChapterRead } from "@/lib/api";
import type { ChapterView } from "@/lib/types";

export default function ReadPage() {
  return (
    <RequireAuth>
      <ReaderScreen />
      <ChatBubble />   {/* ask Manga Buddy about words while reading */}
    </RequireAuth>
  );
}

const navLink =
  "inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-300 transition hover:bg-surface-2 hover:text-white";

function ReaderScreen() {
  const { chapterId } = useParams<{ chapterId: string }>();
  const id = Number(chapterId);
  const router = useRouter();

  const [chapter, setChapter] = useState<ChapterView | null>(null);
  const [error, setError] = useState<{ id: number; message: string } | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    let active = true;
    getChapter(id)
      .then((c) => active && setChapter(c))
      .catch((e) => active && setError({ id, message: errorMessage(e) }));
    return () => {
      active = false;
    };
  }, [id]);

  // Save the page every time it changes, so "continue reading" opens on it next time
  const handlePageChange = useCallback(
    (page: number) => {
      saveChapterPage(id, page)
        .then(() => setSaveError(false))
        .catch(() => setSaveError(true));
    },
    [id],
  );

  async function handleFinish() {
    if (!chapter) return;
    setFinishing(true);
    try {
      if (!chapter.isRead) await setChapterRead(chapter.id, true);
      router.push(chapter.nextChapterId ? `/read/${chapter.nextChapterId}` : `/series/${chapter.mangaSeriesId}`);
    } catch (e) {
      setError({ id, message: errorMessage(e) });
    } finally {
      setFinishing(false);
    }
  }

  if (error?.id === id)
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <StateMessage type="error" message={error.message}>
          <Link href="/library" className="mt-4 block text-sm text-accent-soft hover:underline">Back to library</Link>
        </StateMessage>
      </div>
    );

  if (!chapter || chapter.id !== id) return <StateMessage type="loading" message="Opening chapter…" />;

  return (
    <div className="min-h-screen bg-[#0a0f1c]">
      <header className="sticky top-0 z-20 border-b border-line/60 bg-[#0a0f1c]/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
          <Link href={`/series/${chapter.mangaSeriesId}`} className={`${navLink} min-w-0`}>
            <ArrowLeftIcon size={16} className="shrink-0" />
            <span className="truncate">{chapter.seriesTitle}</span>
          </Link>
          <p className="hidden truncate font-display text-sm font-medium text-white md:block">
            Ch. {chapter.chapterNumber}: {chapter.title}
          </p>
          <nav className="flex shrink-0 items-center" aria-label="Chapter navigation">
            {chapter.previousChapterId ? (
              <Link href={`/read/${chapter.previousChapterId}`} className={navLink} aria-label="Previous chapter">
                <ChevronLeftIcon size={16} /> <span className="hidden sm:inline">Prev</span>
              </Link>
            ) : (
              <span className={`${navLink} pointer-events-none opacity-30`}><ChevronLeftIcon size={16} /></span>
            )}
            {chapter.nextChapterId ? (
              <Link href={`/read/${chapter.nextChapterId}`} className={navLink} aria-label="Next chapter">
                <span className="hidden sm:inline">Next</span> <ChevronRightIcon size={16} />
              </Link>
            ) : (
              <span className={`${navLink} pointer-events-none opacity-30`}><ChevronRightIcon size={16} /></span>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-3 py-6 sm:px-6">
        <p className="mb-4 text-center font-display text-sm text-white md:hidden">
          Ch. {chapter.chapterNumber}: {chapter.title}
        </p>
        {saveError && (
          <p role="alert" className="mb-4 text-center text-xs text-amber-300">
            Couldn&apos;t save your page. Check that the backend is running.
          </p>
        )}
        <MangaReader key={chapter.id} chapter={chapter} onPageChange={handlePageChange} onFinish={handleFinish} finishing={finishing} />

        <div className="mx-auto mt-14 max-w-3xl">
          <CommentSection target={{ kind: "chapter", id: chapter.id }} title={`Chapter ${chapter.chapterNumber} comments`} />
        </div>
      </main>
    </div>
  );
}
