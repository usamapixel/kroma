import "server-only";

import { cache } from "react";
import { getMediaRepository } from "./index";

/**
 * Per-request deduplicated repository reads via React.cache().
 *
 * - Strictly scoped to a single server render pass (zero persistent cross-request caching).
 * - Never caches user-specific saved/bookmark state.
 * - Safe for both `local` and `supabase` data sources.
 */
export const getCachedCategories = cache(async () => {
  return getMediaRepository().getCategories();
});

export const getCachedPublishedSlugs = cache(async () => {
  return getMediaRepository().getPublishedSlugs();
});

export const getCachedWorkBySlug = cache(async (slug: string) => {
  return getMediaRepository().getWorkBySlug(slug);
});

export const getCachedWorkDetailBySlug = cache(async (slug: string) => {
  return getMediaRepository().getWorkDetailBySlug(slug);
});
