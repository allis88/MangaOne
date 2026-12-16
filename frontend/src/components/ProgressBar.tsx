export default function ProgressBar({ value, label }: { value: number; label?: string }) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Reading progress"}
      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ${clamped === 100 ? "bg-success" : "bg-accent"}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
