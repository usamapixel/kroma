"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { KROMA_CATEGORIES, type KromaCategory } from "@/lib/kroma-categories";

export type VerifiedRelationType =
  | "adaptation_of"
  | "sequel_to"
  | "prequel_to"
  | "spinoff_of"
  | "same_universe"
  | "shared_character"
  | "documented_influence"
  | "soundtrack_for"
  | "remake_of"
  | "companion_work";

export interface VerifiedConnectionEdge {
  target_slug: string;
  target_title: string;
  target_category: KromaCategory;
  relation_type: VerifiedRelationType;
  evidence_summary?: string;
}

interface CrossMediaGraphProps {
  centerTitle: string;
  centerCategory: KromaCategory;
  connections: VerifiedConnectionEdge[];
  variant?: "editorial" | "dark";
}

const RELATION_LABELS: Record<VerifiedRelationType, string> = {
  adaptation_of: "Adaptation",
  sequel_to: "Sequel",
  prequel_to: "Prequel",
  spinoff_of: "Spin-off",
  same_universe: "Same Universe",
  shared_character: "Shared Character",
  documented_influence: "Influence",
  soundtrack_for: "Soundtrack",
  remake_of: "Remake",
  companion_work: "Companion",
};

export function CrossMediaGraph({
  centerTitle,
  centerCategory,
  connections,
  variant = "editorial",
}: CrossMediaGraphProps) {
  const [filterRel, setFilterRel] = useState<string>("all");

  const filterOptions = useMemo(() => {
    const unique = Array.from(new Set(connections.map((c) => c.relation_type)));
    return ["all", ...unique];
  }, [connections]);

  const filtered = useMemo(
    () =>
      filterRel === "all"
        ? connections
        : connections.filter((c) => c.relation_type === filterRel),
    [connections, filterRel]
  );

  if (connections.length === 0) return null;

  const centerMeta = KROMA_CATEGORIES[centerCategory] ?? KROMA_CATEGORIES.movies;
  const isEditorial = variant === "editorial";

  if (isEditorial) {
    return (
      <div className="mb-10 border-[1.5px] border-[#121110] bg-[#FAF7F0] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#121110]/20 pb-4">
          <div>
            <div className="mb-1.5 flex items-center gap-2">
              <span className="border border-[#121110] bg-[#D6E23B] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#121110]">
                Interactive Map
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#544F46] tabular-index">
                {filtered.length} / {connections.length} Linked
              </span>
            </div>
            <h3 className="font-display text-2xl leading-tight text-[#121110] sm:text-3xl">
              Cross-Media Lineage Web
            </h3>
          </div>

          <div
            role="group"
            aria-label="Filter verified connections by relation type"
            className="flex flex-wrap gap-1.5"
          >
            {filterOptions.map((rel) => {
              const active = filterRel === rel;
              return (
                <button
                  key={rel}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterRel(rel)}
                  className={`border px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.14em] transition ${
                    active
                      ? "border-[#121110] bg-[#153EE8] text-[#FAF7F0]"
                      : "border-[#121110]/30 bg-[#F3EDE2] text-[#121110] hover:border-[#121110] hover:bg-[#121110] hover:text-[#FAF7F0]"
                  }`}
                >
                  {rel === "all"
                    ? "All"
                    : RELATION_LABELS[rel as VerifiedRelationType] ?? rel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5 border-[1.5px] border-[#121110] bg-[#121110] px-4 py-2.5 text-[#FAF7F0]">
            <span className="bg-[#D6E23B] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#121110]">
              {centerMeta.label}
            </span>
            <span className="font-display text-xl leading-none tracking-[-0.01em]">
              {centerTitle}
            </span>
            <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.2em] text-[#FAF7F0]/70">
              Anchor Dossier
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((edge) => {
              const meta =
                KROMA_CATEGORIES[edge.target_category] ?? KROMA_CATEGORIES.movies;
              return (
                <Link
                  key={`${edge.target_slug}-${edge.relation_type}`}
                  href={`/media/${edge.target_slug}`}
                  className="group flex flex-col justify-between border-[1.5px] border-[#121110]/30 bg-[#F3EDE2] p-3.5 transition hover:border-[#153EE8] hover:bg-[#FAF7F0]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="border border-[#121110]/25 bg-[#FAF7F0] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#121110]">
                      {meta.label}
                    </span>
                    <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#153EE8]">
                      {RELATION_LABELS[edge.relation_type] ?? edge.relation_type}
                    </span>
                  </div>
                  <div className="mt-2 font-display text-lg leading-snug text-[#121110] transition-colors group-hover:text-[#153EE8]">
                    {edge.target_title}
                  </div>
                  {edge.evidence_summary ? (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#544F46]">
                      {edge.evidence_summary}
                    </p>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-zinc-950/90 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">Verified Cross-Media Web</h2>
          <p className="text-xs text-zinc-400">
            {connections.length} source-backed connection{connections.length === 1 ? "" : "s"} linked to {centerTitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {filterOptions.map((rel) => (
            <button
              key={rel}
              type="button"
              onClick={() => setFilterRel(rel)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                filterRel === rel
                  ? "bg-zinc-100 text-zinc-950"
                  : "border border-white/10 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {rel === "all" ? "All" : RELATION_LABELS[rel as VerifiedRelationType]}
            </button>
          ))}
        </div>
      </div>

      {/* Radial Node Strip */}
      <div className="mt-5 flex flex-col gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5">
          <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${centerMeta.badgeClass}`}>
            {centerMeta.label}
          </span>
          <span className="font-semibold text-zinc-100">{centerTitle}</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((edge) => {
            const meta = KROMA_CATEGORIES[edge.target_category] ?? KROMA_CATEGORIES.movies;
            return (
              <Link
                key={`${edge.target_slug}-${edge.relation_type}`}
                href={`/media/${edge.target_slug}`}
                className="group flex flex-col justify-between rounded-xl border border-white/10 bg-zinc-900/60 p-3.5 hover:border-white/25 hover:bg-zinc-900 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                  <span className="text-[11px] uppercase tracking-wider text-zinc-400">
                    {RELATION_LABELS[edge.relation_type]}
                  </span>
                </div>
                <div className="mt-2 font-medium text-zinc-100 group-hover:text-white">
                  {edge.target_title}
                </div>
                {edge.evidence_summary && (
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{edge.evidence_summary}</p>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
