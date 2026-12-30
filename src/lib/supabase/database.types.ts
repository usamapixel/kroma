/**
 * Type definitions for KROMA's 27 PUBLIC PostgreSQL tables only.
 *
 * SECURITY:
 * - Strictly excludes the 5 internal ingestion & AI pipeline tables
 *   (which have zero public RLS policies or grants).
 * - Strictly excludes restricted columns:
 *     • external_identifiers.raw_checksum
 *     • ai_connections.pipeline_run_id
 */

export type DbFormatFamily = "moving_image" | "print" | "interactive" | "audio";

export type DbFrameTreatment =
  | "cel"
  | "manga"
  | "cinema"
  | "broadcast"
  | "game"
  | "book"
  | "vinyl"
  | "editorial";

export type DbWorkStatus =
  | "completed"
  | "ongoing"
  | "classic"
  | "new_release"
  | "hiatus"
  | "cancelled";

export type DbStorageProvider =
  | "local_public"
  | "supabase_storage"
  | "external_cdn";

export type DbAssetRole =
  | "cover"
  | "banner"
  | "plate"
  | "thumbnail"
  | "gallery";

export interface DbMediaCategoryRow {
  id: number;
  slug: string;
  label: string;
  plural_label: string;
  short_code: string;
  format_family: DbFormatFamily;
  frame_treatment: DbFrameTreatment;
  description: string;
  display_order: number;
  is_active: boolean;
}

export interface DbGenreRow {
  slug: string;
  name: string;
}

export interface DbTagRow {
  slug: string;
  name: string;
}

export interface DbMediaAssetPublicRow {
  id: string;
  storage_provider: DbStorageProvider;
  public_url: string;
  width_px: number | null;
  height_px: number | null;
  alt_text: string;
  credit_line: string;
  source_name: string;
  source_url: string | null;
  license_code: string;
  license_url: string | null;
  attribution_required: boolean;
  object_position: string;
}

export interface DbWorkMediaAssetJoinRow {
  asset_role: DbAssetRole;
  is_primary: boolean;
  display_order: number;
  media_assets: DbMediaAssetPublicRow | null;
}

export interface DbCreatorRow {
  id: string;
  slug: string;
  name: string;
  native_name: string | null;
}

export interface DbWorkCreatorJoinRow {
  role: string;
  is_primary: boolean;
  billing_order: number;
  creators: DbCreatorRow | null;
}

export interface DbOrganizationRow {
  id: string;
  slug: string;
  name: string;
  native_name: string | null;
  org_type: string;
}

export interface DbWorkOrganizationJoinRow {
  role: string;
  is_primary: boolean;
  organizations: DbOrganizationRow | null;
}

export interface DbWorkGenreJoinRow {
  genres: DbGenreRow | null;
}

export interface DbWorkTagJoinRow {
  weight: number;
  tags: DbTagRow | null;
}

export interface DbCharacterAliasRow {
  alias: string;
  alias_type: string;
  language: string | null;
}

export interface DbCharacterRow {
  id: string;
  slug: string;
  canonical_name: string;
  native_name: string | null;
  summary: string | null;
  character_aliases: DbCharacterAliasRow[] | null;
}

export interface DbWorkCharacterJoinRow {
  role: string;
  characters: DbCharacterRow | null;
}

export interface DbFranchiseRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

export interface DbWorkFranchiseJoinRow {
  entry_role: string;
  order_index: number | null;
  is_primary: boolean;
  franchises: DbFranchiseRow | null;
}

export interface DbFictionalUniverseRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

export interface DbWorkUniverseJoinRow {
  continuity: string;
  is_primary: boolean;
  fictional_universes: DbFictionalUniverseRow | null;
}

export interface DbLocationRow {
  id: string;
  slug: string;
  name: string;
  is_fictional: boolean;
  description: string | null;
}

export interface DbWorkLocationJoinRow {
  significance: string;
  locations: DbLocationRow | null;
}

export interface DbWorkCardRow {
  id: string;
  slug: string;
  title: string;
  original_title: string | null;
  sort_title: string;
  edition_code: string | null;
  release_year: number | null;
  status: DbWorkStatus;
  duration_or_length: string | null;
  rating_score: number | string | null;
  tagline: string | null;
  synopsis: string | null;
  editorial_note: string | null;
  attributes: Record<string, unknown> | null;
  is_featured: boolean;
  is_trending: boolean;
  media_categories: Omit<DbMediaCategoryRow, "id"> | null;
  work_genres: DbWorkGenreJoinRow[] | null;
  work_tags: DbWorkTagJoinRow[] | null;
  work_creators: DbWorkCreatorJoinRow[] | null;
  work_organizations: DbWorkOrganizationJoinRow[] | null;
  work_media_assets: DbWorkMediaAssetJoinRow[] | null;
}

export interface DbWorkDetailRow extends DbWorkCardRow {
  work_characters: DbWorkCharacterJoinRow[] | null;
  work_franchises: DbWorkFranchiseJoinRow[] | null;
  work_universes: DbWorkUniverseJoinRow[] | null;
  work_locations: DbWorkLocationJoinRow[] | null;
}

export interface DbCollectionItemJoinRow {
  position: number;
  works: DbWorkCardRow | null;
}

export interface DbCollectionRow {
  id: string;
  slug: string;
  room_code: string | null;
  title: string;
  subtitle: string | null;
  description: string | null;
  curator_note: string | null;
  display_order: number;
  collection_items: DbCollectionItemJoinRow[] | null;
}

/** Exact 12 publicly granted columns of external_identifiers (no raw_checksum). */
export interface DbExternalIdentifierPublicRow {
  id: number;
  provider: string;
  external_id: string;
  external_url: string | null;
  last_synced_at: string;
  work_id: string | null;
  creator_id: string | null;
  organization_id: string | null;
  character_id: string | null;
  franchise_id: string | null;
  universe_id: string | null;
  location_id: string | null;
}

export interface DbVerifiedConnectionRow {
  id: string;
  source_work_id: string;
  target_work_id: string;
  relation_type: string;
  is_bidirectional: boolean;
  explanation: string | null;
  evidence_type: string;
  evidence_source: string;
  evidence_url: string | null;
  verified_at: string;
  source_work: DbWorkCardRow | null;
  target_work: DbWorkCardRow | null;
}

/** Exact 10 publicly granted columns of ai_connections (no pipeline_run_id). */
export interface DbAiConnectionPublicRow {
  id: string;
  source_work_id: string;
  target_work_id: string;
  similarity_type: string;
  confidence_score: number | string;
  explanation: string;
  evidence_signals: Record<string, unknown> | null;
  model_name: string;
  review_status: string;
  generated_at: string;
  source_work: DbWorkCardRow | null;
  target_work: DbWorkCardRow | null;
}
