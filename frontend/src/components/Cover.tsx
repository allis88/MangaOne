// Cover image, or a gradient placeholder with the title when there's no image.
export default function Cover({ url, title, className = "" }: { url: string | null; title: string; className?: string }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- covers come from any external URL
    return <img src={url} alt={`Cover of ${title}`} className={`object-cover ${className}`} />;
  }
  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br from-accent/40 via-surface-2 to-surface p-4 text-center ${className}`}
    >
      <span className="font-display text-lg font-semibold text-white/80">{title}</span>
    </div>
  );
}
