"use client";

import { Bookmark } from "lucide-react";
import { useSavedMedia } from "@/hooks/useSavedMedia";

interface SaveButtonProps {
  slug: string;
  title: string;
  variant?: "icon" | "pill" | "text";
  className?: string;
}

export function SaveButton({
  slug,
  title,
  variant = "icon",
  className = "",
}: SaveButtonProps) {
  const { isSaved, toggleSaved } = useSavedMedia();
  const saved = isSaved(slug);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    toggleSaved(slug);
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={saved}
        className={`relative inline-flex min-h-[44px] items-center gap-2 rounded-[2px] border px-4 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] transition ${
          saved
            ? "border-[#BA2B13] bg-[#BA2B13] text-[#FAF7F1]"
            : "border-[#161513]/30 bg-[#FAF7F1] text-[#161513] hover:border-[#161513] hover:bg-[#161513] hover:text-[#F4EFE6]"
        } ${className}`}
      >
        <Bookmark
          aria-hidden="true"
          className={`h-3.5 w-3.5 ${saved ? "fill-[#FAF7F1]" : ""}`}
        />
        {saved ? (
          <>
            Saved in Dossier<span className="sr-only"> — remove {title}</span>
          </>
        ) : (
          <>
            Save Entry<span className="sr-only">: {title}</span>
          </>
        )}
      </button>
    );
  }

  if (variant === "text") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={saved}
        className={`relative inline-flex min-h-[44px] items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition lg:min-h-0 ${
          saved ? "text-[#BA2B13]" : "text-[#656057] hover:text-[#1B45B8]"
        } ${className}`}
      >
        <Bookmark
          aria-hidden="true"
          className={`h-3 w-3 ${saved ? "fill-[#BA2B13]" : ""}`}
        />
        {saved ? (
          <>
            Saved<span className="sr-only"> — remove {title}</span>
          </>
        ) : (
          <>
            Save<span className="sr-only"> {title}</span>
          </>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-[1px] border transition ${
        saved
          ? "border-[#BA2B13] bg-[#BA2B13] text-[#FAF7F1]"
          : "border-[#161513]/25 bg-[#FAF7F1] text-[#161513] hover:border-[#161513] hover:bg-[#161513] hover:text-[#FAF7F1]"
      } ${className}`}
    >
      <Bookmark
        aria-hidden="true"
        className={`h-3.5 w-3.5 ${saved ? "fill-[#FAF7F1]" : ""}`}
      />
    </button>
  );
}
