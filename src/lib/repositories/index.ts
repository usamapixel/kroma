import "server-only";

import { getSupabasePublicConfig } from "@/lib/supabase/client";
import { LocalMediaRepository } from "./local-media-repository";
import { SupabaseMediaRepository } from "./supabase-media-repository";
import { RepositoryError, type MediaRepository } from "./types";

const localRepository = new LocalMediaRepository();
let supabaseRepository: SupabaseMediaRepository | null = null;

export function getActiveDataSource(): "local" | "supabase" {
  const raw = (process.env.KROMA_DATA_SOURCE ?? "local").trim().toLowerCase();
  if (!raw || raw === "local") return "local";
  if (raw === "supabase") return "supabase";
  throw new RepositoryError(
    "CONFIG_ERROR",
    "factory",
    "getActiveDataSource",
    `Unsupported KROMA_DATA_SOURCE value "${raw}". Expected "local" or "supabase".`
  );
}

/**
 * Central server-side repository factory.
 *
 * - Defaults to `LocalMediaRepository` (28 curated sample works).
 * - Switches to `SupabaseMediaRepository` ONLY when `KROMA_DATA_SOURCE=supabase`.
 * - Validates Supabase public config explicitly and NEVER silently falls back
 *   to local sample data in production or when misconfigured.
 */
export function getMediaRepository(): MediaRepository {
  const source = getActiveDataSource();
  if (source === "supabase") {
    getSupabasePublicConfig();
    if (!supabaseRepository) {
      supabaseRepository = new SupabaseMediaRepository();
    }
    return supabaseRepository;
  }
  return localRepository;
}

export { LocalMediaRepository } from "./local-media-repository";
export { SupabaseMediaRepository } from "./supabase-media-repository";
export {
  getCachedCategories,
  getCachedCategoryCounts,
  getCachedExploreWorks,
  getCachedGenres,
  getCachedHomeData,
  getCachedPublishedSlugs,
  getCachedWorkBySlug,
  getCachedWorkDetailBySlug,
  getCachedWorkPageData,
} from "./request-cache";
export { RepositoryError } from "./types";
export type {
  MediaRepository,
  RelatedWorksOptions,
  RepositoryErrorCode,
  WorkQueryParams,
  WorkQueryResult,
} from "./types";
