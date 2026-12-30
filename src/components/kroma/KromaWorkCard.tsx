"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { KROMA_CATEGORIES, type KromaWorkSummary } from "@/lib/kroma-categories";
import { AudioPreviewPlayer } from "./AudioPreviewPlayer";

interface KromaWorkCardProps {
  work: KromaWorkSummary;
}

export function KromaWorkCard({ work }: KromaWorkCardProps) {
  const meta = KROMA_CATEGORIES[work.category] ?? KROMA_CATEGORIES.movies;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 transition hover:border-white/25">
      <Link href={`/media/${work.slug}`} className="block">
        <div className={`relative w-full overflow-hidden bg-zinc-900 ${meta.aspectClass}`}>
          {work.cover_url ? (
            <Image
              src={work.cover_url}
              alt={work.title}
              fill
              sizes="(max-width: 640px) 50vw, 25vw"
              className="object-cover transition duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500">
              {work.edition_code}
            </div>
          )}
          <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
            <span className="rounded-md bg-black/75 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-200 backdrop-blur">
              {work.edition_code}
            </span>
          </div>
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between gap-2 p-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}>
              {meta.label}
            </span>
            {work.release_year && <span className="text-xs tabular-nums text-zinc-500">{work.release_year}</span>}
          </div>
          <Link href={`/media/${work.slug}`} className="mt-1.5 block font-semibold leading-snug text-zinc-100 group-hover:text-white line-clamp-2">
            {work.title}
          </Link>
          {work.creator_name && <p className="mt-0.5 truncate text-xs text-zinc-400">{work.creator_name}</p>}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          {work.audio_preview_url ? (
            <AudioPreviewPlayer src={work.audio_preview_url} title={work.title} compact variant="dark" />
          ) : (
            <span />
          )}
          {typeof work.connection_count === "number" && work.connection_count > 0 && (
            <span className="text-[11px] text-zinc-400">{work.connection_count} links</span>
          )}
        </div>
      </div>
    </article>
  );
}
