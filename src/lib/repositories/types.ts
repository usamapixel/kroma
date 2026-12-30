import type {
  AiConnectionRecord,
  CategoryMeta,
  MediaAssetRecord,
  MediaCategory,
  MediaItem,
  ResolvedCollection,
  SharedEntityConnection,
  SortOption,
  VerifiedConnectionRecord,
  WorkDetailRecord,
} from "@/types/media";

export interface RelatedWorksOptions {
  verifiedConnections?: VerifiedConnectionRecord[];
  aiConnections?: AiConnectionRecord[];
}

export interface WorkQueryParams {
  category?: MediaCategory | "all" | "saved";
  savedSlugs?: string[];
  query?: string;
  genre?: string;
  sort?: SortOption;
  page?: number;
  pageSize?: number;
}

export interface WorkQueryResult {
  items: MediaItem[];
  total: number;
  page: number;
  pageSize: number;
}

export type RepositoryErrorCode =
  | "CONFIG_ERROR"
  | "QUERY_ERROR"
  | "CONNECTION_ERROR";

export class RepositoryError extends Error {
  readonly code: RepositoryErrorCode;
  readonly source: "local" | "supabase" | "factory";
  readonly operation: string;
  readonly cause?: unknown;

  constructor(
    code: RepositoryErrorCode,
    source: "local" | "supabase" | "factory",
    operation: string,
    message: string,
    cause?: unknown
  ) {
    super(message);
    this.name = "RepositoryError";
    this.code = code;
    this.source = source;
    this.operation = operation;
    this.cause = cause;
  }
}

/**
 * Data-access contract for KROMA.
 * Keeps local sample data and Supabase/PostgreSQL interchangeable behind a
 * single server-side repository interface.
 */
export interface MediaRepository {
  getAllWorks(): Promise<MediaItem[]>;
  queryWorks(params?: WorkQueryParams): Promise<WorkQueryResult>;
  getWorkBySlug(slug: string): Promise<MediaItem | null>;
  getWorkDetailBySlug(slug: string): Promise<WorkDetailRecord | null>;
  getWorksBySlugs(slugs: string[]): Promise<MediaItem[]>;
  getPublishedSlugs(limit?: number): Promise<string[]>;
  getFeaturedWorks(): Promise<MediaItem[]>;
  getTrendingWorks(): Promise<MediaItem[]>;
  getCategories(options?: { includeInactive?: boolean }): Promise<CategoryMeta[]>;
  getCategoryCounts(): Promise<Record<string, number>>;
  getCategorySamples(): Promise<Record<string, MediaItem>>;
  getTotalWorksCount(): Promise<number>;
  getGenres(category?: MediaCategory | "all" | "saved"): Promise<string[]>;
  getCollections(): Promise<ResolvedCollection[]>;
  getRelatedWorks(
    item: MediaItem,
    limit?: number,
    options?: RelatedWorksOptions
  ): Promise<MediaItem[]>;
  getSharedEntityWorks(
    detail: WorkDetailRecord,
    limit?: number
  ): Promise<SharedEntityConnection[]>;
  getArtworkAsset(slug: string): Promise<MediaAssetRecord | null>;
}
