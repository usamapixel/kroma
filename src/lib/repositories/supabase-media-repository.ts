import "server-only";

import { cache } from "react";
import { filterWorksList } from "@/lib/media-utils";
import { getSupabasePublicClient } from "@/lib/supabase/client";
import type {
  DbAiConnectionPublicRow,
  DbCollectionRow,
  DbExternalIdentifierPublicRow,
  DbMediaCategoryRow,
  DbVerifiedConnectionRow,
  DbWorkCardRow,
  DbWorkDetailRow,
  DbWorkMediaAssetJoinRow,
} from "@/lib/supabase/database.types";
import {
  mapAiConnectionRow,
  mapCategoryRow,
  mapCharacterEntries,
  mapCollectionRow,
  mapCreatorCredits,
  mapExternalIdentifierRow,
  mapFranchiseEntries,
  mapGalleryAssets,
  mapLocationEntries,
  mapOrganizationCredits,
  mapUniverseEntries,
  mapVerifiedConnectionRow,
  mapWorkRow,
  sanitizePostgrestSearch,
  selectPrimaryArtwork,
} from "@/lib/supabase/mappers";
import {
  AI_CONNECTIONS_PUBLIC_SELECT,
  COLLECTION_SELECT,
  EXTERNAL_IDENTIFIERS_PUBLIC_SELECT,
  MEDIA_CATEGORY_SELECT,
  VERIFIED_CONNECTIONS_SELECT,
  WORK_ARTWORK_SELECT,
  WORK_CARD_SELECT,
  WORK_CHARACTER_SIBLINGS_SELECT,
  WORK_CREATOR_SIBLINGS_SELECT,
  WORK_DETAIL_SELECT,
  WORK_FRANCHISE_SIBLINGS_SELECT,
  WORK_LIST_CARD_SELECT,
  WORK_ORGANIZATION_SIBLINGS_SELECT,
  WORK_UNIVERSE_SIBLINGS_SELECT,
} from "@/lib/supabase/selects";
import type {
  CategoryMeta,
  MediaAssetRecord,
  MediaCategory,
  MediaItem,
  ResolvedCollection,
  SharedEntityConnection,
  SharedEntityKind,
  SharedEntityReason,
  SortOption,
  WorkDetailRecord,
} from "@/types/media";
import {
  RepositoryError,
  type MediaRepository,
  type RelatedWorksOptions,
  type WorkQueryParams,
  type WorkQueryResult,
} from "./types";

interface PostgrestErrorLike {
  message: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

function throwQueryError(operation: string, error: PostgrestErrorLike): never {
  throw new RepositoryError(
    "QUERY_ERROR",
    "supabase",
    operation,
    `Supabase query failed during ${operation}: ${error.message}`,
    error
  );
}

function wrapUnexpectedError(operation: string, error: unknown): never {
  if (error instanceof RepositoryError) {
    throw error;
  }
  const message =
    error instanceof Error ? error.message : "Unknown Supabase connection error.";
  throw new RepositoryError(
    "CONNECTION_ERROR",
    "supabase",
    operation,
    `Supabase request failed during ${operation}: ${message}`,
    error
  );
}

function applySortOrder<
  T extends {
    order: (
      column: string,
      options?: { ascending?: boolean; nullsFirst?: boolean }
    ) => T;
  },
>(query: T, sort: SortOption = "featured"): T {
  switch (sort) {
    case "rating":
      return query
        .order("rating_score", { ascending: false, nullsFirst: false })
        .order("release_year", { ascending: false, nullsFirst: false });
    case "newest":
      return query
        .order("release_year", { ascending: false, nullsFirst: false })
        .order("rating_score", { ascending: false, nullsFirst: false });
    case "title":
      return query.order("sort_title", { ascending: true });
    case "featured":
    default:
      return query
        .order("is_featured", { ascending: false })
        .order("is_trending", { ascending: false })
        .order("rating_score", { ascending: false, nullsFirst: false })
        .order("sort_title", { ascending: true });
  }
}

/**
 * Per-request deduplicated read of active `media_categories` rows.
 * Eliminates repeated category lookups across getCategories(),
 * getCategoryCounts(), and getCategorySamples() within a single render pass.
 */
const fetchActiveCategoryRows = cache(async (): Promise<DbMediaCategoryRow[]> => {
  const client = getSupabasePublicClient();
  const { data, error } = await client
    .from("media_categories")
    .select(MEDIA_CATEGORY_SELECT)
    .eq("is_active", true)
    .order("display_order", { ascending: true });

  if (error) throwQueryError("getCategories", error);
  return (data ?? []) as unknown as DbMediaCategoryRow[];
});

/**
 * Per-request deduplicated read of precomputed published counts per active category.
 * Reads from `public.category_stats` via the SECURITY INVOKER `get_category_counts()` RPC.
 */
const fetchCategoryCountsRpc = cache(async (): Promise<Record<string, number>> => {
  const client = getSupabasePublicClient();
  const [categories, rpcRes] = await Promise.all([
    fetchActiveCategoryRows(),
    client.rpc("get_category_counts"),
  ]);

  if (rpcRes.error) throwQueryError("getCategoryCounts", rpcRes.error);

  const counts: Record<string, number> = {};
  for (const cat of categories) {
    counts[cat.slug] = 0;
  }
  for (const row of (rpcRes.data ?? []) as unknown as {
    category_slug: string;
    published_count: number | string;
  }[]) {
    if (row.category_slug in counts) {
      counts[row.category_slug] = Number(row.published_count) || 0;
    }
  }
  return counts;
});

function dedupeSlugs(slugs: string[]): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const raw of slugs) {
    const slug = raw.trim();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    ordered.push(slug);
  }
  return ordered;
}

/**
 * Read-only Supabase/PostgreSQL implementation of MediaRepository.
 *
 * SECURITY:
 * - Uses only the stateless public publishable client (`anon` role + RLS).
 * - Never queries the 5 internal ingestion/AI tables.
 * - Never uses wildcard `*` selects.
 * - Uses explicit public column lists on `external_identifiers` (12 cols)
 *   and `ai_connections` (10 cols).
 * - Respects RLS on `media_categories` (active categories only).
 */
const POSTGREST_PAGE_SIZE = 1000;

export class SupabaseMediaRepository implements MediaRepository {
  async getAllWorks(): Promise<MediaItem[]> {
    try {
      const client = getSupabasePublicClient();
      const rows: DbWorkCardRow[] = [];

      for (let offset = 0; ; offset += POSTGREST_PAGE_SIZE) {
        const query = applySortOrder(
          client
            .from("works")
            .select(WORK_CARD_SELECT)
            .eq("is_published", true),
          "featured"
        )
          .order("id", { ascending: true })
          .range(offset, offset + POSTGREST_PAGE_SIZE - 1);

        const { data, error } = await query;
        if (error) throwQueryError("getAllWorks", error);

        const batch = (data ?? []) as unknown as DbWorkCardRow[];
        rows.push(...batch);
        if (batch.length < POSTGREST_PAGE_SIZE) break;
      }

      return rows.map(mapWorkRow);
    } catch (error) {
      wrapUnexpectedError("getAllWorks", error);
    }
  }

  async queryWorks(params: WorkQueryParams = {}): Promise<WorkQueryResult> {
    try {
      const page = params.page && params.page > 0 ? Math.floor(params.page) : 1;
      const requestedPageSize =
        params.pageSize && params.pageSize > 0
          ? Math.floor(params.pageSize)
          : undefined;
      const sort = params.sort ?? "featured";

      // Saved dossier filtering preserves exact bookmark order unless re-sorted
      if (params.category === "saved") {
        const orderedSlugs = dedupeSlugs(params.savedSlugs ?? []);
        if (orderedSlugs.length === 0) {
          return {
            items: [],
            total: 0,
            page,
            pageSize: requestedPageSize ?? 1,
          };
        }

        const savedWorks = await this.getWorksBySlugs(orderedSlugs);
        let filtered = filterWorksList(savedWorks, {
          category: "all",
          query: params.query,
          genre: params.genre,
          sort,
        });

        if (!params.sort || params.sort === "featured") {
          const orderMap = new Map(orderedSlugs.map((slug, idx) => [slug, idx]));
          filtered = [...filtered].sort(
            (a, b) => (orderMap.get(a.slug) ?? 0) - (orderMap.get(b.slug) ?? 0)
          );
        }

        const total = filtered.length;
        const pageSize = requestedPageSize ?? (total || 1);
        const start = (page - 1) * pageSize;

        return {
          items: requestedPageSize ? filtered.slice(start, start + pageSize) : filtered,
          total,
          page,
          pageSize,
        };
      }

      const client = getSupabasePublicClient();
      const hasCategoryFilter = Boolean(params.category && params.category !== "all");
      const activeCategories = hasCategoryFilter ? await fetchActiveCategoryRows() : [];
      const categoryRow = hasCategoryFilter
        ? activeCategories.find((cat) => cat.slug === params.category)
        : undefined;

      if (hasCategoryFilter && !categoryRow) {
        return {
          items: [],
          total: 0,
          page,
          pageSize: requestedPageSize ?? 1,
        };
      }

      const hasGenreFilter = Boolean(params.genre && params.genre !== "all");
      const sanitizedQuery = sanitizePostgrestSearch(params.query ?? "");

      if (hasGenreFilter || Boolean(sanitizedQuery)) {
        const rpcLimit = requestedPageSize ?? 100;
        const rpcOffset = requestedPageSize ? (page - 1) * requestedPageSize : 0;
        const { data: idRows, error: rpcError } = await client.rpc(
          "query_work_ids_filtered",
          {
            p_category_slug: categoryRow?.slug ?? null,
            p_genre_name: hasGenreFilter ? (params.genre ?? null) : null,
            p_query: sanitizedQuery || null,
            p_sort: sort,
            p_limit: rpcLimit,
            p_offset: rpcOffset,
          }
        );

        if (rpcError) throwQueryError("queryWorks.rpc", rpcError);

        const matchedRows = (idRows ?? []) as unknown as {
          work_id: string;
          total_count: number | string;
        }[];

        if (matchedRows.length === 0) {
          return {
            items: [],
            total: 0,
            page,
            pageSize: requestedPageSize ?? 1,
          };
        }

        const orderedIds = matchedRows.map((row) => row.work_id);
        const total = Number(matchedRows[0]?.total_count ?? matchedRows.length);

        const { data: worksData, error: hydrateError } = await client
          .from("works")
          .select(WORK_LIST_CARD_SELECT)
          .in("id", orderedIds)
          .eq("is_published", true);

        if (hydrateError) throwQueryError("queryWorks.hydrate", hydrateError);

        const byId = new Map(
          ((worksData ?? []) as unknown as DbWorkCardRow[]).map((row) => [
            row.id,
            mapWorkRow(row),
          ])
        );
        const items = orderedIds
          .map((id) => byId.get(id))
          .filter((item): item is MediaItem => Boolean(item));

        return {
          items,
          total,
          page,
          pageSize: requestedPageSize ?? (total || 1),
        };
      }

      let query = client
        .from("works")
        .select(WORK_LIST_CARD_SELECT)
        .eq("is_published", true);

      if (categoryRow) {
        query = query.eq("category_id", categoryRow.id);
      }

      query = applySortOrder(query, sort);

      if (requestedPageSize) {
        const start = (page - 1) * requestedPageSize;
        const end = start + requestedPageSize - 1;
        query = query.range(start, end);
      }

      const [worksRes, categoryCounts] = await Promise.all([
        query,
        fetchCategoryCountsRpc(),
      ]);
      if (worksRes.error) throwQueryError("queryWorks", worksRes.error);

      const items = ((worksRes.data ?? []) as unknown as DbWorkCardRow[]).map(mapWorkRow);
      const total = categoryRow
        ? (categoryCounts[categoryRow.slug] ?? 0)
        : Object.values(categoryCounts).reduce((sum, n) => sum + n, 0);

      return {
        items,
        total,
        page,
        pageSize: requestedPageSize ?? (total || 1),
      };
    } catch (error) {
      wrapUnexpectedError("queryWorks", error);
    }
  }

  async getWorkBySlug(slug: string): Promise<MediaItem | null> {
    try {
      const trimmed = slug.trim();
      if (!trimmed) return null;

      const client = getSupabasePublicClient();
      const { data, error } = await client
        .from("works")
        .select(WORK_CARD_SELECT)
        .eq("slug", trimmed)
        .eq("is_published", true)
        .maybeSingle();

      if (error) throwQueryError("getWorkBySlug", error);
      if (!data) return null;

      return mapWorkRow(data as unknown as DbWorkCardRow);
    } catch (error) {
      wrapUnexpectedError("getWorkBySlug", error);
    }
  }

  async getWorkDetailBySlug(slug: string): Promise<WorkDetailRecord | null> {
    try {
      const trimmed = slug.trim();
      if (!trimmed) return null;

      const client = getSupabasePublicClient();
      const { data: workData, error: workError } = await client
        .from("works")
        .select(WORK_DETAIL_SELECT)
        .eq("slug", trimmed)
        .eq("is_published", true)
        .maybeSingle();

      if (workError) throwQueryError("getWorkDetailBySlug", workError);
      if (!workData) return null;

      const row = workData as unknown as DbWorkDetailRow;
      const item = mapWorkRow(row);
      const gallery = mapGalleryAssets(row.slug, row.work_media_assets);
      const artwork = item.primaryArtwork ?? gallery[0] ?? null;

      // Parallel fetch of restricted & bidirectional detail tables
      // with explicit public column lists (zero SELECT *).
      const [extIdsRes, verifiedRes, aiRes] = await Promise.all([
        client
          .from("external_identifiers")
          .select(EXTERNAL_IDENTIFIERS_PUBLIC_SELECT)
          .eq("work_id", row.id),
        client
          .from("verified_connections")
          .select(VERIFIED_CONNECTIONS_SELECT)
          .or(`source_work_id.eq.${row.id},target_work_id.eq.${row.id}`),
        client
          .from("ai_connections")
          .select(AI_CONNECTIONS_PUBLIC_SELECT)
          .or(`source_work_id.eq.${row.id},target_work_id.eq.${row.id}`)
          .eq("review_status", "published")
          .order("confidence_score", { ascending: false }),
      ]);

      if (extIdsRes.error) {
        throwQueryError("getWorkDetailBySlug.externalIdentifiers", extIdsRes.error);
      }
      if (verifiedRes.error) {
        throwQueryError("getWorkDetailBySlug.verifiedConnections", verifiedRes.error);
      }
      if (aiRes.error) {
        throwQueryError("getWorkDetailBySlug.aiConnections", aiRes.error);
      }

      const externalIdentifiers = (
        (extIdsRes.data ?? []) as unknown as DbExternalIdentifierPublicRow[]
      ).map(mapExternalIdentifierRow);

      const verifiedConnections = (
        (verifiedRes.data ?? []) as unknown as DbVerifiedConnectionRow[]
      )
        .map((conn) => mapVerifiedConnectionRow(conn, row.id))
        .filter((conn): conn is NonNullable<typeof conn> => Boolean(conn));

      const aiConnections = (
        (aiRes.data ?? []) as unknown as DbAiConnectionPublicRow[]
      )
        .map((conn) => mapAiConnectionRow(conn, row.id))
        .filter((conn): conn is NonNullable<typeof conn> => Boolean(conn));

      return {
        item,
        artwork,
        gallery,
        creators: mapCreatorCredits(row.work_creators),
        organizations: mapOrganizationCredits(row.work_organizations),
        characters: mapCharacterEntries(row.work_characters),
        franchises: mapFranchiseEntries(row.work_franchises),
        universes: mapUniverseEntries(row.work_universes),
        locations: mapLocationEntries(row.work_locations),
        externalIdentifiers,
        verifiedConnections,
        aiConnections,
      };
    } catch (error) {
      wrapUnexpectedError("getWorkDetailBySlug", error);
    }
  }

  async getWorksBySlugs(slugs: string[]): Promise<MediaItem[]> {
    try {
      const orderedSlugs = dedupeSlugs(slugs);
      if (orderedSlugs.length === 0) return [];

      const client = getSupabasePublicClient();
      const { data, error } = await client
        .from("works")
        .select(WORK_CARD_SELECT)
        .in("slug", orderedSlugs)
        .eq("is_published", true);

      if (error) throwQueryError("getWorksBySlugs", error);

      const rows = (data ?? []) as unknown as DbWorkCardRow[];
      const bySlug = new Map(rows.map((row) => [row.slug, mapWorkRow(row)]));

      // Strictly preserve caller's bookmark slug order
      return orderedSlugs
        .map((slug) => bySlug.get(slug))
        .filter((item): item is MediaItem => Boolean(item));
    } catch (error) {
      wrapUnexpectedError("getWorksBySlugs", error);
    }
  }

  async getPublishedSlugs(limit?: number): Promise<string[]> {
    try {
      const client = getSupabasePublicClient();
      const maxRows =
        typeof limit === "number" && limit > 0 ? Math.trunc(limit) : Number.POSITIVE_INFINITY;
      const slugs: string[] = [];

      for (let offset = 0; slugs.length < maxRows; offset += POSTGREST_PAGE_SIZE) {
        const remaining = maxRows - slugs.length;
        const pageSize = Number.isFinite(remaining)
          ? Math.min(POSTGREST_PAGE_SIZE, remaining)
          : POSTGREST_PAGE_SIZE;
        const { data, error } = await client
          .from("works")
          .select("slug")
          .eq("is_published", true)
          .order("slug", { ascending: true })
          .range(offset, offset + pageSize - 1);

        if (error) throwQueryError("getPublishedSlugs", error);

        const batch = (data ?? []) as { slug: string }[];
        for (const row of batch) slugs.push(row.slug);
        if (batch.length < pageSize) break;
      }

      return slugs;
    } catch (error) {
      wrapUnexpectedError("getPublishedSlugs", error);
    }
  }

  async getFeaturedWorks(): Promise<MediaItem[]> {
    try {
      const client = getSupabasePublicClient();
      const { data, error } = await applySortOrder(
        client
          .from("works")
          .select(WORK_CARD_SELECT)
          .eq("is_featured", true)
          .eq("is_published", true),
        "rating"
      );

      if (error) throwQueryError("getFeaturedWorks", error);
      return ((data ?? []) as unknown as DbWorkCardRow[]).map(mapWorkRow);
    } catch (error) {
      wrapUnexpectedError("getFeaturedWorks", error);
    }
  }

  async getTrendingWorks(): Promise<MediaItem[]> {
    try {
      const client = getSupabasePublicClient();
      const { data, error } = await applySortOrder(
        client
          .from("works")
          .select(WORK_CARD_SELECT)
          .eq("is_trending", true)
          .eq("is_published", true),
        "rating"
      );

      if (error) throwQueryError("getTrendingWorks", error);
      return ((data ?? []) as unknown as DbWorkCardRow[]).map(mapWorkRow);
    } catch (error) {
      wrapUnexpectedError("getTrendingWorks", error);
    }
  }

  /**
   * Respects RLS on `media_categories` (`is_active = TRUE`).
   * Never attempts to bypass RLS to fetch inactive categories.
   */
  async getCategories(): Promise<CategoryMeta[]> {
    try {
      const rows = await fetchActiveCategoryRows();
      return rows.map(mapCategoryRow);
    } catch (error) {
      wrapUnexpectedError("getCategories", error);
    }
  }

  async getCategoryCounts(): Promise<Record<string, number>> {
    try {
      return await fetchCategoryCountsRpc();
    } catch (error) {
      wrapUnexpectedError("getCategoryCounts", error);
    }
  }

  async getCategorySamples(): Promise<Record<string, MediaItem>> {
    try {
      const client = getSupabasePublicClient();
      const categories = await fetchActiveCategoryRows();
      if (categories.length === 0) return {};

      const samples: Record<string, MediaItem> = {};
      await Promise.all(
        categories.map(async (cat) => {
          const { data, error } = await applySortOrder(
            client
              .from("works")
              .select(WORK_CARD_SELECT)
              .eq("category_id", cat.id)
              .eq("is_published", true)
              .limit(1),
            "featured"
          );

          if (error) throwQueryError("getCategorySamples", error);
          const first = ((data ?? []) as unknown as DbWorkCardRow[])[0];
          if (first) {
            samples[cat.slug] = mapWorkRow(first);
          }
        })
      );

      return samples;
    } catch (error) {
      wrapUnexpectedError("getCategorySamples", error);
    }
  }

  async getTotalWorksCount(): Promise<number> {
    try {
      const counts = await fetchCategoryCountsRpc();
      return Object.values(counts).reduce((sum, n) => sum + n, 0);
    } catch (error) {
      wrapUnexpectedError("getTotalWorksCount", error);
    }
  }

  async getGenres(category?: MediaCategory | "all" | "saved"): Promise<string[]> {
    try {
      const client = getSupabasePublicClient();
      const categorySlug =
        category && category !== "all" && category !== "saved" ? category : null;

      const names: string[] = [];
      for (let offset = 0; ; offset += POSTGREST_PAGE_SIZE) {
        const { data, error } = await client
          .rpc("get_category_genres", {
            p_category_slug: categorySlug,
          })
          .range(offset, offset + POSTGREST_PAGE_SIZE - 1);

        if (error) throwQueryError("getGenres", error);

        const batch = (data ?? []) as unknown as { name: string }[];
        for (const row of batch) {
          if (row.name) names.push(row.name);
        }
        if (batch.length < POSTGREST_PAGE_SIZE) break;
      }

      return names;
    } catch (error) {
      wrapUnexpectedError("getGenres", error);
    }
  }

  async getCollections(): Promise<ResolvedCollection[]> {
    try {
      const client = getSupabasePublicClient();
      const { data, error } = await client
        .from("collections")
        .select(COLLECTION_SELECT)
        .eq("is_published", true)
        .order("display_order", { ascending: true });

      if (error) throwQueryError("getCollections", error);

      return ((data ?? []) as unknown as DbCollectionRow[]).map((row, idx) =>
        mapCollectionRow(row, idx)
      );
    } catch (error) {
      wrapUnexpectedError("getCollections", error);
    }
  }

  async getRelatedWorks(
    item: MediaItem,
    limit = 4,
    options?: RelatedWorksOptions
  ): Promise<MediaItem[]> {
    try {
      if (limit <= 0) return [];
      const client = getSupabasePublicClient();
      const picked: MediaItem[] = [];
      const seenSlugs = new Set<string>([item.slug]);

      const pushUnique = (candidate: MediaItem | null | undefined) => {
        if (!candidate || picked.length >= limit || seenSlugs.has(candidate.slug)) {
          return;
        }
        seenSlugs.add(candidate.slug);
        picked.push(candidate);
      };

      const activeCategories = await fetchActiveCategoryRows();
      const itemCategoryRow = activeCategories.find(
        (cat) => cat.slug === item.category
      );

      const buildCrossMediaFallbackQuery = () => {
        const base = client
          .from("works")
          .select(WORK_CARD_SELECT)
          .eq("is_published", true)
          .neq("slug", item.slug);
        const filtered = itemCategoryRow
          ? base.neq("category_id", itemCategoryRow.id)
          : base.neq("media_categories.slug", item.category);
        return filtered
          .order("rating_score", { ascending: false, nullsFirst: false })
          .order("release_year", { ascending: false, nullsFirst: false })
          .limit(limit * 3);
      };

      const hasPrefetchedVerified = options?.verifiedConnections !== undefined;
      const hasPrefetchedAi = options?.aiConnections !== undefined;

      if (hasPrefetchedVerified && hasPrefetchedAi) {
        for (const conn of options.verifiedConnections ?? []) {
          pushUnique(conn.work);
        }
        for (const conn of options.aiConnections ?? []) {
          pushUnique(conn.work);
        }
        if (picked.length >= limit) {
          return picked;
        }

        const crossRes = await buildCrossMediaFallbackQuery();

        if (crossRes.error) {
          throwQueryError("getRelatedWorks.crossMedia", crossRes.error);
        }

        const crossItems = ((crossRes.data ?? []) as unknown as DbWorkCardRow[]).map(
          mapWorkRow
        );
        const usedCategories = new Set(picked.map((w) => w.category));

        for (const candidate of crossItems) {
          if (picked.length >= limit) break;
          if (!usedCategories.has(candidate.category)) {
            usedCategories.add(candidate.category);
            pushUnique(candidate);
          }
        }
        for (const candidate of crossItems) {
          if (picked.length >= limit) break;
          pushUnique(candidate);
        }

        return picked;
      }

      // Fetch missing connection sets and diverse cross-media fallback candidates
      // in parallel to avoid a waterfall.
      const [verifiedRes, aiRes, crossRes] = await Promise.all([
        hasPrefetchedVerified
          ? Promise.resolve(null)
          : client
              .from("verified_connections")
              .select(VERIFIED_CONNECTIONS_SELECT)
              .or(`source_work_id.eq.${item.id},target_work_id.eq.${item.id}`),
        hasPrefetchedAi
          ? Promise.resolve(null)
          : client
              .from("ai_connections")
              .select(AI_CONNECTIONS_PUBLIC_SELECT)
              .or(`source_work_id.eq.${item.id},target_work_id.eq.${item.id}`)
              .eq("review_status", "published")
              .order("confidence_score", { ascending: false })
              .limit(limit * 2),
        buildCrossMediaFallbackQuery(),
      ]);

      if (verifiedRes?.error) {
        throwQueryError("getRelatedWorks.verifiedConnections", verifiedRes.error);
      }
      if (aiRes?.error) {
        throwQueryError("getRelatedWorks.aiConnections", aiRes.error);
      }
      if (crossRes.error) {
        throwQueryError("getRelatedWorks.crossMedia", crossRes.error);
      }

      if (hasPrefetchedVerified) {
        for (const conn of options.verifiedConnections ?? []) {
          pushUnique(conn.work);
        }
      } else {
        for (const row of (verifiedRes?.data ?? []) as unknown as DbVerifiedConnectionRow[]) {
          const mapped = mapVerifiedConnectionRow(row, item.id);
          pushUnique(mapped?.work);
        }
      }

      if (hasPrefetchedAi) {
        for (const conn of options.aiConnections ?? []) {
          pushUnique(conn.work);
        }
      } else {
        for (const row of (aiRes?.data ?? []) as unknown as DbAiConnectionPublicRow[]) {
          const mapped = mapAiConnectionRow(row, item.id);
          pushUnique(mapped?.work);
        }
      }

      // 2. Fill remaining slots with diverse cross-media echoes if needed
      if (picked.length < limit) {
        const crossItems = ((crossRes.data ?? []) as unknown as DbWorkCardRow[]).map(
          mapWorkRow
        );
        const usedCategories = new Set(picked.map((w) => w.category));

        for (const candidate of crossItems) {
          if (picked.length >= limit) break;
          if (!usedCategories.has(candidate.category)) {
            usedCategories.add(candidate.category);
            pushUnique(candidate);
          }
        }
        for (const candidate of crossItems) {
          if (picked.length >= limit) break;
          pushUnique(candidate);
        }
      }

      return picked;
    } catch (error) {
      wrapUnexpectedError("getRelatedWorks", error);
    }
  }

  async getSharedEntityWorks(
    detail: WorkDetailRecord,
    limit = 8
  ): Promise<SharedEntityConnection[]> {
    try {
      if (limit <= 0) return [];

      const franchiseMap = new Map(detail.franchises.map((e) => [e.id, e]));
      const universeMap = new Map(detail.universes.map((e) => [e.id, e]));
      const characterMap = new Map(detail.characters.map((e) => [e.id, e]));
      const creatorMap = new Map(detail.creators.map((e) => [e.id, e]));
      const orgMap = new Map(detail.organizations.map((e) => [e.id, e]));

      const franchiseIds = Array.from(franchiseMap.keys());
      const universeIds = Array.from(universeMap.keys());
      const characterIds = Array.from(characterMap.keys());
      const creatorIds = Array.from(creatorMap.keys());
      const orgIds = Array.from(orgMap.keys());

      if (
        franchiseIds.length === 0 &&
        universeIds.length === 0 &&
        characterIds.length === 0 &&
        creatorIds.length === 0 &&
        orgIds.length === 0
      ) {
        return [];
      }

      const client = getSupabasePublicClient();
      const excludedSlugs = new Set<string>([
        detail.item.slug,
        ...detail.verifiedConnections.map((conn) => conn.work.slug),
      ]);

      const perEntityLimit = Math.max(limit * 4, 24);
      const [franchiseRes, universeRes, characterRes, creatorRes, orgRes] =
        await Promise.all([
          franchiseIds.length > 0
            ? client
                .from("work_franchises")
                .select(WORK_FRANCHISE_SIBLINGS_SELECT)
                .in("franchise_id", franchiseIds)
                .neq("work_id", detail.item.id)
                .eq("works.is_published", true)
                .limit(perEntityLimit)
            : Promise.resolve(null),
          universeIds.length > 0
            ? client
                .from("work_universes")
                .select(WORK_UNIVERSE_SIBLINGS_SELECT)
                .in("universe_id", universeIds)
                .neq("work_id", detail.item.id)
                .eq("works.is_published", true)
                .limit(perEntityLimit)
            : Promise.resolve(null),
          characterIds.length > 0
            ? client
                .from("work_characters")
                .select(WORK_CHARACTER_SIBLINGS_SELECT)
                .in("character_id", characterIds)
                .neq("work_id", detail.item.id)
                .eq("works.is_published", true)
                .limit(perEntityLimit)
            : Promise.resolve(null),
          creatorIds.length > 0
            ? client
                .from("work_creators")
                .select(WORK_CREATOR_SIBLINGS_SELECT)
                .in("creator_id", creatorIds)
                .neq("work_id", detail.item.id)
                .eq("works.is_published", true)
                .limit(perEntityLimit)
            : Promise.resolve(null),
          orgIds.length > 0
            ? client
                .from("work_organizations")
                .select(WORK_ORGANIZATION_SIBLINGS_SELECT)
                .in("organization_id", orgIds)
                .neq("work_id", detail.item.id)
                .eq("works.is_published", true)
                .limit(perEntityLimit)
            : Promise.resolve(null),
        ]);

      if (franchiseRes?.error) {
        throwQueryError("getSharedEntityWorks.franchises", franchiseRes.error);
      }
      if (universeRes?.error) {
        throwQueryError("getSharedEntityWorks.universes", universeRes.error);
      }
      if (characterRes?.error) {
        throwQueryError("getSharedEntityWorks.characters", characterRes.error);
      }
      if (creatorRes?.error) {
        throwQueryError("getSharedEntityWorks.creators", creatorRes.error);
      }
      if (orgRes?.error) {
        throwQueryError("getSharedEntityWorks.organizations", orgRes.error);
      }

      const bySlug = new Map<
        string,
        { work: MediaItem; reasons: SharedEntityReason[]; seenKeys: Set<string> }
      >();

      const addMatch = (
        workRow: DbWorkCardRow | null | undefined,
        reason: SharedEntityReason
      ) => {
        if (!workRow || excludedSlugs.has(workRow.slug)) return;
        const reasonKey = `${reason.kind}:${reason.entityId}`;
        let entry = bySlug.get(workRow.slug);
        if (!entry) {
          entry = {
            work: mapWorkRow(workRow),
            reasons: [],
            seenKeys: new Set<string>(),
          };
          bySlug.set(workRow.slug, entry);
        }
        if (!entry.seenKeys.has(reasonKey)) {
          entry.seenKeys.add(reasonKey);
          entry.reasons.push(reason);
        }
      };

      for (const row of (franchiseRes?.data ?? []) as unknown as {
        franchise_id: string;
        entry_role: string;
        works: DbWorkCardRow | null;
      }[]) {
        const meta = franchiseMap.get(row.franchise_id);
        if (!meta) continue;
        addMatch(row.works, {
          kind: "franchise",
          entityId: meta.id,
          entitySlug: meta.slug,
          entityName: meta.name,
          detail: row.entry_role,
        });
      }

      for (const row of (universeRes?.data ?? []) as unknown as {
        universe_id: string;
        continuity: string;
        works: DbWorkCardRow | null;
      }[]) {
        const meta = universeMap.get(row.universe_id);
        if (!meta) continue;
        addMatch(row.works, {
          kind: "universe",
          entityId: meta.id,
          entitySlug: meta.slug,
          entityName: meta.name,
          detail: row.continuity,
        });
      }

      for (const row of (characterRes?.data ?? []) as unknown as {
        character_id: string;
        role: string;
        works: DbWorkCardRow | null;
      }[]) {
        const meta = characterMap.get(row.character_id);
        if (!meta) continue;
        addMatch(row.works, {
          kind: "character",
          entityId: meta.id,
          entitySlug: meta.slug,
          entityName: meta.canonicalName,
          detail: row.role,
        });
      }

      for (const row of (creatorRes?.data ?? []) as unknown as {
        creator_id: string;
        role: string;
        works: DbWorkCardRow | null;
      }[]) {
        const meta = creatorMap.get(row.creator_id);
        if (!meta) continue;
        addMatch(row.works, {
          kind: "creator",
          entityId: meta.id,
          entitySlug: meta.slug,
          entityName: meta.name,
          detail: row.role,
        });
      }

      for (const row of (orgRes?.data ?? []) as unknown as {
        organization_id: string;
        role: string;
        works: DbWorkCardRow | null;
      }[]) {
        const meta = orgMap.get(row.organization_id);
        if (!meta) continue;
        addMatch(row.works, {
          kind: "organization",
          entityId: meta.id,
          entitySlug: meta.slug,
          entityName: meta.name,
          detail: row.role,
        });
      }

      const KIND_PRIORITY: Record<SharedEntityKind, number> = {
        franchise: 0,
        universe: 1,
        character: 2,
        creator: 3,
        organization: 4,
      };

      const results = Array.from(bySlug.values()).map((entry) => {
        entry.reasons.sort(
          (a, b) =>
            KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] ||
            a.entityName.localeCompare(b.entityName)
        );
        return { work: entry.work, reasons: entry.reasons };
      });

      results.sort((a, b) => {
        const aBest = KIND_PRIORITY[a.reasons[0]?.kind ?? "organization"];
        const bBest = KIND_PRIORITY[b.reasons[0]?.kind ?? "organization"];
        if (aBest !== bBest) return aBest - bBest;
        if (a.reasons.length !== b.reasons.length) {
          return b.reasons.length - a.reasons.length;
        }
        return b.work.rating - a.work.rating || b.work.year - a.work.year;
      });

      return results.slice(0, limit);
    } catch (error) {
      wrapUnexpectedError("getSharedEntityWorks", error);
    }
  }

  async getArtworkAsset(slug: string): Promise<MediaAssetRecord | null> {
    try {
      const trimmed = slug.trim();
      if (!trimmed) return null;

      const client = getSupabasePublicClient();
      const { data, error } = await client
        .from("works")
        .select(WORK_ARTWORK_SELECT)
        .eq("slug", trimmed)
        .eq("is_published", true)
        .maybeSingle();

      if (error) throwQueryError("getArtworkAsset", error);
      if (!data) return null;

      const row = data as unknown as {
        slug: string;
        work_media_assets: DbWorkMediaAssetJoinRow[] | null;
      };
      return selectPrimaryArtwork(row.slug, row.work_media_assets);
    } catch (error) {
      wrapUnexpectedError("getArtworkAsset", error);
    }
  }
}
