"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getCategoryPresentation } from "@/lib/category-registry";
import type { MediaItem } from "@/types/media";
import { Badge } from "@/components/ui/Badge";
import { MediaArtwork } from "@/components/media/MediaArtwork";
import { SaveButton } from "@/components/media/SaveButton";

interface HeroShowcaseProps {
  items: MediaItem[];
  totalWorksCount?: number;
}

export function HeroShowcase({ items, totalWorksCount }: HeroShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = items[activeIndex] ?? items[0];
  const nextIndex = (activeIndex + 1) % items.length;
  const nextItem = items[nextIndex];

  if (!active) return null;
  const category = getCategoryPresentation(active.category);

  return (
    <section className="relative overflow-hidden border-b-2 border-[#121110] bg-[#F3EDE2]">
      <div className="mx-auto max-w-[1440px] px-4 pt-8 pb-10 sm:px-6 sm:pt-12 sm:pb-12 lg:px-10 lg:pt-14">
        {/* Monumental opening issue banner */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#121110]/25 pb-5 sm:flex-row sm:items-end">
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <span className="font-avant text-[42px] font-extrabold leading-[0.86] tracking-[-0.05em] text-[#121110] sm:text-6xl lg:text-[74px]">
              ISSUE <span className="text-[#153EE8]">04</span>
            </span>
            <span className="font-display text-2xl italic text-[#3D3A34] sm:text-3xl">
              Memory, Light & Architecture
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.2em]">
            <Badge variant="chartreuse">
              {(totalWorksCount ?? items.length).toLocaleString("en-US")} Works Indexed
            </Badge>
            <span className="text-[#6F6A60]">{"//"}</span>
            <span className="tabular-index text-[#121110]">
              Cover 0{activeIndex + 1} / 0{items.length}
            </span>
          </div>
        </div>

        {/* Asymmetric overlapping cover spread */}
        <div className="relative">
          {/* Vertical folio rail on wide screens */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 -right-1 hidden select-none font-mono text-[9px] uppercase tracking-[0.3em] text-[#6F6A60] xl:block"
            style={{ writingMode: "vertical-rl" }}
          >
            KROMA ARCHIVE · {active.artwork.editionCode} · {active.year}
          </div>

          <div
            key={active.slug}
            className="animate-editorial-reveal grid grid-cols-1 items-end gap-8 lg:grid-cols-12 lg:gap-0 xl:pr-8"
          >
            {/* Dominant right artwork plate */}
            <div className="order-1 lg:order-2 lg:col-span-8 lg:col-start-5 lg:row-start-1">
              <div className="relative">
                <Link href={`/media/${active.slug}`} className="group block">
                  <MediaArtwork
                    item={active}
                    aspect="landscape"
                    showMeta={true}
                    preload={true}
                    sizes="(max-width: 1024px) 100vw, 66vw"
                  />
                </Link>

                {/* Pinned next-plate preview button on desktop */}
                {nextItem ? (
                  <button
                    type="button"
                    onClick={() => setActiveIndex(nextIndex)}
                    className="group absolute top-4 right-4 z-20 hidden w-44 border-[1.5px] border-[#121110] bg-[#FAF7F0] p-2 text-left transition hover:border-[#153EE8] lg:block"
                  >
                    <div className="mb-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.18em] text-[#BA2B13]">
                      <span>
                        Next <span aria-hidden="true">→</span>
                      </span>
                      <span className="tabular-index text-[#6F6A60]">0{nextIndex + 1}</span>
                    </div>
                    <p className="truncate font-display text-base leading-tight text-[#121110] group-hover:text-[#153EE8]">
                      {nextItem.title}
                    </p>
                  </button>
                ) : null}
              </div>
            </div>

            {/* Overlapping editorial placard */}
            <div className="order-2 z-20 lg:order-1 lg:col-span-5 lg:col-start-1 lg:row-start-1 lg:mb-8">
              <div className="border-[1.5px] border-[#121110] bg-[#FAF7F0] p-6 sm:p-8 lg:p-9">
                <div className="mb-4 flex flex-wrap items-center gap-2.5">
                  <Badge variant="custom" className={category.badgeClass}>
                    {category.label}
                  </Badge>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6F6A60] tabular-index">
                    {active.artwork.editionCode}
                    {active.year > 0 ? ` · ${active.year}` : ""}
                    {active.rating > 0 ? (
                      <>
                        {" · Score "}
                        <strong className="text-[#121110]">
                          {active.rating.toFixed(1)}
                        </strong>
                      </>
                    ) : null}
                  </span>
                </div>

                <h1 className="font-display text-[48px] leading-[0.92] tracking-[-0.03em] text-[#121110] sm:text-6xl lg:text-[72px]">
                  {active.title}
                </h1>

                {active.originalTitle ? (
                  <p className="mt-2.5 text-sm tracking-[0.18em] text-[#6F6A60]">
                    {active.originalTitle}
                  </p>
                ) : null}

                {active.tagline.trim() ? (
                  <p className="mt-5 border-l-2 border-[#BA2B13] pl-4 font-display text-2xl italic leading-[1.18] text-[#3D3A34]">
                    “{active.tagline.trim()}”
                  </p>
                ) : null}

                <p className="mt-4 text-sm leading-[1.68] text-[#3D3A34]">
                  {active.synopsis}
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#121110]/20 pt-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#544F46]">
                    <span className="text-[#6F6A60]">{active.creatorRole}: </span>
                    <span className="font-semibold text-[#121110]">{active.creator}</span>
                    {active.durationOrLength.trim() ? (
                      <>
                        <span className="mx-2 text-[#121110]/25">/</span>
                        <span>{active.durationOrLength.trim()}</span>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/media/${active.slug}`}
                    className="group inline-flex min-h-[44px] items-center gap-2 border border-[#153EE8] bg-[#153EE8] px-5 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#FAF7F0] transition hover:bg-[#0F2EB3]"
                  >
                    Read Dossier
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    href="/explore"
                    className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#121110] bg-transparent px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#121110] transition hover:bg-[#121110] hover:text-[#FAF7F0]"
                  >
                    Archive
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <SaveButton
                    slug={active.slug}
                    title={active.title}
                    variant="text"
                    className="ml-1"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bold 01–04 table of contents switcher */}
        <div className="mt-12 grid auto-rows-fr grid-cols-2 border-t-2 border-[#121110] sm:auto-rows-auto sm:grid-cols-4">
          {items.map((item, idx) => {
            const isActive = idx === activeIndex;
            const meta = getCategoryPresentation(item.category);
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`group relative flex min-h-[44px] items-start gap-2 border-b border-[#121110]/15 py-3.5 pr-2.5 text-left transition sm:gap-3 sm:border-b-0 sm:border-r sm:border-[#121110]/20 sm:px-4 sm:py-4 sm:first:pl-0 sm:last:border-r-0 ${
                  isActive ? "text-[#121110]" : "text-[#6F6A60] hover:text-[#121110]"
                }`}
              >
                <span
                  className={`absolute inset-x-0 top-[-2px] h-[3px] transition-colors ${
                    isActive
                      ? "bg-[#153EE8]"
                      : "bg-transparent group-hover:bg-[#121110]/30"
                  }`}
                />
                <span
                  className={`font-avant text-2xl font-extrabold leading-none tabular-index ${
                    isActive ? "text-[#153EE8]" : "text-[#121110]/60 group-hover:text-[#BA2B13]"
                  }`}
                >
                  0{idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate font-mono text-[9px] uppercase tracking-[0.1em] sm:tracking-[0.18em] ${
                      isActive ? "text-[#BA2B13]" : meta.accentClass
                    }`}
                  >
                    <span className="xl:hidden">{meta.shortLabel}</span>
                    <span className="hidden xl:inline">{meta.label}</span> · {item.year}
                  </p>
                  <p className="mt-1 font-display text-lg leading-[1.12] sm:truncate sm:text-xl sm:leading-tight">
                    {item.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
