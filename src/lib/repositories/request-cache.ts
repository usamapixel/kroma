import "server-only";

import { cacheLife } from "next/cache";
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
