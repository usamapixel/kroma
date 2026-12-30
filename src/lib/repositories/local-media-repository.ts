import "server-only";

import { ARTWORK_MAP } from "@/data/artwork";
import { ALL_CATEGORIES } from "@/data/categories";
import { CURATED_COLLECTIONS } from "@/data/collections";
import { MEDIA_ITEMS } from "@/data/media";
import {
  computeCategoryCounts,
  extractGenres,
  filterWorksList,
  findRelatedCrossMedia,
} from "@/lib/media-utils";
import type {
  CategoryMeta,
  MediaAssetRecord,
  MediaCategory,
  MediaItem,
  ResolvedCollection,
  SharedEntityConnection,
  SharedEntityKind,
  WorkDetailRecord,
} from "@/types/media";
import type {
  MediaRepository,
  WorkQueryParams,
  WorkQueryResult,
} from "./types";

function toLocalAsset(slug: string): MediaAssetRecord | null {
  const record = ARTWORK_MAP[slug];
  if (!record) return null;
  return {
    ...record,
    storageProvider: "local_public",
    assetRole: "cover",
  };
}

function hydrateLocalItem(item: MediaItem): MediaItem {
  return {
    ...item,
    primaryArtwork: item.primaryArtwork ?? toLocalAsset(item.slug),
  };
}

const HYDRATED_MEDIA_ITEMS: MediaItem[] = MEDIA_ITEMS.map(hydrateLocalItem);
const HYDRATED_BY_SLUG = new Map(
  HYDRATED_MEDIA_ITEMS.map((item) => [item.slug, item])
);

/**
 * Local in-memory implementation backed by KROMA's 28 curated sample works.
 * Default active data source when KROMA_DATA_SOURCE is unset or "local".
 */
export class LocalMediaRepository implements MediaRepository {
  async getAllWorks(): Promise<MediaItem[]> {
    return HYDRATED_MEDIA_ITEMS;
  }

  async queryWorks(params: WorkQueryParams = {}): Promise<WorkQueryResult> {
    let filtered = filterWorksList(HYDRATED_MEDIA_ITEMS, params);

    // Preserve exact bookmark order when browsing saved works without explicit re-sorting
    if (
      params.category === "saved" &&
      params.savedSlugs?.length &&
      (!params.sort || params.sort === "featured")
    ) {
      const order = new Map<string, number>();
      params.savedSlugs.forEach((slug, index) => {
        if (!order.has(slug)) order.set(slug, index);
      });
      filtered = [...filtered].sort(
        (a, b) => (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0)
      );
    }

    const total = filtered.length;
    const pageSize =
      params.pageSize && params.pageSize > 0 ? params.pageSize : total || 1;
    const page = params.page && params.page > 0 ? params.page : 1;
    const start = (page - 1) * pageSize;

    return {
      items: params.pageSize ? filtered.slice(start, start + pageSize) : filtered,
      total,
      page,
      pageSize,
    };
  }

  async getWorkBySlug(slug: string): Promise<MediaItem | null> {
    return HYDRATED_BY_SLUG.get(slug) ?? null;
  }

  async getWorkDetailBySlug(slug: string): Promise<WorkDetailRecord | null> {
    const item = HYDRATED_BY_SLUG.get(slug);
    if (!item) return null;
    const artwork = toLocalAsset(slug);

    return {
      item,
      artwork,
      gallery: artwork ? [artwork] : [],
      creators: [],
      organizations: [],
      characters: [],
      franchises: [],
      universes: [],
      locations: [],
      externalIdentifiers: [],
      verifiedConnections: [],
      aiConnections: [],
    };
  }

  async getWorksBySlugs(slugs: string[]): Promise<MediaItem[]> {
    const seen = new Set<string>();
    const ordered: MediaItem[] = [];
    for (const rawSlug of slugs) {
      const slug = rawSlug.trim();
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      const item = HYDRATED_BY_SLUG.get(slug);
      if (item) {
        ordered.push(item);
      }
    }
    return ordered;
  }

  async getPublishedSlugs(limit?: number): Promise<string[]> {
    const slugs = HYDRATED_MEDIA_ITEMS.map((item) => item.slug);
    return typeof limit === "number" && limit > 0 ? slugs.slice(0, limit) : slugs;
  }

  async getFeaturedWorks(): Promise<MediaItem[]> {
    return HYDRATED_MEDIA_ITEMS.filter((item) => item.featured);
  }

  async getTrendingWorks(): Promise<MediaItem[]> {
    return HYDRATED_MEDIA_ITEMS.filter((item) => item.trending);
  }

  async getCategories(options?: {
    includeInactive?: boolean;
  }): Promise<CategoryMeta[]> {
    const includeInactive = options?.includeInactive ?? false;
    return includeInactive
      ? [...ALL_CATEGORIES]
      : ALL_CATEGORIES.filter((cat) => cat.isActive);
  }

  async getCategoryCounts(): Promise<Record<string, number>> {
    return computeCategoryCounts(HYDRATED_MEDIA_ITEMS);
  }

  async getCategorySamples(): Promise<Record<string, MediaItem>> {
    const samples: Record<string, MediaItem> = {};
    for (const cat of ALL_CATEGORIES) {
      if (!cat.isActive) continue;
      const sample = HYDRATED_MEDIA_ITEMS.find((item) => item.category === cat.id);
      if (sample) {
        samples[cat.id] = sample;
      }
    }
    return samples;
  }

  async getTotalWorksCount(): Promise<number> {
    return HYDRATED_MEDIA_ITEMS.length;
  }

  async getGenres(category?: MediaCategory | "all" | "saved"): Promise<string[]> {
    return extractGenres(HYDRATED_MEDIA_ITEMS, category);
  }

  async getCollections(): Promise<ResolvedCollection[]> {
    return CURATED_COLLECTIONS.map((collection) => ({
      ...collection,
      items: collection.itemSlugs
        .map((slug) => HYDRATED_BY_SLUG.get(slug))
        .filter((item): item is MediaItem => Boolean(item)),
    }));
  }

  async getRelatedWorks(item: MediaItem, limit = 4): Promise<MediaItem[]> {
    return findRelatedCrossMedia(HYDRATED_MEDIA_ITEMS, item, limit);
  }

  async getSharedEntityWorks(
    detail: WorkDetailRecord,
    limit = 8
  ): Promise<SharedEntityConnection[]> {
    if (limit <= 0) return [];
    const excludedSlugs = new Set<string>([
      detail.item.slug,
      ...detail.verifiedConnections.map((conn) => conn.work.slug),
    ]);

    const entityName = detail.item.creator.trim();
    if (!entityName || entityName.toLowerCase() === "unknown") {
      return [];
    }

    const kind: SharedEntityKind =
      detail.item.creatorRole === "Studio" || detail.item.creatorRole === "Developer"
        ? "organization"
        : "creator";
    const entitySlug = entityName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const matches: SharedEntityConnection[] = [];
    for (const candidate of HYDRATED_MEDIA_ITEMS) {
      if (excludedSlugs.has(candidate.slug)) continue;
      if (candidate.creator !== entityName) continue;
      matches.push({
        work: candidate,
        reasons: [
          {
            kind,
            entityId: `${kind}:${entitySlug}`,
            entitySlug,
            entityName,
            detail: candidate.creatorRole,
          },
        ],
      });
    }

    matches.sort(
      (a, b) => b.work.rating - a.work.rating || b.work.year - a.work.year
    );
    return matches.slice(0, limit);
  }

  async getArtworkAsset(slug: string): Promise<MediaAssetRecord | null> {
    return toLocalAsset(slug);
  }
}
