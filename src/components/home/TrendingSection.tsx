"use client";

import { useState } from "react";
import type { CategoryMeta, MediaCategory, MediaItem } from "@/types/media";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { MediaCard } from "@/components/media/MediaCard";

interface TrendingSectionProps {
  items: MediaItem[];
  categories: CategoryMeta[];
}

export function TrendingSection({ items, categories }: TrendingSectionProps) {
  const [selected, setSelected] = useState<MediaCategory | "all">("all");

  const visible =
    selected === "all"
      ? items.slice(0, 6)
      : items.filter((item) => item.category === selected);

  const lead = visible[0];
  const diptychLeft = visible[1];
  const diptychRight = visible[2];
  const triptych = visible.slice(3);

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
      <SectionHeader
        folio="02"
        eyebrow="Dispatches"
        title={
          <>
            Recent <em className="text-[#153EE8]">field notes</em>
          </>
        }
        description="Unconventional spreads mixing broadsheet leads, staggered diptychs, and native medium proportions."
        href={selected === "all" ? "/explore" : `/explore?category=${selected}`}
        linkLabel={selected === "all" ? "Open Archive" : "View Medium"}
      />

      {/* Slash-separated editorial filter strip */}
      <div className="no-scrollbar mb-10 flex items-center gap-1 overflow-x-auto border-b border-[#121110]/20 pb-3">
        <button
          type="button"
          onClick={() => setSelected("all")}
          className={`inline-flex min-h-[44px] shrink-0 items-center px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.16em] transition lg:min-h-0 ${
            selected === "all"
              ? "bg-[#BA2B13] font-semibold text-[#FAF7F0]"
              : "text-[#544F46] hover:text-[#121110]"
          }`}
        >
          All
        </button>

        {categories.map((category) => {
          const hasTrending = items.some((item) => item.category === category.id);
          if (!hasTrending) return null;
          const isActive = selected === category.id;
          return (
            <div key={category.id} className="flex shrink-0 items-center">
              <span
                aria-hidden="true"
                className="mx-1 font-mono text-[10px] text-[#121110]/25"
              >
                /
              </span>
              <button
                type="button"
                onClick={() => setSelected(category.id)}
                className={`inline-flex min-h-[44px] items-center px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.16em] transition lg:min-h-0 ${
                  isActive
                    ? "bg-[#BA2B13] font-semibold text-[#FAF7F0]"
                    : "text-[#544F46] hover:text-[#121110]"
                }`}
              >
                {category.pluralLabel}
              </button>
            </div>
          );
        })}
      </div>

      {/* Item 0: Broadsheet Lead Spread */}
      {lead ? (
        <div className="mb-14">
          <MediaCard item={lead} variant="feature" indexLabel="Lead Feature" />
        </div>
      ) : null}

      {/* Items 1–2: Asymmetric Staggered Diptych */}
      {diptychLeft || diptychRight ? (
        <div className="mb-16 grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {diptychLeft ? (
            <div className="lg:col-span-5 lg:mt-16">
              <MediaCard item={diptychLeft} />
            </div>
          ) : null}
          {diptychRight ? (
            <div className="lg:col-span-7">
              <MediaCard item={diptychRight} />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Items 3–5: Off-beat Triptych */}
      {triptych.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-10 border-t border-[#121110]/20 pt-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          {triptych.map((item, idx) => {
            const spanClass =
              idx % 3 === 0
                ? "lg:col-span-4"
                : idx % 3 === 1
                  ? "lg:col-span-3 lg:mt-8"
                  : "lg:col-span-5";
            return (
              <div key={item.slug} className={spanClass}>
                <MediaCard item={item} />
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
