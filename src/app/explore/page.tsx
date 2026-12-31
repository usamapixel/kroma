import { Suspense } from "react";
import type { Metadata } from "next";
import { ExploreClient } from "@/components/explore/ExploreClient";
import { isKnownCategory } from "@/lib/category-registry";
import {
  getCachedCategories,
  getCachedCategoryCounts,
  getCachedExploreWorks,
  getCachedGenres,
  getMediaRepository,
} from "@/lib/repositories";
import type { MediaCategory, MediaItem, SortOption } from "@/types/media";

const PAGE_SIZE = 36;
const VALID_SORTS = new Set<SortOption>(["featured", "rating", "newest", "title"]);

export const metadata: Metadata = {
  title: "Archive — KROMA Cultural Atlas",
  description:
    "Browse and filter anime, manga, movies, TV series, video games, books, and music in the KROMA editorial archive.",
};

interface ExploreSearchParams {
  category?: string | string[];
  genre?: string | string[];
  q?: string | string[];
  sort?: string | string[];
  page?: string | string[];
}

interface ExplorePageProps {
  searchParams: Promise<ExploreSearchParams>;
}

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function compactExploreItem(item: MediaItem): MediaItem {
  const trimmedSynopsis = item.synopsis.trim();
  const compactSynopsis =
    trimmedSynopsis.length > 220
      ? `${trimmedSynopsis.slice(0, 217).replace(/\s+\S*$/, "")}…`
      : trimmedSynopsis;
  return {
    ...item,
    synopsis: compactSynopsis,
    editorialNote: "",
    tags: [],
    additionalCredits: undefined,
    audioPreviewUrl: undefined,
    rssFeedUrl: undefined,
  };
}

function parsePositivePage(raw: string): number {
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function ExploreFallback() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10">
      <div className="h-3 w-40 animate-pulse bg-[#EAE3D5]" />
      <div className="mt-4 h-14 w-1/2 animate-pulse bg-[#EAE3D5]" />
      <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="space-y-3">
            <div className="aspect-[2/3] animate-pulse border border-[#161513]/15 bg-[#EAE3D5]" />
            <div className="h-4 w-2/3 animate-pulse bg-[#EAE3D5]" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function ExploreContent({ searchParams }: ExplorePageProps) {
  const resolved = await searchParams;
  const repo = getMediaRepository();
  const categories = await getCachedCategories();

  const rawCategory = firstParam(resolved.category).trim() || "all";
  const activeCategory: MediaCategory | "all" | "saved" =
    rawCategory === "saved"
      ? "saved"
      : isKnownCategory(rawCategory, categories)
        ? (rawCategory as MediaCategory)
        : "all";

  const rawGenre = firstParam(resolved.genre).trim() || "all";
  const query = firstParam(resolved.q).trim();
  const rawSort = firstParam(resolved.sort).trim();
  const sort: SortOption = VALID_SORTS.has(rawSort as SortOption)
    ? (rawSort as SortOption)
    : "featured";
  const requestedPage = parsePositivePage(firstParam(resolved.page));

  const [categoryCounts, availableGenres] = await Promise.all([
    getCachedCategoryCounts(),
    getCachedGenres(activeCategory),
  ]);

  const effectiveGenre =
    rawGenre !== "all" && rawGenre.length <= 100 ? rawGenre : "all";
  const dropdownGenres =
    effectiveGenre !== "all" && !availableGenres.includes(effectiveGenre)
      ? [effectiveGenre, ...availableGenres]
      : availableGenres;

  const totalIndexed = Object.values(categoryCounts).reduce(
    (sum, cnt) => sum + cnt,
    0
  );

  const result =
    activeCategory === "saved"
      ? { items: [], total: 0, page: 1, pageSize: PAGE_SIZE }
      : query
        ? await repo.queryWorks({
            category: activeCategory,
            genre: effectiveGenre,
            query,
            sort,
            page: requestedPage,
            pageSize: PAGE_SIZE,
          })
        : await getCachedExploreWorks({
            category: activeCategory,
            genre: effectiveGenre,
            sort,
            page: requestedPage,
            pageSize: PAGE_SIZE,
          });

  return (
    <ExploreClient
      works={result.items.map(compactExploreItem)}
      totalMatched={result.total}
      totalIndexed={totalIndexed}
      page={result.page}
      pageSize={PAGE_SIZE}
      availableGenres={dropdownGenres}
      categories={categories}
      categoryCounts={categoryCounts}
      initialCategory={activeCategory}
      initialGenre={effectiveGenre}
      initialQuery={query}
      initialSort={sort}
    />
  );
}

export default function ExplorePage({ searchParams }: ExplorePageProps) {
  return (
    <Suspense fallback={<ExploreFallback />}>
      <ExploreContent searchParams={searchParams} />
    </Suspense>
  );
}
