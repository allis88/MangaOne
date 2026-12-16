"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChapterView } from "@/lib/types";
import { btnPrimary } from "@/lib/ui";
import { ArrowRightIcon, CheckIcon } from "./icons";
import ReaderControls from "./ReaderControls";

type Props = {
  chapter: ChapterView;
  onPageChange: (page: number) => void;
  onFinish: () => void;
  finishing?: boolean;
};

// Steps through the chapter's pages with buttons, clicking the image, or the arrow keys.
export default function MangaReader({ chapter, onPageChange, onFinish, finishing }: Props) {
  const total = chapter.pageUrls.length;
  const [page, setPage] = useState(() => Math.min(Math.max(chapter.lastReadPage, 1), total));

  const goTo = useCallback(
    (target: number) => {
      const next = Math.min(Math.max(target, 1), total);
      if (next === page) return;
      setPage(next);
      onPageChange(next);
      window.scrollTo({ top: 0 });
    },
    [page, total, onPageChange],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(page + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(page - 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, page]);

  // Preload the next page so flipping feels instant
  useEffect(() => {
    if (page < total) {
      const img = new window.Image();
      img.src = chapter.pageUrls[page];
    }
  }, [page, total, chapter.pageUrls]);

  // Phones: swipe left = next page, swipe right = previous page
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  function onTouchStart(e: React.TouchEvent) {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
  function onTouchEnd(e: React.TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) goTo(dx < 0 ? page + 1 : page - 1);
  }

  const isLastPage = page === total;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative w-full touch-pan-y select-none" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {/* eslint-disable-next-line @next/next/no-img-element -- pages are external image links */}
        <img
          src={chapter.pageUrls[page - 1]}
          alt={`Page ${page} of ${total}`}
          className="mx-auto max-h-[calc(100vh-11rem)] w-auto max-w-full rounded-lg bg-surface object-contain shadow-2xl shadow-black/50"
        />
        {/* Click the left/right third of the page to flip */}
        <button
          aria-label="Previous page"
          onClick={() => goTo(page - 1)}
          disabled={page <= 1}
          className="absolute inset-y-0 left-0 w-1/3 cursor-w-resize disabled:cursor-default"
        />
        <button
          aria-label="Next page"
          onClick={() => goTo(page + 1)}
          disabled={isLastPage}
          className="absolute inset-y-0 right-0 w-1/3 cursor-e-resize disabled:cursor-default"
        />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <ReaderControls page={page} total={total} onPrev={() => goTo(page - 1)} onNext={() => goTo(page + 1)} />
        {/* On the last page: finish the chapter right next to the page buttons */}
        {isLastPage && (
          <button onClick={onFinish} disabled={finishing} className={btnPrimary}>
            {!chapter.isRead && <CheckIcon size={16} />}
            {finishing
              ? "Saving…"
              : chapter.nextChapterId
                ? chapter.isRead ? "Next chapter" : "Mark as read & next"
                : chapter.isRead ? "Back to series" : "Mark as read"}
            {chapter.nextChapterId && <ArrowRightIcon size={16} />}
          </button>
        )}
      </div>
      <p className="hidden text-xs text-muted sm:block">Tip: use ← and → on your keyboard</p>
      <p className="text-xs text-muted sm:hidden">Tip: swipe or tap the sides of the page</p>
    </div>
  );
}
