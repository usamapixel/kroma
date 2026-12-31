"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { CategoryMeta, MediaCategory, MediaItem } from "@/types/media";
import { MediaArtwork } from "@/components/media/MediaArtwork";

const ROMAN = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
  "XIII",
  "XIV",
  "XV",
];

const NUMBER_WORDS: Record<number, string> = {
  1: "one",
  2: "two",
  3: "three",
  4: "four",
  5: "five",
  6: "six",
  7: "seven",
  8: "eight",
  9: "nine",
  10: "ten",
  11: "eleven",
  12: "twelve",
  13: "thirteen",
  14: "fourteen",
  15: "fifteen",
};

function formatMediumCount(count: number): string {
  const word = NUMBER_WORDS[count] ?? String(count);
  return `${word} ${count === 1 ? "medium" : "mediums"}`;
}

interface CategoryBentoProps {
  categories: CategoryMeta[];
  categoryCounts: Record<string, number>;
  categorySamples: Record<string, MediaItem>;
}

export function CategoryBento({
  categories,
  categoryCounts,
  categorySamples,
}: CategoryBentoProps) {
  const [activeId, setActiveId] = useState<MediaCategory>(
    categories[0]?.id ?? "anime"
  );

  const activeIdx = Math.max(
    0,
    categories.findIndex((cat) => cat.id === activeId)
  );
  const activeCategory = categories[activeIdx] ?? categories[0];
  const activeSample = activeCategory
    ? categorySamples[activeCategory.id]
    : undefined;

  if (!activeCategory) {
    return null;
  }

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 lg:px-10 lg:py-28">
      <h2 className="sr-only">Index by Medium</h2>
      {/* Spacious minimalist editorial manifesto */}
      <div className="mb-16 border-t-2 border-[#121110] pt-6 lg:mb-24">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-2">
            <span className="font-avant text-3xl font-extrabold text-[#BA2B13]">01</span>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.22em] text-[#6F6A60]">
              {"//"} Manifesto
            </p>
          </div>
          <div className="lg:col-span-10">
            <p className="max-w-4xl font-display text-[38px] leading-[1.06] tracking-[-0.02em] text-[#121110] sm:text-5xl lg:text-[62px]">
              Cinema speaks to{" "}
              <em className="text-[#153EE8]">novels</em>. Games echo{" "}
              <em className="text-[#BA2B13]">architecture</em>. Records remember
              films. KROMA maps {formatMediumCount(categories.length)} onto one living atlas.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Living Portfolio Index */}
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
        {/* Left sticky specimen plate (desktop) */}
        <div className="hidden lg:col-span-5 lg:block">
          <div className="sticky top-28 border-[1.5px] border-[#121110] bg-[#FAF7F0] p-5">
            <div className="mb-3 flex items-center justify-between border-b border-[#121110]/20 pb-2.5 font-mono text-[10px] uppercase tracking-[0.2em]">
              <span className="font-semibold text-[#153EE8]">
                Specimen {ROMAN[activeIdx] ?? activeIdx + 1} / {ROMAN[categories.length - 1] ?? categories.length}
              </span>
              <span className="tabular-index text-[#6F6A60]">
                {(categoryCounts[activeCategory.id] ?? 0).toLocaleString("en-US")} Works
              </span>
            </div>

            {activeSample ? (
              <Link
                href={`/explore?category=${activeCategory.id}`}
                className="group block"
              >
                <MediaArtwork
                  item={activeSample}
                  aspect="landscape"
                  sizes="(max-width: 1024px) 1px, 40vw"
                />
              </Link>
            ) : null}

            <div className="mt-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#BA2B13]">
                {activeCategory.shortLabel} {"//"} {activeCategory.pluralLabel}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#3D3A34]">
                {activeCategory.description}
              </p>
              <Link
                href={`/explore?category=${activeCategory.id}`}
                className="mt-5 inline-flex items-center gap-1.5 border-b border-[#121110] pb-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#121110] transition hover:border-[#153EE8] hover:text-[#153EE8]"
              >
                Enter {activeCategory.pluralLabel}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Right giant serif directory */}
        <div className="border-t border-[#121110] lg:col-span-7">
          {categories.map((category, idx) => {
            const isActive = category.id === activeId;
            return (
              <Link
                key={category.id}
                href={`/explore?category=${category.id}`}
                onMouseEnter={() => setActiveId(category.id)}
                onFocus={() => setActiveId(category.id)}
                className={`group flex items-baseline justify-between gap-4 border-b border-[#121110]/20 py-5 transition-colors sm:py-6 lg:px-4 ${
                  isActive ? "lg:bg-[#E7DFD0]/75" : "hover:bg-[#E7DFD0]/45"
                }`}
              >
                <div className="flex min-w-0 items-baseline gap-4 sm:gap-7">
                  <span
                    className={`w-7 shrink-0 font-mono text-[11px] font-semibold tracking-[0.18em] ${
                      isActive ? "text-[#153EE8]" : "text-[#6F6A60]"
                    }`}
                  >
                    {ROMAN[idx] ?? idx + 1}
                  </span>
                  <div className="min-w-0">
                    <h3
                      className={`font-display text-4xl leading-[0.95] tracking-[-0.02em] transition-transform duration-300 sm:text-5xl lg:text-[58px] ${
                        isActive
                          ? "text-[#153EE8] lg:translate-x-2"
                          : "text-[#121110] group-hover:text-[#153EE8]"
                      }`}
                    >
                      {category.pluralLabel}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#544F46] lg:hidden">
                      {category.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6F6A60] tabular-index">
                    {(categoryCounts[category.id] ?? 0).toLocaleString("en-US")}
                  </span>
                  <ArrowUpRight
                    className={`h-5 w-5 transition duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                      isActive ? "text-[#153EE8]" : "text-[#121110]/40"
                    }`}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
