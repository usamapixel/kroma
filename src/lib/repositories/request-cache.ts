import "server-only";

import { cacheLife } from "next/cache";
import type { MediaCategory, SortOption } from "@/types/media";
import { getMediaRepository } from "./index";

/**
 * Cached public, user-agnostic catalog reads using Next.js Cache Components.
 *
 * - Enables static shell validation and prerendering under `cacheComponents: true`.
 * - Never caches user-specific saved/bookmark state or request headers/cookies.
 * - Safe for both `local` and `supabase` data sources.
 */
export async function getCachedCategories() {
  "use cache";
  cacheLife("hours");
  return getMediaRepository().getCategories();
}

export async function getCachedCategoryCounts() {
  "use cache";
  cacheLife("hours");
  return getMediaRepository().getCategoryCounts();
}

export async function getCachedGenres(category?: MediaCategory | "all" | "saved") {
  "use cache";
  cacheLife("hours");
  return getMediaRepository().getGenres(category);
}

export async function getCachedExploreWorks(params: {
  category: MediaCategory | "all";
  genre: string;
  sort: SortOption;
  page: number;
  pageSize: number;
}) {
  "use cache";
  cacheLife("hours");
  return getMediaRepository().queryWorks(params);
}

export async function getCachedHomeData() {
  "use cache";
  cacheLife("hours");
  const repo = getMediaRepository();
  const [
    featured,
    trending,
    categories,
    categoryCounts,
    categorySamples,
    collections,
  ] = await Promise.all([
    repo.getFeaturedWorks(),
    repo.getTrendingWorks(),
    repo.getCategories(),
    repo.getCategoryCounts(),
    repo.getCategorySamples(),
    repo.getCollections(),
  ]);
  const totalWorksCount = Object.values(categoryCounts).reduce(
    (sum, n) => sum + n,
    0
  );
  return {
    featured,
    trending,
    categories,
    categoryCounts,
    categorySamples,
    collections,
    totalWorksCount,
  };
}

export async function getCachedPublishedSlugs() {
  "use cache";
  cacheLife("hours");
  return getMediaRepository().getPublishedSlugs();
}

export async function getCachedWorkBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  return getMediaRepository().getWorkBySlug(slug);
}

export async function getCachedWorkDetailBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  return getMediaRepository().getWorkDetailBySlug(slug);
}

export async function getCachedWorkPageData(slug: string) {
  "use cache";
  cacheLife("hours");
  const repo = getMediaRepository();
  const detail = await getCachedWorkDetailBySlug(slug);
  if (!detail) return null;
  const [sharedEntityWorks, relatedCandidates] = await Promise.all([
    repo.getSharedEntityWorks(detail, 8),
    repo.getRelatedWorks(detail.item, 8, {
      verifiedConnections: [],
      aiConnections: [],
    }),
  ]);
  return {
    detail,
    sharedEntityWorks,
    relatedCandidates,
  };
}
