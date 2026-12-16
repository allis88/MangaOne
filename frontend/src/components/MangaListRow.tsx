import Link from "next/link";
import { readingStatusLabels } from "@/lib/labels";
import type { LibraryItem, ReadingStatus } from "@/lib/types";
import Cover from "./Cover";
import FavoriteButton from "./FavoriteButton";
import { ArrowRightIcon } from "./icons";
import ProgressBar from "./ProgressBar";
import ReadingStatusSelect from "./ReadingStatusSelect";

type Props = {
  item: LibraryItem;
  onChangeStatus: (status: ReadingStatus | null) => void;
  onToggleFavorite: () => void;
  busy?: boolean;
};

// The list-view version of MangaCard.
export default function MangaListRow({ item, onChangeStatus, onToggleFavorite, busy }: Props) {
  return (
    <li className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
      <Link href={`/series/${item.id}`} className="flex min-w-0 flex-1 items-center gap-4">
        <Cover url={item.coverImageUrl} title={item.title} className="aspect-[3/4] w-14 shrink-0 rounded-md" />
        <div className="min-w-0">
          <p className="truncate font-display font-semibold text-white hover:text-accent-soft">{item.title}</p>
          <p className="truncate text-sm text-muted">
            {item.author} · {item.genre}
          </p>
          {item.readingStatus && (
            <span className="mt-1 inline-block rounded-md bg-surface-3 px-2 py-0.5 text-xs text-slate-200">
              {readingStatusLabels[item.readingStatus]}
            </span>
          )}
        </div>
      </Link>

      <div className="w-full sm:w-44">
        <div className="mb-1.5 flex justify-between text-xs text-muted">
          <span>{item.readChapters} / {item.chapterCount} ch.</span>
          <span>{item.readPercent}%</span>
        </div>
        <ProgressBar value={item.readPercent} label={`${item.title} reading progress`} />
      </div>

      <div className="flex items-center gap-2 sm:w-72">
        <ReadingStatusSelect value={item.readingStatus} onChange={onChangeStatus} label={`Reading status for ${item.title}`} disabled={busy} />
        <FavoriteButton active={item.isFavorite} onClick={onToggleFavorite} disabled={busy} />
        {item.continueChapterId ? (
          <Link
            href={`/read/${item.continueChapterId}`}
            aria-label={`Read ${item.title}`}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-white hover:bg-accent-hover"
          >
            <ArrowRightIcon size={17} />
          </Link>
        ) : (
          <span
            title="No chapters yet"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-muted opacity-50"
          >
            <ArrowRightIcon size={17} />
          </span>
        )}
      </div>
    </li>
  );
}
