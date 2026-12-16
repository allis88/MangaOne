import { assetUrl } from "@/lib/api";
import { initials } from "@/lib/auth";

const sizes = {
  sm: "h-9 w-9 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-24 w-24 text-2xl",
};

// Profile picture, or the person's initials when they haven't uploaded one.
export default function Avatar({
  name,
  url,
  size = "md",
  className = "",
}: {
  name: string;
  url: string | null | undefined;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const src = assetUrl(url);
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-3 font-semibold text-slate-100 ${sizes[size]} ${className}`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- served by the API
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
