"use client";

import { useState } from "react";
import Image from "next/image";
import {
  resolveArtworkFraming,
  type ArtworkAspectPreset,
} from "@/lib/artwork-framing";
import { isAllowedAuthenticArtworkUrl } from "@/lib/artwork-validation";
import { getCategoryPresentation } from "@/lib/category-registry";
import type { MediaAssetRecord, MediaItem } from "@/types/media";

interface MediaArtworkProps {
  item: MediaItem;
  artwork?: MediaAssetRecord | null;
  aspect?: ArtworkAspectPreset;
  showMeta?: boolean;
  preload?: boolean;
  eager?: boolean;
  sizes?: string;
  className?: string;
}

function formatEditorialRightsLabel(licenseCode: string): string {
  const normalized = licenseCode.trim().toUpperCase();
  if (
    normalized === "OFFICIAL COVER" ||
    normalized === "OFFICIAL PROMO" ||
    normalized === ""
  ) {
    return "© Rightsholder · Editorial ID";
  }
  return licenseCode;
}

export function MediaArtwork({
  item,
  artwork: artworkProp,
  aspect = "auto",
  showMeta = false,
  preload = false,
  eager = false,
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
  className = "",
}: MediaArtworkProps) {
  const artwork = artworkProp ?? item.primaryArtwork ?? null;
  const category = getCategoryPresentation(item.category);
  const [failed, setFailed] = useState(false);

  const treatment = category.frameTreatment;
  const { aspectClass, fitClass, orientation } = resolveArtworkFraming({
    frameTreatment: treatment,
    aspect,
    widthPx: artwork?.widthPx,
    heightPx: artwork?.heightPx,
  });
  const hasPhoto =
    Boolean(artwork?.src) &&
    isAllowedAuthenticArtworkUrl(artwork!.src) &&
    !failed;

  const isManga = treatment === "manga";
  const isBook = treatment === "book";
  const isMusic = treatment === "vinyl";
  const isAnime = treatment === "cel";
  const isMovie = treatment === "cinema";
  const isTv = treatment === "broadcast";
  const isGame = treatment === "game";

  const frameClass = isManga
    ? "border-[1.5px] border-[#161513]"
    : isTv
      ? "border border-[#161513]/20 border-t-[3px] border-t-[#161513]"
      : "border border-[#161513]/18";

  return (
    <div className={`relative ${className}`}>
      {/* Vinyl disc peeking out from music sleeves on hover */}
      {isMusic &&
      showMeta === false &&
      orientation === "square" &&
      aspectClass === "aspect-square" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[6%] right-0 h-[88%] w-[88%] rounded-full bg-[#161513] opacity-0 transition-all duration-500 ease-out group-hover:translate-x-[14%] group-hover:opacity-100"
        >
          <div className="absolute inset-[14%] rounded-full border border-[#F4EFE6]/12" />
          <div className="absolute inset-[28%] rounded-full border border-[#F4EFE6]/10" />
          <div className="absolute inset-[36%] rounded-full bg-[#C83E1B]" />
          <div className="absolute inset-[47%] rounded-full bg-[#F4EFE6]" />
        </div>
      ) : null}

      <div
        className={`@container relative z-10 overflow-hidden bg-[#EAE3D5] ${aspectClass} ${frameClass}`}
      >
        {hasPhoto ? (
          <Image
            src={artwork!.src}
            alt={artwork!.alt || item.title}
            fill
            preload={preload}
            fetchPriority={preload ? "high" : undefined}
            loading={!preload && eager ? "eager" : undefined}
            sizes={sizes}
            onError={() => setFailed(true)}
            className={`${fitClass} transition-transform duration-700 ease-out group-hover:scale-[1.02]`}
            style={{
              objectPosition: artwork?.objectPosition ?? "center",
            }}
          />
        ) : (
          /* Tasteful editorial archival print plate fallback (no fake movie poster) */
          <div className="flex h-full w-full flex-col justify-between bg-[#EAE3D5] p-1.5 text-[#161513] @[120px]:p-3 @[200px]:p-5">
            {/* Compact thumbnail stamp (< 120px wide, e.g. 56×35px Index view) */}
            <div className="flex h-full w-full flex-col items-center justify-center text-center @[120px]:hidden">
              <span className="font-mono text-[8px] font-bold uppercase tracking-[0.14em] text-[#153EE8]">
                {category.shortLabel}
              </span>
              <span className="mt-0.5 max-w-full truncate font-mono text-[7px] uppercase tracking-[0.06em] text-[#544F46] tabular-index">
                {item.year > 0 ? item.year : "PLT"}
              </span>
            </div>

            {/* Full editorial archival plate (>= 120px wide) */}
            <div className="hidden h-full w-full flex-col justify-between @[120px]:flex">
              <div className="flex min-w-0 items-center justify-between gap-1 font-mono text-[8px] uppercase tracking-[0.18em] text-[#656057] @[200px]:text-[9px] @[200px]:tracking-[0.2em]">
                <span className="truncate">{item.artwork.editionCode}</span>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C83E1B]" />
              </div>
              <div className="min-w-0 border-y border-[#161513]/18 py-2 @[200px]:py-4">
                <p className="hidden font-mono text-[9px] uppercase tracking-[0.22em] text-[#1B45B8] @[150px]:block">
                  Archival Plate · {category.label}
                </p>
                <p className="line-clamp-2 font-display text-base leading-[1.05] text-[#161513] @[150px]:mt-1.5 @[150px]:line-clamp-3 @[170px]:text-xl @[220px]:text-2xl @[270px]:text-3xl">
                  {item.title}
                </p>
              </div>
              <div className="hidden min-w-0 items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#656057] @[150px]:flex">
                <span className="min-w-0 truncate">{item.creator}</span>
                <span className="shrink-0 tabular-index">{item.year}</span>
              </div>
            </div>
          </div>
        )}

        {/* Book spine crease */}
        {isBook && hasPhoto ? (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 w-px bg-[#FAF7F1]/55"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[13px] w-px bg-[#161513]/30"
            />
          </>
        ) : null}

        {/* Animation cel registration marks */}
        {isAnime && hasPhoto ? (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 h-2.5 w-2.5 border-t border-l border-[#FAF7F1]/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 h-2.5 w-2.5 border-t border-r border-[#FAF7F1]/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-2 h-2.5 w-2.5 border-b border-l border-[#FAF7F1]/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b border-r border-[#FAF7F1]/85"
            />
          </>
        ) : null}

        {/* Cinema frame corner plate */}
        {isMovie && showMeta && hasPhoto ? (
          <div className="pointer-events-none absolute right-2.5 bottom-2.5 bg-[#161513]/85 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-[#F4EFE6]">
            35MM · {item.year}
          </div>
        ) : null}

        {/* Manga ink folio stamp */}
        {isManga && showMeta && hasPhoto ? (
          <div className="pointer-events-none absolute top-2.5 left-2.5 bg-[#161513] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#F4EFE6]">
            {item.artwork.editionCode}
          </div>
        ) : null}

        {/* Game technical bottom tick rule */}
        {isGame && hasPhoto ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 flex h-1.5 items-center justify-between bg-[#161513]/90 px-2"
          >
            <span className="h-[2px] w-8 bg-[#C83E1B]" />
            <span className="h-[2px] w-2 bg-[#F4EFE6]/60" />
          </div>
        ) : null}
      </div>

      {/* Archival photo caption when requested */}
      {showMeta && artwork ? (
        <div className="mt-2.5 flex items-baseline justify-between gap-3 border-t border-[#161513]/15 pt-2 font-mono text-[10px] tracking-[0.06em] text-[#656057]">
          <span className="truncate">{artwork.alt}</span>
          <span className="shrink-0 uppercase text-[#3F3C36]">
            {formatEditorialRightsLabel(artwork.license)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
