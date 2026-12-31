"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  Layers,
  LayoutPanelTop,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { getCategoryPresentation } from "@/lib/category-registry";
import { useSavedMedia } from "@/hooks/useSavedMedia";
import { filterWorksList } from "@/lib/media-utils";
import type { CategoryMeta, MediaCategory, MediaItem, SortOption } from "@/types/media";
import { MediaArtwork } from "@/components/media/MediaArtwork";
import { MediaCard } from "@/components/media/MediaCard";
import { SaveButton } from "@/components/media/SaveButton";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "rating", label: "Highest Rated" },
  { value: "newest", label: "Newest First" },
  { value: "title", label: "Title A–Z" },
];

const SEARCH_DEBOUNCE_MS = 300;
const SAVED_FETCH_CHUNK = 200;

type ActiveCategory = MediaCategory | "all" | "saved";
type ViewMode = "editorial" | "contact" | "index";

interface ExploreClientProps {
  works: MediaItem[];
  totalMatched: number;
  totalIndexed: number;
  page: number;
  pageSize: number;
  availableGenres: string[];
  categories: CategoryMeta[];
  categoryCounts: Record<string, number>;
  initialCategory: ActiveCategory;
  initialGenre: string;
  initialQuery: string;
  initialSort: SortOption;
}

function buildPageWindow(current: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

export function ExploreClient({
  works,
  totalMatched,
  totalIndexed,
  page,
  pageSize,
  availableGenres,
  categories,
  categoryCounts,
  initialCategory,
  initialGenre,
  initialQuery,
  initialSort,
}: ExploreClientProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { savedSlugs } = useSavedMedia();
  const [viewMode, setViewMode] = useState<ViewMode>("editorial");

  const activeCategory = initialCategory;
  const effectiveGenre = initialGenre;
  const sort = initialSort;

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isSavedView = activeCategory === "saved";

  // Saved dossier items fetched lazily only when viewing the Saved tab
  const [savedFetchState, setSavedFetchState] = useState<{
    key: string;
    items: MediaItem[];
  }>({ key: "", items: [] });
  const savedKey = isSavedView ? savedSlugs.join(",") : "";
  const isLoadingSaved =
    isSavedView && savedSlugs.length > 0 && savedFetchState.key !== savedKey;
  const savedItems = useMemo(
    () => (isSavedView && savedSlugs.length > 0 ? savedFetchState.items : []),
    [isSavedView, savedSlugs.length, savedFetchState.items]
  );

  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery);
    setSearchInput(initialQuery);
  }

  const clearDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearDebounce();
    };
  }, [clearDebounce]);

  useEffect(() => {
    if (!isSavedView || savedSlugs.length === 0) return;

    const requestKey = savedSlugs.join(",");
    let cancelled = false;

    const loadSaved = async () => {
      try {
        const fetched: MediaItem[] = [];
        for (let i = 0; i < savedSlugs.length; i += SAVED_FETCH_CHUNK) {
          const chunk = savedSlugs.slice(i, i + SAVED_FETCH_CHUNK);
          const res = await fetch(
            `/api/works?slugs=${encodeURIComponent(chunk.join(","))}`,
            { cache: "no-store" }
          );
          if (!res.ok) continue;
          const payload = (await res.json()) as { items?: MediaItem[] };
          if (Array.isArray(payload.items)) {
            fetched.push(...payload.items);
          }
        }
        if (!cancelled) {
          setSavedFetchState({ key: requestKey, items: fetched });
        }
      } catch {
        if (!cancelled) {
          setSavedFetchState({ key: requestKey, items: [] });
        }
      }
    };

    void loadSaved();
    return () => {
      cancelled = true;
    };
  }, [isSavedView, savedSlugs]);

  const navigate = useCallback(
    (
      updates: {
        category?: string | null;
        genre?: string | null;
        q?: string | null;
        sort?: string | null;
        page?: number | null;
      },
      mode: "push" | "replace"
    ) => {
      const next = new URLSearchParams();
      const nextCategory =
        updates.category !== undefined ? updates.category : activeCategory;
      const nextGenre =
        updates.genre !== undefined ? updates.genre : effectiveGenre;
      const nextQuery =
        updates.q !== undefined ? updates.q : initialQuery;
      const nextSort =
        updates.sort !== undefined ? updates.sort : sort;
      const nextPage =
        updates.page !== undefined ? updates.page : 1;

      if (nextCategory && nextCategory !== "all") {
        next.set("category", nextCategory);
      }
      if (nextGenre && nextGenre !== "all") {
        next.set("genre", nextGenre);
      }
      if (nextQuery && nextQuery.trim()) {
        next.set("q", nextQuery.trim());
      }
      if (nextSort && nextSort !== "featured") {
        next.set("sort", nextSort);
      }
      if (nextPage && nextPage > 1) {
        next.set("page", String(nextPage));
      }

      const qs = next.toString();
      const nextUrl = qs ? `${pathname}?${qs}` : pathname;
      startTransition(() => {
        if (mode === "push") {
          router.push(nextUrl, { scroll: true });
        } else {
          router.replace(nextUrl, { scroll: false });
        }
      });
    },
    [activeCategory, effectiveGenre, initialQuery, pathname, router, sort]
  );

  const handleSearchChange = (nextValue: string) => {
    setSearchInput(nextValue);
    clearDebounce();
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      if (isSavedView) return;
      navigate({ q: nextValue.trim() || null, page: 1 }, "replace");
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleClearSearch = () => {
    clearDebounce();
    setSearchInput("");
    if (!isSavedView) {
      navigate({ q: null, page: 1 }, "replace");
    }
  };

  const updateParams = (updates: {
    category?: string | null;
    genre?: string | null;
    sort?: string | null;
    page?: number | null;
  }) => {
    clearDebounce();
    navigate(
      {
        q: searchInput.trim() || null,
        page: updates.page ?? 1,
        ...updates,
      },
      "push"
    );
  };

  const resetAll = () => {
    clearDebounce();
    setSearchInput("");
    startTransition(() => {
      router.push(pathname, { scroll: true });
    });
  };

  const savedResults = useMemo(() => {
    if (!isSavedView) return [];
    return filterWorksList(savedItems, {
      category: "all",
      query: searchInput,
      genre: effectiveGenre,
      sort,
    });
  }, [isSavedView, savedItems, searchInput, effectiveGenre, sort]);

  const results = isSavedView ? savedResults : works;
  const shownCount = isSavedView ? savedResults.length : totalMatched;
  const totalPages = isSavedView
    ? 1
    : Math.max(1, Math.ceil(totalMatched / pageSize));
  const clampedPage = Math.min(page, totalPages);
  const rangeStart = shownCount === 0 ? 0 : (clampedPage - 1) * pageSize + 1;
  const rangeEnd = isSavedView
    ? shownCount
    : Math.min(clampedPage * pageSize, shownCount);

  const hasActiveFilters =
    activeCategory !== "all" ||
    searchInput.trim().length > 0 ||
    effectiveGenre !== "all" ||
    sort !== "featured";

  const hasUnmatchedSaved =
    isSavedView && !isLoadingSaved && savedSlugs.length > 0 && savedItems.length === 0;
  const isArchiveEmpty = !isSavedView && totalIndexed === 0;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 sm:py-14 lg:px-10">
      {/* Experimental Archive Masthead */}
      <div className="mb-10 grid gap-6 border-b-2 border-[#121110] pb-8 lg:grid-cols-12 lg:items-end">
        <div className="min-w-0 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.22em]">
            <span className="bg-[#D6E23B] px-2 py-0.5 font-bold text-[#121110]">
              Digital Archive
            </span>
            <span className="text-[#6F6A60]">{"//"} Complete Holdings</span>
            {hasActiveFilters ? (
              <span className="bg-[#BA2B13] px-2 py-0.5 font-semibold text-[#FAF7F0]">
                Filtered
              </span>
            ) : null}
            {isPending ? (
              <span className="bg-[#153EE8] px-2 py-0.5 font-semibold text-[#FAF7F0]">
                Loading…
              </span>
            ) : null}
          </div>
          <h1 className="font-avant text-[clamp(36px,10.5vw,48px)] font-extrabold leading-[0.88] tracking-[-0.05em] text-[#121110] sm:text-7xl lg:text-[88px]">
            ARCHIVE<span className="text-[#153EE8]">.</span>
          </h1>
        </div>

        {/* Stark holdings counter box */}
        <div className="min-w-0 grid grid-cols-3 border-[1.5px] border-[#121110] bg-[#FAF7F0] lg:col-span-5">
          <div className="min-w-0 border-r border-[#121110]/20 p-3 sm:p-3.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6F6A60]">
              Indexed
            </p>
            <p className="mt-1 font-avant text-lg font-extrabold tabular-index text-[#121110] sm:text-xl xl:text-2xl">
              {totalIndexed.toLocaleString("en-US")}
            </p>
          </div>
          <div className="min-w-0 border-r border-[#121110]/20 p-3 sm:p-3.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6F6A60]">
              Matched
            </p>
            <p className="mt-1 font-avant text-lg font-extrabold tabular-index text-[#153EE8] sm:text-xl xl:text-2xl">
              {shownCount.toLocaleString("en-US")}
            </p>
          </div>
          <div className="min-w-0 p-3 sm:p-3.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6F6A60]">
              Saved
            </p>
            <p className="mt-1 font-avant text-lg font-extrabold tabular-index text-[#BA2B13] sm:text-xl xl:text-2xl">
              {savedSlugs.length.toLocaleString("en-US")}
            </p>
          </div>
        </div>
      </div>

      {/* Tier 1: Catalog Code Medium Tabs */}
      <div className="no-scrollbar mb-5 flex items-stretch gap-0 overflow-x-auto border border-[#121110]">
        <button
          type="button"
          onClick={() => updateParams({ category: null, genre: null, page: 1 })}
          className={`flex shrink-0 flex-col items-start whitespace-nowrap border-r border-[#121110]/20 px-2.5 py-2.5 text-left transition xl:px-3 ${
            activeCategory === "all"
              ? "bg-[#153EE8] text-[#FAF7F0]"
              : "bg-[#FAF7F0] text-[#121110] hover:bg-[#E7DFD0]"
          }`}
        >
          <span
            className={`font-mono text-[9px] uppercase tracking-[0.14em] ${
              activeCategory === "all" ? "text-[#E1E7FF]" : "text-[#544F46]"
            }`}
          >
            ALL · {totalIndexed.toLocaleString("en-US")}
          </span>
          <span className="mt-0.5 font-display text-base leading-none xl:text-[17px]">
            All Media
          </span>
        </button>

        {categories.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParams({ category: cat.id, genre: null, page: 1 })}
              className={`flex shrink-0 flex-col items-start whitespace-nowrap border-r border-[#121110]/20 px-2.5 py-2.5 text-left transition xl:px-3 ${
                isActive
                  ? "bg-[#153EE8] text-[#FAF7F0]"
                  : "bg-[#FAF7F0] text-[#121110] hover:bg-[#E7DFD0]"
              }`}
            >
              <span
                className={`font-mono text-[9px] uppercase tracking-[0.14em] ${
                  isActive ? "text-[#E1E7FF]" : "text-[#544F46]"
                }`}
              >
                {cat.shortLabel} · {(categoryCounts[cat.id] ?? 0).toLocaleString("en-US")}
              </span>
              <span className="mt-0.5 font-display text-base leading-none xl:text-[17px]">
                {cat.pluralLabel}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => updateParams({ category: "saved", genre: null, page: 1 })}
          className={`flex shrink-0 flex-col items-start whitespace-nowrap px-2.5 py-2.5 text-left transition xl:px-3 ${
            activeCategory === "saved"
              ? "bg-[#BA2B13] text-[#FAF7F0]"
              : "bg-[#FAF7F0] text-[#BA2B13] hover:bg-[#E7DFD0]"
          }`}
        >
          <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.14em]">
            <Bookmark
              className={`h-2.5 w-2.5 ${
                activeCategory === "saved" ? "fill-[#FAF7F0]" : ""
              }`}
            />
            SAV · {savedSlugs.length.toLocaleString("en-US")}
          </span>
          <span className="mt-0.5 font-display text-base leading-none xl:text-[17px]">Saved</span>
        </button>
      </div>

      {/* Tier 2: Search, Refine & 3-Mode View Switcher */}
      <div className="mb-10 flex flex-col gap-4 border-b border-[#121110]/25 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-0 h-4 w-4 -translate-y-1/2 text-[#6F6A60]" />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => handleSearchChange(event.target.value)}
            placeholder="Search titles, creators, moods..."
            aria-label="Filter media archive"
            className="h-9 w-full border-b-[1.5px] border-[#121110] bg-transparent pr-7 pl-6 text-sm text-[#121110] placeholder-[#6F6A60] transition focus:border-[#153EE8] focus:outline-none"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="absolute top-1/2 right-0 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center p-1 text-[#6F6A60] hover:text-[#121110] lg:min-h-0 lg:min-w-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-h-[44px] items-center gap-2 border border-[#121110]/30 bg-[#FAF7F0] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#544F46] lg:min-h-0">
            <SlidersHorizontal className="h-3 w-3 text-[#153EE8]" />
            <span className="sr-only">Genre</span>
            <select
              value={effectiveGenre}
              onChange={(event) => updateParams({ genre: event.target.value, page: 1 })}
              className="h-full bg-transparent py-2 pr-1 font-mono text-[10px] font-semibold uppercase text-[#121110] focus:outline-none lg:py-0"
            >
              <option value="all" className="bg-[#FAF7F0]">
                All Genres
              </option>
              {availableGenres.map((g) => (
                <option key={g} value={g} className="bg-[#FAF7F0]">
                  {g}
                </option>
              ))}
            </select>
          </label>

          <label className="flex min-h-[44px] items-center gap-2 border border-[#121110]/30 bg-[#FAF7F0] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#544F46] lg:min-h-0">
            <span className="sr-only">Sort order</span>
            <select
              value={sort}
              onChange={(event) => updateParams({ sort: event.target.value, page: 1 })}
              className="h-full bg-transparent py-2 pr-1 font-mono text-[10px] font-semibold uppercase text-[#121110] focus:outline-none lg:py-0"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#FAF7F0]">
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {/* 3-Mode View Switcher */}
          <div
            className="flex items-center border border-[#121110] bg-[#FAF7F0]"
            role="group"
            aria-label="Archive view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode("editorial")}
              aria-pressed={viewMode === "editorial"}
              className={`inline-flex min-h-[44px] items-center gap-1.5 border-r border-[#121110]/20 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition lg:min-h-0 ${
                viewMode === "editorial"
                  ? "bg-[#121110] text-[#D6E23B]"
                  : "text-[#544F46] hover:text-[#121110]"
              }`}
            >
              <LayoutPanelTop className="h-3 w-3" />
              Editorial
            </button>
            <button
              type="button"
              onClick={() => setViewMode("contact")}
              aria-pressed={viewMode === "contact"}
              className={`inline-flex min-h-[44px] items-center gap-1.5 border-r border-[#121110]/20 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition lg:min-h-0 ${
                viewMode === "contact"
                  ? "bg-[#121110] text-[#D6E23B]"
                  : "text-[#544F46] hover:text-[#121110]"
              }`}
            >
              <Grid2x2 className="h-3 w-3" />
              Contact
            </button>
            <button
              type="button"
              onClick={() => setViewMode("index")}
              aria-pressed={viewMode === "index"}
              className={`inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition lg:min-h-0 ${
                viewMode === "index"
                  ? "bg-[#121110] text-[#D6E23B]"
                  : "text-[#544F46] hover:text-[#121110]"
              }`}
            >
              <List className="h-3 w-3" />
              Index
            </button>
          </div>

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex min-h-[44px] items-center gap-1.5 border-b border-[#BA2B13] pb-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#BA2B13] transition hover:border-[#121110] hover:text-[#121110] lg:min-h-0"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          ) : null}
        </div>
      </div>

      {/* Results View Modes */}
      {isSavedView && isLoadingSaved ? (
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-3">
              <div className="aspect-[2/3] animate-pulse border border-[#161513]/15 bg-[#EAE3D5]" />
              <div className="h-4 w-2/3 animate-pulse bg-[#EAE3D5]" />
            </div>
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className={isPending ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <h2 className="sr-only">Archive Holdings</h2>
          {viewMode === "editorial" ? (
            <div className="grid grid-cols-1 items-start gap-x-7 gap-y-12 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-12">
              {results.map((item, idx) => {
                const slot = idx % 7;
                const spanClass =
                  slot === 1
                    ? "lg:col-span-4 lg:mt-8"
                    : slot < 3
                      ? "lg:col-span-4"
                      : slot === 4 || slot === 6
                        ? "lg:col-span-3 lg:mt-6"
                        : "lg:col-span-3";
                const cardSizes =
                  slot < 3
                    ? "(max-width: 640px) 100vw, (max-width: 1024px) 33vw, 33vw"
                    : "(max-width: 640px) 100vw, (max-width: 1024px) 33vw, 25vw";
                return (
                  <div key={item.slug} className={spanClass}>
                    <MediaCard
                      item={item}
                      preload={idx === 0}
                      eager={idx === 1}
                      sizes={cardSizes}
                    />
                  </div>
                );
              })}
            </div>
          ) : viewMode === "contact" ? (
            <div className="grid grid-cols-2 items-start gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
              {results.map((item, idx) => (
                <MediaCard
                  key={item.slug}
                  item={item}
                  variant="plate"
                  preload={idx === 0}
                  eager={idx === 1}
                />
              ))}
            </div>
          ) : (
            <div className="relative w-full max-w-full overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[740px] border-collapse text-left">
                <thead>
                  <tr className="border-b-2 border-[#121110] font-mono text-[10px] uppercase tracking-[0.18em] text-[#6F6A60]">
                    <th className="py-3 pr-3 font-medium">Code</th>
                    <th className="py-3 pr-4 font-medium">Plate</th>
                    <th className="py-3 pr-4 font-medium">Work & Creator</th>
                    <th className="py-3 pr-4 font-medium">Medium</th>
                    <th className="py-3 pr-4 font-medium">Genres</th>
                    <th className="py-3 pr-4 text-right font-medium">Year</th>
                    <th className="py-3 pr-4 text-right font-medium">Score</th>
                    <th className="py-3 text-right font-medium">Dossier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#121110]/18">
                  {results.map((item, idx) => {
                    const category = getCategoryPresentation(item.category, categories);
                    return (
                      <tr
                        key={item.slug}
                        className="group transition hover:bg-[#E7DFD0]/70"
                      >
                        <td className="py-3.5 pr-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6F6A60] tabular-index">
                          {item.artwork.editionCode}
                        </td>
                        <td className="py-3.5 pr-4">
                          <Link href={`/media/${item.slug}`} className="block w-12">
                            <MediaArtwork
                              item={item}
                              aspect="auto"
                              sizes="48px"
                              eager={idx < 2}
                            />
                          </Link>
                        </td>
                        <td className="py-3.5 pr-4">
                          <Link
                            href={`/media/${item.slug}`}
                            className="font-display text-2xl leading-none text-[#121110] transition group-hover:text-[#153EE8]"
                          >
                            {item.title}
                          </Link>
                          <p className="mt-1 text-xs text-[#544F46]">
                            {item.durationOrLength
                              ? `${item.creator} · ${item.durationOrLength}`
                              : item.creator}
                          </p>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`font-mono text-[10px] font-semibold uppercase tracking-[0.14em] ${category.accentClass}`}
                          >
                            {category.label}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-[#544F46]">
                          {item.genres.slice(0, 2).join(", ")}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono text-xs tabular-index text-[#3D3A34]">
                          {item.year > 0 ? item.year : "—"}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono text-xs font-semibold tabular-index text-[#121110]">
                          {item.rating > 0 ? item.rating.toFixed(1) : "—"}
                        </td>
                        <td className="py-3.5 text-right">
                          <SaveButton
                            slug={item.slug}
                            title={item.title}
                            variant="text"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Server-Side Archive Pagination Bar */}
          {!isSavedView && totalPages > 1 ? (
            <nav
              aria-label="Archive pagination"
              className="mt-14 flex flex-col items-center justify-between gap-4 border-t-2 border-[#121110] pt-6 sm:flex-row"
            >
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#544F46]">
                Showing{" "}
                <span className="font-semibold text-[#121110] tabular-index">
                  {rangeStart.toLocaleString("en-US")}–{rangeEnd.toLocaleString("en-US")}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-[#121110] tabular-index">
                  {shownCount.toLocaleString("en-US")}
                </span>
              </p>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  disabled={clampedPage <= 1 || isPending}
                  onClick={() => updateParams({ page: Math.max(1, clampedPage - 1) })}
                  className="inline-flex min-h-[40px] items-center gap-1 border border-[#121110] bg-[#FAF7F0] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#121110] transition hover:bg-[#E7DFD0] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>

                {buildPageWindow(clampedPage, totalPages).map((token, idx) =>
                  token === "ellipsis" ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-2 font-mono text-xs text-[#6F6A60]"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={token}
                      type="button"
                      aria-current={token === clampedPage ? "page" : undefined}
                      disabled={isPending}
                      onClick={() => updateParams({ page: token })}
                      className={`min-h-[40px] min-w-[40px] border px-2.5 py-1.5 font-mono text-[10px] font-semibold tabular-index transition ${
                        token === clampedPage
                          ? "border-[#153EE8] bg-[#153EE8] text-[#FAF7F0]"
                          : "border-[#121110]/30 bg-[#FAF7F0] text-[#121110] hover:border-[#121110] hover:bg-[#E7DFD0]"
                      }`}
                    >
                      {token}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={clampedPage >= totalPages || isPending}
                  onClick={() =>
                    updateParams({ page: Math.min(totalPages, clampedPage + 1) })
                  }
                  className="inline-flex min-h-[40px] items-center gap-1 border border-[#121110] bg-[#FAF7F0] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#121110] transition hover:bg-[#E7DFD0] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </nav>
          ) : null}
        </div>
      ) : (
        <div className="border-[1.5px] border-dashed border-[#121110]/40 bg-[#FAF7F0] px-6 py-24 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border border-[#121110] bg-[#D6E23B]">
            {isSavedView ? (
              <Bookmark className="h-5 w-5 text-[#121110]" />
            ) : isArchiveEmpty ? (
              <Layers className="h-5 w-5 text-[#121110]" />
            ) : (
              <Search className="h-5 w-5 text-[#121110]" />
            )}
          </div>
          <h2 className="font-display text-4xl text-[#121110]">
            {hasUnmatchedSaved
              ? "No saved works in this archive yet"
              : isSavedView
                ? "Your saved dossier is empty"
                : isArchiveEmpty
                  ? "Archive initializing"
                  : "No matching works in this ledger"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#544F46]">
            {hasUnmatchedSaved
              ? `You have ${savedSlugs.length} bookmarked ${
                  savedSlugs.length === 1 ? "entry" : "entries"
                } stored locally, but none are published in the currently connected catalog yet.`
              : isSavedView
                ? "Bookmark any work across the archive to assemble a personal reading and viewing dossier locally."
                : isArchiveEmpty
                  ? "The connected database contains no published works yet. Once the initial catalog is seeded, every medium, filter, and archival lens will populate here automatically."
                  : "Try clearing your search query or switching to another medium or genre."}
          </p>
          {isArchiveEmpty && !hasActiveFilters ? (
            <Link
              href="/"
              className="mt-6 inline-flex items-center border border-[#153EE8] bg-[#153EE8] px-6 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-[#FAF7F0] transition hover:bg-[#0F2EB3]"
            >
              Return to Cover
            </Link>
          ) : (
            <button
              type="button"
              onClick={resetAll}
              className="mt-6 border border-[#153EE8] bg-[#153EE8] px-6 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.15em] text-[#FAF7F0] transition hover:bg-[#0F2EB3]"
            >
              Reset Archive View
            </button>
          )}
        </div>
      )}
    </div>
  );
}
