import Link from "next/link";
import { padNumber } from "@/lib/labels";
import type { ChapterItem } from "@/lib/types";
import { CheckIcon, BookOpenIcon, TrashIcon } from "./icons";

type Props = {
  chapter: ChapterItem;
  onToggleRead: () => void;
  onDelete?: () => void;   // only passed for publisher/admin
  busy?: boolean;
};

const iconButton =
  "inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition hover:bg-surface-2 hover:text-white";

export default function ChapterListItem({ chapter, onToggleRead, onDelete, busy }: Props) {
  return (
    <li className="flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-6 sm:py-4">
      <span className="hidden w-8 shrink-0 text-sm tabular-nums text-muted sm:block">{padNumber(chapter.chapterNumber)}</span>

      <Link href={`/read/${chapter.id}`} className="min-w-0 flex-1 group">
        <p className="truncate font-display font-medium text-white group-hover:text-accent-soft">
          Ch. {chapter.chapterNumber}: {chapter.title}
        </p>
        <p className="text-sm text-muted">
          {chapter.pageCount} {chapter.pageCount === 1 ? "page" : "pages"}
          {!chapter.isRead && chapter.lastReadPage > 1 && (
            <span className="text-accent-soft"> · stopped on page {chapter.lastReadPage}</span>
          )}
        </p>
      </Link>

      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
        <button
          onClick={onToggleRead}
          disabled={busy}
          aria-pressed={chapter.isRead}
          aria-label={chapter.isRead ? `Mark chapter ${chapter.chapterNumber} as unread` : `Mark chapter ${chapter.chapterNumber} as read`}
          className={`inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-lg text-sm sm:w-auto sm:min-w-24 sm:px-4 font-medium transition disabled:opacity-50 ${
            chapter.isRead
              ? "bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
              : "bg-surface-3 text-slate-200 hover:bg-surface-3/70"
          }`}
        >
          <CheckIcon size={16} className={chapter.isRead ? "" : "opacity-40 sm:hidden"} />
          <span className="hidden sm:inline">{chapter.isRead ? "Read" : "Unread"}</span>
        </button>

        <Link href={`/read/${chapter.id}`} className={iconButton} aria-label={`Open chapter ${chapter.chapterNumber}`}>
          <BookOpenIcon size={18} />
        </Link>

        {onDelete && (
          <button
            onClick={onDelete}
            disabled={busy}
            className={`${iconButton} hover:text-red-300`}
            aria-label={`Delete chapter ${chapter.chapterNumber}`}
          >
            <TrashIcon size={18} />
          </button>
        )}
      </div>
    </li>
  );
}
