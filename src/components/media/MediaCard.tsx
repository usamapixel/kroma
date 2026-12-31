import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCategoryPresentation } from "@/lib/category-registry";
import type { MediaItem } from "@/types/media";
import { Badge } from "@/components/ui/Badge";
import { MediaArtwork } from "./MediaArtwork";
import { SaveButton } from "./SaveButton";

interface MediaCardProps {
  item: MediaItem;
  variant?: "poster" | "feature" | "plate" | "compact";
  indexLabel?: string;
  preload?: boolean;
  eager?: boolean;
  sizes?: string;
}

export function MediaCard({
  item,
  variant = "poster",
  indexLabel,
  preload = false,
  eager = false,
  sizes,
}: MediaCardProps) {
  const category = getCategoryPresentation(item.category);
  const hasRating = item.rating > 0;
  const hasYear = item.year > 0;
  const taglineText = item.tagline.trim();
  const featureBody = item.editorialNote.trim() || item.synopsis.trim();
  const cardExcerpt = taglineText || item.synopsis.trim();

  if (variant === "compact") {
    return (
      <Link
        href={`/media/${item.slug}`}
        className="group flex items-center gap-4 border-b border-[#121110]/15 py-3.5 transition hover:bg-[#E7DFD0]/70"
      >
        <div className="w-12 shrink-0">
          <MediaArtwork item={item} aspect="auto" sizes="48px" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
            <span className={category.accentClass}>{category.shortLabel}</span>
            <span className="text-[#6F6A60]">{"//"}</span>
            <span className="tabular-index text-[#6F6A60]">{hasYear ? item.year : "—"}</span>
          </div>
          <h3 className="truncate font-display text-xl leading-tight text-[#121110] transition group-hover:text-[#153EE8]">
            {item.title}
          </h3>
          <p className="truncate text-xs text-[#544F46]">{item.creator}</p>
        </div>
        <div className="shrink-0 pr-1 text-right font-mono text-xs font-semibold tabular-index text-[#121110]">
          {hasRating ? item.rating.toFixed(1) : "—"}
        </div>
      </Link>
    );
  }

  /* Pure museum-mat plate for Contact Sheet & Exhibition walls */
  if (variant === "plate") {
    return (
      <article className="group flex h-full flex-col justify-between border border-[#121110]/20 bg-[#FAF7F0] p-3 transition hover:border-[#121110]">
        <div className="relative">
          <Link href={`/media/${item.slug}`} className="block">
            <MediaArtwork
              item={item}
              aspect="auto"
              preload={preload}
              eager={eager}
              sizes={sizes ?? "(max-width: 1024px) 50vw, 25vw"}
            />
          </Link>
          <div className="absolute top-2 right-2 z-20 opacity-95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <SaveButton slug={item.slug} title={item.title} variant="icon" />
          </div>
        </div>

        <Link href={`/media/${item.slug}`} className="mt-3 block">
          <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#6F6A60]">
            <span className={category.accentClass}>{category.shortLabel}</span>
            <span className="tabular-index">{hasYear ? item.year : "—"}</span>
          </div>
          <h3 className="mt-1 truncate font-display text-xl leading-tight text-[#121110] transition-colors group-hover:text-[#153EE8]">
            {item.title}
          </h3>
        </Link>
      </article>
    );
  }

  /* Broadsheet lead spread */
  if (variant === "feature") {
    return (
      <article className="group grid gap-6 border-y-2 border-[#121110] py-10 lg:grid-cols-12 lg:items-center lg:gap-0">
        <Link href={`/media/${item.slug}`} className="lg:col-span-7">
          <MediaArtwork
            item={item}
            aspect="landscape"
            showMeta={true}
            preload={preload}
            eager={eager}
            sizes={sizes ?? "(max-width: 1024px) 100vw, 58vw"}
          />
        </Link>

        <div className="flex flex-col justify-between lg:col-span-5 lg:-ml-10 lg:z-20 lg:border-[1.5px] lg:border-[#121110] lg:bg-[#FAF7F0] lg:p-8">
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-2.5">
              {indexLabel ? (
                <Badge variant="chartreuse">{indexLabel}</Badge>
              ) : null}
              <Badge variant="custom" className={category.badgeClass}>
                {category.label}
              </Badge>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6F6A60] tabular-index">
                {item.artwork.editionCode}
              </span>
            </div>

            <Link href={`/media/${item.slug}`}>
              <h3 className="font-display text-4xl leading-[0.94] tracking-[-0.025em] text-[#121110] transition-colors group-hover:text-[#153EE8] sm:text-5xl">
                {item.title}
              </h3>
            </Link>

            {taglineText ? (
              <div className="mt-4 flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="font-display text-4xl leading-[0.7] text-[#BA2B13]"
                >
                  “
                </span>
                <p className="font-display text-xl italic leading-snug text-[#3D3A34] sm:text-2xl">
                  {taglineText}
                </p>
              </div>
            ) : null}

            {featureBody ? (
              <p className="mt-4 text-sm leading-relaxed text-[#544F46]">
                {featureBody}
              </p>
            ) : null}
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#121110]/20 pt-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#3D3A34]">
              <span>{item.creator}</span>
              {hasRating ? (
                <>
                  <span className="mx-1.5 text-[#121110]/30">{"//"}</span>
                  <span className="tabular-index text-[#BA2B13] font-semibold">
                    {item.rating.toFixed(1)}
                  </span>
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-4">
              <SaveButton slug={item.slug} title={item.title} variant="text" />
              <Link
                href={`/media/${item.slug}`}
                className="group/link inline-flex min-h-[44px] items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#153EE8] transition hover:text-[#121110] lg:min-h-0"
              >
                <span className="inline-flex items-center gap-1 border-b border-[#153EE8] pb-0.5 transition group-hover/link:border-[#121110]">
                  Dossier
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  /* Standard editorial plate */
  return (
    <article className="group flex h-full flex-col justify-between">
      <div>
        <div className="relative">
          <Link href={`/media/${item.slug}`} className="block">
            <MediaArtwork
              item={item}
              aspect="auto"
              preload={preload}
              eager={eager}
              sizes={sizes ?? "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
            />
          </Link>

          <div className="absolute top-2.5 right-2.5 z-20 opacity-95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <SaveButton slug={item.slug} title={item.title} variant="icon" />
          </div>
        </div>

        <Link href={`/media/${item.slug}`} className="mt-4 block">
          <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em]">
            <span className={`font-semibold ${category.accentClass}`}>
              {category.label}
            </span>
            <span className="tabular-index text-[#6F6A60]">
              {item.artwork.editionCode}
            </span>
          </div>

          <h3 className="font-display text-[28px] leading-[1.02] tracking-[-0.015em] text-[#121110] transition-colors group-hover:text-[#153EE8]">
            {item.title}
          </h3>

          {cardExcerpt ? (
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#544F46]">
              {cardExcerpt}
            </p>
          ) : null}
        </Link>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#121110]/20 pt-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#544F46]">
        <span className="truncate">{item.creator}</span>
        <div className="flex shrink-0 items-center gap-2 tabular-index">
          <span>{hasYear ? item.year : "—"}</span>
          {hasRating ? (
            <>
              <span className="text-[#121110]/30">/</span>
              <span className="font-semibold text-[#121110]">
                {item.rating.toFixed(1)}
              </span>
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}
