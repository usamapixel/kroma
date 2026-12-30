/**
 * Core types for KROMA's Phase 1 read-only ingestion pipeline.
 *
 * SECURITY: These modules run strictly via CLI (`scripts/ingest/`) and must
 * NEVER be imported by Next.js runtime code inside `src/`.
 */

export type IngestionProvider = "anilist" | "tmdb" | "openlibrary";

export type AniListCategorySlug =
  | "anime"
  | "manga"
  | "manhwa"
  | "manhua"
  | "light-novels";

export type TmdbCategorySlug = "movies" | "tv-series";

export type OpenLibraryCategorySlug = "books";

export type IngestCategorySlug =
  | AniListCategorySlug
  | TmdbCategorySlug
  | OpenLibraryCategorySlug;

export type DbWorkStatus =
  | "completed"
  | "ongoing"
  | "classic"
  | "new_release"
  | "hiatus"
  | "cancelled";

export type ArtworkMotif =
  | "eclipse"
  | "grid"
  | "waves"
  | "prism"
  | "constellation"
  | "monolith"
  | "vinyl"
  | "arch";

export type DbOrgType =
  | "studio"
  | "publisher"
  | "developer"
  | "record_label"
  | "network"
  | "imprint"
  | "other";

export type DbCharacterRole =
  | "protagonist"
  | "main"
  | "supporting"
  | "antagonist"
  | "cameo"
  | "mentioned";

export type DbAliasType =
  | "native"
  | "nickname"
  | "title"
  | "romanization"
  | "alternate";

export type DbRelationType =
  | "adaptation_of"
  | "sequel_to"
  | "prequel_to"
  | "spinoff_of"
  | "same_universe"
  | "shared_character"
  | "documented_influence"
  | "soundtrack_for"
  | "remake_of"
  | "companion_work";

export type DbEvidenceType =
  | "api_relation"
  | "wikidata_claim"
  | "editorial_citation"
  | "official_credit";

export type ExternalIdProvider =
  | "anilist"
  | "tmdb"
  | "igdb"
  | "openlibrary"
  | "musicbrainz"
  | "wikidata"
  | "vndb"
  | "isbn"
  | "imdb"
  | "mal";

export type DiscoverySortMode = "curated" | "popularity" | "score";

export interface IngestCliOptions {
  provider: IngestionProvider;
  category: IngestCategorySlug;
  categories: IngestCategorySlug[];
  limit: number;
  page: number;
  resume: boolean;
  dryRun: boolean;
  outputDir: string;
  sort: DiscoverySortMode;
  includeSequels: boolean;
  minScore: number | null;
  catalogSource?: "supabase" | "seeds";
  batchName?: string;
  excludeExternalIds?: string[];
  includeExternalIds?: string[];
  overlaySqlPaths?: string[];
}

export interface NormalizedExternalId {
  provider: ExternalIdProvider;
  externalId: string;
  externalUrl: string;
}

export interface NormalizedGenre {
  slug: string;
  name: string;
}

export interface NormalizedCreatorCredit {
  slug: string;
  name: string;
  nativeName: string | null;
  country: string | null;
  role: string;
  isPrimary: boolean;
  billingOrder: number;
  externalId: NormalizedExternalId | null;
}

export interface NormalizedOrganizationCredit {
  slug: string;
  name: string;
  nativeName: string | null;
  orgType: DbOrgType;
  country: string | null;
  role: string;
  isPrimary: boolean;
  externalId: NormalizedExternalId | null;
}

export interface NormalizedCharacterAlias {
  alias: string;
  aliasType: DbAliasType;
  language: string | null;
}

export interface FlaggedCharacterAlias {
  workSlug?: string;
  characterSlug: string;
  characterName: string;
  alias: string;
  reason: string;
}

export interface NormalizedCharacter {
  slug: string;
  canonicalName: string;
  nativeName: string | null;
  summary: string | null;
  role: DbCharacterRole;
  aliases: NormalizedCharacterAlias[];
  flaggedAliases: FlaggedCharacterAlias[];
  externalId: NormalizedExternalId | null;
}

export interface NormalizedVerifiedRelation {
  direction: "source_is_this" | "target_is_this";
  otherProvider: ExternalIdProvider;
  otherExternalId: string;
  otherTitle: string;
  otherMediaType: string;
  relationType: DbRelationType;
  isBidirectional: boolean;
  explanation: string;
  evidenceType: DbEvidenceType;
  evidenceSource: string;
  evidenceUrl: string;
  rawRelationType: string;
}

export interface ArtworkPlateSpec {
  accentFrom: string;
  accentTo: string;
  glow: string;
  motif: ArtworkMotif;
}

export interface NormalizedWorkCandidate {
  provider: IngestionProvider;
  providerExternalId: string;
  payloadSha256: string;
  categorySlug: IngestCategorySlug;
  slug: string;
  title: string;
  originalTitle: string | null;
  alternativeTitles: string[];
  sortTitle: string;
  releaseYear: number | null;
  releaseDate: string | null;
  endYear: number | null;
  originCountry: string | null;
  originalLanguage: string | null;
  status: DbWorkStatus;
  durationOrLength: string | null;
  ratingScore: number | null;
  popularity: number | null;
  isSequelInstallment: boolean;
  hasSeasonMarker: boolean;
  prequelExternalIds: string[];
  tagline: string | null;
  synopsis: string | null;
  attributes: {
    artwork: ArtworkPlateSpec;
    sourceFormat?: string | null;
    statusNote?: string;
    coverUrl?: string;
    coverCredit?: string;
    coverSourceName?: string;
    coverSourceUrl?: string;
    coverAltText?: string;
    coverWidthPx?: number;
    coverHeightPx?: number;
  };
  externalIdentifiers: NormalizedExternalId[];
  genres: NormalizedGenre[];
  creators: NormalizedCreatorCredit[];
  organizations: NormalizedOrganizationCredit[];
  characters: NormalizedCharacter[];
  relations: NormalizedVerifiedRelation[];
  ambiguousRelations: SkippedRelationEntry[];
}

export interface DeferredSequelEntry {
  providerExternalId: string;
  title: string;
  releaseYear: number | null;
  reason: string;
}

export interface SelectionPolicy {
  sort: DiscoverySortMode;
  includeSequels: boolean;
  minScore: number | null;
}

export interface RawProviderPageResult {
  provider: IngestionProvider;
  category: IngestCategorySlug;
  candidates: NormalizedWorkCandidate[];
  deferredSequels: DeferredSequelEntry[];
  selectionPolicy: SelectionPolicy;
  pagesFetched: number;
  startPage: number;
  lastPage: number;
  nextPage: number;
  hasNextPage: boolean;
  rateLimitRemaining: number | null;
}

export interface ValidationIssue {
  field: string;
  message: string;
  code: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface ExistingWorkRef {
  id: string;
  slug: string;
  categorySlug: string;
  title: string;
  originalTitle: string | null;
  editionCode: string | null;
  releaseYear: number | null;
  normalizedTitles: string[];
}

export interface InternalTableAccessStatus {
  table: "ingestion_runs" | "ingestion_checkpoints" | "raw_payload_cache";
  accessible: boolean;
  httpStatus: number;
  note: string;
}

export interface ExistingCharacterRef {
  slug: string;
  canonicalName: string;
  nativeName: string | null;
}

export interface CatalogSnapshot {
  loadedAt: string;
  categorySlugToId: Map<string, number>;
  categoryShortCode: Map<string, string>;
  highestEditionByCategory: Map<string, number>;
  worksById: Map<string, ExistingWorkRef>;
  worksBySlug: Map<string, ExistingWorkRef>;
  worksByExtId: Map<string, ExistingWorkRef>; // key: `${provider}::${externalId}`
  creatorsByExtId: Map<string, string>; // slug
  creatorsByNameKey: Map<string, string>; // normalizeEntityNameKey(name) -> slug
  creatorSlugs: Set<string>;
  orgsByExtId: Map<string, string>; // slug
  orgsByNameKey: Map<string, string>; // normalizeEntityNameKey(name) -> slug
  orgSlugs: Set<string>;
  charactersByExtId: Map<string, string>; // slug
  charactersBySlug: Map<string, ExistingCharacterRef>;
  characterSlugs: Set<string>;
  genreSlugs: Set<string>;
  genreNamesLower: Set<string>;
  verifiedConnKeys: Set<string>; // `${sourceSlug}::${targetSlug}::${relationType}`
  verifiedBidirKeys: Set<string>; // `${minSlug}::${maxSlug}::${relationType}`
  internalTablesStatus: InternalTableAccessStatus[];
}

export type DedupOutcome =
  | "existing_duplicate"
  | "potential_review_match"
  | "new_candidate";

export interface DedupRecordResult {
  outcome: DedupOutcome;
  reason: string;
  candidate: NormalizedWorkCandidate;
  assignedSlug?: string;
  assignedEditionCode?: string;
  matchedWork?: {
    slug: string;
    title: string;
    editionCode: string | null;
    releaseYear: number | null;
    matchedBy: string;
  };
}

export interface ResolvedVerifiedRelation {
  sourceSlug: string;
  targetSlug: string;
  relationType: DbRelationType;
  isBidirectional: boolean;
  explanation: string;
  evidenceType: DbEvidenceType;
  evidenceSource: string;
  evidenceUrl: string;
  status: "proposed" | "already_exists";
}

export interface SkippedRelationEntry {
  fromProviderId: string;
  fromTitle: string;
  otherProvider: ExternalIdProvider;
  otherExternalId: string;
  otherTitle: string;
  rawRelationType: string;
  reason: string;
}

export interface DeduplicationResult {
  records: DedupRecordResult[];
  existingDuplicates: DedupRecordResult[];
  potentialMatches: DedupRecordResult[];
  newCandidates: DedupRecordResult[];
  newGenres: NormalizedGenre[];
  newCreators: NormalizedCreatorCredit[];
  newOrganizations: NormalizedOrganizationCredit[];
  newCharacters: NormalizedCharacter[];
  flaggedCharacterAliases: FlaggedCharacterAlias[];
  reusedEntities: {
    genres: number;
    creators: number;
    organizations: number;
    characters: number;
  };
  proposedRelations: ResolvedVerifiedRelation[];
  existingRelations: ResolvedVerifiedRelation[];
  skippedRelations: SkippedRelationEntry[];
  proposedSqlRowCounts: Record<string, number>;
}

export interface ValidationFailureReport {
  providerExternalId: string;
  title: string;
  errors: ValidationIssue[];
}

export interface CategoryPaginationSummary {
  startPage: number;
  lastPage: number;
  nextPage: number;
  hasNextPage: boolean;
  pagesFetched: number;
  fetched: number;
  rateLimitRemaining: number | null;
  deferredSequels: DeferredSequelEntry[];
}

export interface DryRunReport {
  generatedAt: string;
  provider: IngestionProvider;
  category: IngestCategorySlug;
  categories: IngestCategorySlug[];
  dryRun: true;
  selectionPolicy: SelectionPolicy;
  pagination: {
    startPage: number;
    lastPage: number;
    nextPage: number;
    hasNextPage: boolean;
    pagesFetched: number;
    rateLimitRemaining: number | null;
  };
  categoryPagination: Record<string, CategoryPaginationSummary>;
  deferredSequels: DeferredSequelEntry[];
  internalTablesStatus: InternalTableAccessStatus[];
  totals: {
    fetched: number;
    valid: number;
    invalid: number;
    existingDuplicates: number;
    potentialReviewMatches: number;
    newCandidates: number;
  };
  proposedCounts: {
    works: number;
    genresNew: number;
    genresReused: number;
    creatorsNew: number;
    creatorsReused: number;
    organizationsNew: number;
    organizationsReused: number;
    charactersNew: number;
    charactersReused: number;
    characterAliasesNew: number;
    characterAliasesFlagged: number;
    workCreators: number;
    workOrganizations: number;
    workGenres: number;
    workCharacters: number;
    externalIdentifiers: number;
    verifiedConnectionsProposed: number;
    verifiedConnectionsAlreadyExisting: number;
    verifiedConnectionsSkipped: number;
    sqlTotalInserts: number;
  };
  proposedSqlRowCounts: Record<string, number>;
  validationErrors: ValidationFailureReport[];
  existingDuplicates: Array<{
    providerExternalId: string;
    title: string;
    matchedSlug: string;
    matchedTitle: string;
    matchedEditionCode: string | null;
    matchedBy: string;
  }>;
  potentialMatchesForReview: Array<{
    providerExternalId: string;
    title: string;
    releaseYear: number | null;
    matchedSlug: string;
    matchedTitle: string;
    matchedEditionCode: string | null;
    matchedReleaseYear: number | null;
    reason: string;
  }>;
  newCandidates: Array<{
    providerExternalId: string;
    categorySlug: IngestCategorySlug;
    assignedSlug: string;
    assignedEditionCode: string;
    title: string;
    originalTitle: string | null;
    releaseYear: number | null;
    status: DbWorkStatus;
    ratingScore: number | null;
    genres: string[];
    creators: string[];
    organizations: string[];
    characters: string[];
  }>;
  proposedRelations: ResolvedVerifiedRelation[];
  skippedRelations: SkippedRelationEntry[];
  flaggedCharacterAliases: FlaggedCharacterAlias[];
  artifacts: {
    jsonReportPath: string;
    stagedSqlPath: string;
    checkpointPath: string;
    checkpointPaths: string[];
  };
}

export interface LocalCheckpoint {
  provider: IngestionProvider;
  category: IngestCategorySlug;
  lastPage: number;
  nextPage: number;
  hasNextPage: boolean;
  itemsProcessedTotal: number;
  lastExternalId: string | null;
  updatedAt: string;
}
