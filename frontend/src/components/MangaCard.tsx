import Link from "next/link";
import { readingStatusLabels } from "@/lib/labels";
import type { LibraryItem, ReadingStatus } from "@/lib/types";
import { btnOutline } from "@/lib/ui";
import Cover from "./Cover";
import FavoriteButton from "./FavoriteButton";
import { ArrowRightIcon, BookOpenIcon } from "./icons";
import ProgressBar from "./ProgressBar";
import ReadingStatusSelect from "./ReadingStatusSelect";

type Props = {
  item: LibraryItem;
  onChangeStatus: (status: ReadingStatus | null) => void;
  onToggleFavorite: () => void;
  busy?: boolean;
};

const badge = "rounded-md bg-black/70 px-2 py-0.5 text-xs font-medium text-white backdrop-blur-sm";

export default function MangaCard({ item, onChangeStatus, onToggleFavorite, busy }: Props) {
  const finished = item.chapterCount > 0 && item.readPercent === 100;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-surface-3">
      <div className="relative">
      <Link href={`/series/${item.id}`} className="group relative block aspect-[3/4] overflow-hidden bg-surface-2">
        <Cover
          url={item.coverImageUrl}
          title={item.title}
          className="h-full w-full transition duration-300 group-hover:scale-[1.03]"
        />
        {item.readingStatus && (
          <span className={`${badge} absolute left-2 top-2 sm:left-3 sm:top-3`}>{readingStatusLabels[item.readingStatus]}</span>
        )}
        <span className={`${badge} absolute bottom-2 left-2 sm:bottom-3 sm:left-3`}>{item.genre}</span>
      </Link>
      {/* Phones: the star sits on the cover so the small card stays tidy */}
      <div className="absolute right-2 top-2 rounded-lg bg-black/60 backdrop-blur-sm sm:hidden">
        <FavoriteButton active={item.isFavorite} onClick={onToggleFavorite} disabled={busy} />
      </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3 sm:gap-4 sm:p-5">
        <div className="min-w-0">
          <Link
            href={`/series/${item.id}`}
            className="block truncate font-display text-base font-semibold sm:text-lg text-white hover:text-accent-soft"
          >
            {item.title}
          </Link>
          <p className="truncate text-xs text-muted sm:text-sm">{item.author}</p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              {item.readChapters} / {item.chapterCount}<span className="hidden sm:inline"> Chapters</span>
            </span>
            <span>{item.readPercent}%</span>
          </div>
          <ProgressBar value={item.readPercent} label={`${item.title} reading progress`} />
        </div>

        {item.continueChapterId ? (
          <Link
            href={`/read/${item.continueChapterId}`}
            className="mt-auto flex items-center justify-between rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-sm sm:px-4 sm:py-2.5 font-medium text-slate-100 transition hover:border-surface-3 hover:bg-surface-2"
          >
            <span className="flex items-center gap-2.5">
              <BookOpenIcon size={17} />
              {finished ? "Read again" : "Read"}
            </span>
            <ArrowRightIcon size={17} />
          </Link>
        ) : (
          <span className={`${btnOutline} mt-auto cursor-default px-2 opacity-50`}>No chapters</span>
        )}
      </div>

      <div className="border-t border-line p-3 sm:px-5 sm:pb-5 sm:pt-4">
        <p className="mb-2 hidden text-xs text-muted sm:block">Reading status</p>
        <div className="flex gap-2">
          <ReadingStatusSelect
            value={item.readingStatus}
            onChange={onChangeStatus}
            label={`Reading status for ${item.title}`}
            disabled={busy}
          />
          <div className="hidden sm:block">
            <FavoriteButton active={item.isFavorite} onClick={onToggleFavorite} disabled={busy} />
          </div>
        </div>
      </div>
    </article>
  );
}
