import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

type Props = { page: number; total: number; onPrev: () => void; onNext: () => void };

const button =
  "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";

export default function ReaderControls({ page, total, onPrev, onNext }: Props) {
  return (
    <div className="flex items-center justify-center gap-3">
      <button onClick={onPrev} disabled={page <= 1} className={button}>
        <ChevronLeftIcon size={16} /> Previous page
      </button>
      <span className="min-w-20 text-center text-sm tabular-nums text-muted" aria-live="polite">
        {page} / {total}
      </span>
      <button onClick={onNext} disabled={page >= total} className={button}>
        Next page <ChevronRightIcon size={16} />
      </button>
    </div>
  );
}
