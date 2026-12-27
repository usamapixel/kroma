import { MEDIA_ITEMS } from "@/data/media";
import type { MediaCategory, MediaItem, SortOption } from "@/types/media";

export interface FilterMediaParams {
  category?: MediaCategory | "all" | "saved";
  savedSlugs?: string[];
  query?: string;
  genre?: string;
  sort?: SortOption;
}

/**
 * Pure filtering & sorting helpers operating on any provided list of works.
 * Used directly by LocalMediaRepository and ExploreClient (without importing raw data).
 */
export function computeCategoryCounts(works: MediaItem[]): Record<string, number> {
  return works.reduce(
    (acc, item) => {
      acc[item.category] = (acc[item.category] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
}

export function extractGenres(
  works: MediaItem[],
  category?: MediaCategory | "all" | "saved"
): string[] {
  const source =
    category && category !== "all" && category !== "saved"
      ? works.filter((item) => item.category === category)
      : works;

  const set = new Set<string>();
  for (const item of source) {
    for (const genre of item.genres) {
      set.add(genre);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function filterWorksList(
  works: MediaItem[],
  {
    category = "all",
    savedSlugs = [],
    query = "",
    genre = "all",
    sort = "featured",
  }: FilterMediaParams
): MediaItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  const savedSet = new Set(savedSlugs);

  const filtered = works.filter((item) => {
    if (category === "saved") {
      if (!savedSet.has(item.slug)) return false;
    } else if (category !== "all" && item.category !== category) {
      return false;
    }

    if (genre && genre !== "all" && !item.genres.includes(genre)) {
      return false;
    }

    if (normalizedQuery) {
      const haystack = [
        item.title,
        item.originalTitle ?? "",
        item.creator,
        ...(item.additionalCredits ?? []),
        item.artwork.editionCode,
        item.tagline,
        item.synopsis,
        ...item.genres,
        ...item.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case "rating":
        return b.rating - a.rating || b.year - a.year;
      case "newest":
        return b.year - a.year || b.rating - a.rating;
      case "title":
        return a.title.localeCompare(b.title);
      case "featured":
      default: {
        const aScore = (a.featured ? 4 : 0) + (a.trending ? 2 : 0);
        const bScore = (b.featured ? 4 : 0) + (b.trending ? 2 : 0);
        return bScore - aScore || b.rating - a.rating;
      }
    }
  });
}

export function findRelatedCrossMedia(
  works: MediaItem[],
  item: MediaItem,
  limit = 4
): MediaItem[] {
  const tagSet = new Set(item.tags);
  const genreSet = new Set(item.genres);

  const scored = works
    .filter((candidate) => candidate.slug !== item.slug)
    .map((candidate) => {
      let score = 0;
      if (candidate.category !== item.category) score += 2.5;
      for (const tag of candidate.tags) {
        if (tagSet.has(tag)) score += 2;
      }
      for (const genre of candidate.genres) {
        if (genreSet.has(genre)) score += 1.2;
      }
      score += candidate.rating * 0.1;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score);

  const picked: MediaItem[] = [];
  const usedCategories = new Set<string>();

  for (const entry of scored) {
    if (picked.length >= limit) break;
    if (
      entry.candidate.category !== item.category &&
      !usedCategories.has(entry.candidate.category)
    ) {
      picked.push(entry.candidate);
      usedCategories.add(entry.candidate.category);
    }
  }

  for (const entry of scored) {
    if (picked.length >= limit) break;
    if (!picked.some((p) => p.slug === entry.candidate.slug)) {
      picked.push(entry.candidate);
    }
  }

  return picked;
}

// ── Backwards-compatible helpers delegating to MEDIA_ITEMS ──
export function getAllMedia(): MediaItem[] {
  return MEDIA_ITEMS;
}

export function getMediaBySlug(slug: string): MediaItem | undefined {
  return MEDIA_ITEMS.find((item) => item.slug === slug);
}

export function getFeaturedMedia(): MediaItem[] {
  return MEDIA_ITEMS.filter((item) => item.featured);
}

export function getTrendingMedia(): MediaItem[] {
  return MEDIA_ITEMS.filter((item) => item.trending);
}

export function getCategoryCounts(): Record<string, number> {
  return computeCategoryCounts(MEDIA_ITEMS);
}

export function getAllGenres(category?: MediaCategory | "all"): string[] {
  return extractGenres(MEDIA_ITEMS, category);
}

export function filterMedia(params: FilterMediaParams): MediaItem[] {
  return filterWorksList(MEDIA_ITEMS, params);
}

export function getRelatedCrossMedia(item: MediaItem, limit = 4): MediaItem[] {
  return findRelatedCrossMedia(MEDIA_ITEMS, item, limit);
}
