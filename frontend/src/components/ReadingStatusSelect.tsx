import { readingStatusLabels, readingStatuses } from "@/lib/labels";
import type { ReadingStatus } from "@/lib/types";

type Props = {
  value: ReadingStatus | null;
  onChange: (status: ReadingStatus | null) => void;
  label: string;
  disabled?: boolean;
};

export default function ReadingStatusSelect({ value, onChange, label, disabled }: Props) {
  return (
    <select
      aria-label={label}
      value={value ?? ""}
      disabled={disabled}
      onChange={(e) => onChange((e.target.value || null) as ReadingStatus | null)}
      className="h-10 w-full min-w-0 rounded-lg border border-line bg-bg/60 pl-3.5 text-sm text-slate-100 transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:opacity-50"
    >
      <option value="">Not in library</option>
      {readingStatuses.map((status) => (
        <option key={status} value={status}>
          {readingStatusLabels[status]}
        </option>
      ))}
    </select>
  );
}
