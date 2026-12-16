import Link from "next/link";
import { BookOpenIcon } from "./icons";

export default function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="MangaReader home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white shadow-lg shadow-accent/30">
        <BookOpenIcon size={18} />
      </span>
      <span className="font-display text-xl font-bold tracking-tight text-white">
        Manga<span className="text-accent-soft">Reader</span>
      </span>
    </Link>
  );
}
