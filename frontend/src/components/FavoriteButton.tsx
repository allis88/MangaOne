import { btnIcon } from "@/lib/ui";
import { StarIcon } from "./icons";

export default function FavoriteButton({ active, onClick, disabled }: { active: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={active ? "Remove from favorites" : "Add to favorites"}
      title={active ? "Remove from favorites" : "Add to favorites"}
      className={`${btnIcon} ${active ? "border-amber-400/50 text-amber-300 hover:text-amber-200" : ""}`}
    >
      <StarIcon size={17} filled={active} />
    </button>
  );
}
