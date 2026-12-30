"use client";

import React from "react";
import { KROMA_CATEGORY_LIST, type KromaCategory } from "@/lib/kroma-categories";

interface CategoryDiscoveryBarProps {
  activeCategory: KromaCategory | "all";
  onSelectCategory: (cat: KromaCategory | "all") => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  counts?: Partial<Record<KromaCategory, number>>;
}

export function CategoryDiscoveryBar({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  counts,
}: CategoryDiscoveryBarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-zinc-950/80 p-3.5 backdrop-blur">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectCategory("all")}
          className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
            activeCategory === "all"
              ? "bg-white text-zinc-950"
              : "border border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25"
          }`}
        >
          All Media
        </button>
        {KROMA_CATEGORY_LIST.map((cat) => {
          const active = activeCategory === cat.id;
          const count = counts?.[cat.id];
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-white text-zinc-950"
                  : "border border-white/10 bg-zinc-900 text-zinc-300 hover:border-white/25"
              }`}
            >
              <span>{cat.label}</span>
              {typeof count === "number" && (
                <span className={`text-[10px] tabular-nums ${active ? "text-zinc-600" : "text-zinc-500"}`}>
                  {count.toLocaleString()}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <input
        type="search"
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search titles, creators, or edition codes (e.g. FLM · 001, ANM · 050, AUD · 001, POD · 001)..."
        className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-white/30 focus:outline-none"
      />
    </div>
  );
}
