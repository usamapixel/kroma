"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { KROMA_CATEGORIES, type KromaCategory } from "@/lib/kroma-categories";

export interface VerifiedConnectionEdge {
  target_slug: string;
  target_title: string;
  target_category: KromaCategory;
  relation_type: "adaptation_of" | "soundtrack_for" | "sequel_to" | "companion_work";
  evidence_summary?: string;
}

interface CrossMediaGraphProps {
  centerTitle: string;
  centerCategory: KromaCategory;
  connections: VerifiedConnectionEdge[];
}

const RELATION_LABELS: Record<VerifiedConnectionEdge["relation_type"], string> = {
  adaptation_of: "Adaptation",
  soundtrack_for: "Soundtrack",
  sequel_to: "Sequel",
  companion_work: "Companion",
};

export function CrossMediaGraph({ centerTitle, centerCategory, connections }: CrossMediaGraphProps) {
  const [filterRel, setFilterRel] = useState<string>("all");

  const filtered = useMemo(
    () => (filterRel === "all" ? connections : connections.filter((c) => c.relation_type === filterRel)),
    [connections, filterRel]
  );

  if (connections.length === 0) return null;

  const centerMeta = KROMA_CATEGORIES[centerCategory] ?? KROMA_CATEGORIES.movies;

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
          {["all", "adaptation_of", "soundtrack_for", "sequel_to", "companion_work"].map((rel) => (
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
              {rel === "all" ? "All" : RELATION_LABELS[rel as VerifiedConnectionEdge["relation_type"]]}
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
                href={`/works/${edge.target_slug}`}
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
