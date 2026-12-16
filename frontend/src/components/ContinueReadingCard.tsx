import Link from "next/link";
import type { ContinueItem } from "@/lib/types";
import { btnPrimary } from "@/lib/ui";
import Cover from "./Cover";
import { ArrowRightIcon, ClockIcon } from "./icons";
import ProgressBar from "./ProgressBar";

export default function ContinueReadingCard({ item }: { item: ContinueItem }) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-r from-surface via-surface to-accent/15 p-5 sm:p-6">
      {/* Decorative diagonal shapes */}
      <div className="pointer-events-none absolute -right-10 top-0 h-full w-64 skew-x-[-20deg] bg-white/[0.025]" />
      <div className="pointer-events-none absolute right-40 top-0 h-full w-24 skew-x-[-20deg] bg-white/[0.02]" />

      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <Link href={`/series/${item.seriesId}`} className="shrink-0">
          <Cover url={item.coverImageUrl} title={item.seriesTitle} className="aspect-[3/4] w-28 rounded-lg shadow-xl shadow-black/40" />
        </Link>

        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent-soft">
            <ClockIcon size={15} /> Continue reading
          </p>
          <h2 className="mt-2 truncate font-display text-3xl font-bold text-white">{item.seriesTitle}</h2>
          <p className="mt-1 text-sm text-slate-300">
            Chapter {item.chapterNumber}
            <span className="mx-2 text-muted">•</span>Page {item.page}
            <span className="mx-2 text-muted">•</span>
            {item.chapterTitle}
          </p>
          <div className="mt-4 flex items-center gap-3">
            <div className="w-44">
              <ProgressBar value={item.readPercent} label={`${item.seriesTitle} progress`} />
            </div>
            <span className="text-xs text-slate-300">{item.readPercent}% read</span>
          </div>
          <Link href={`/read/${item.chapterId}`} className={`${btnPrimary} mt-5`}>
            Resume Reading <ArrowRightIcon size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}
