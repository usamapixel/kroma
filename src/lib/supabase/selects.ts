/**
 * Centralized explicit PostgREST select lists.
 *
 * SECURITY:
 * - Zero wildcard (`*`) selects anywhere in the repository.
 * - `external_identifiers` selects ONLY the 12 publicly granted columns.
 * - `ai_connections` selects ONLY the 10 publicly granted columns.
 */

export const MEDIA_CATEGORY_SELECT =
  "id, slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active";

export const MEDIA_ASSET_PUBLIC_SELECT =
  "id, storage_provider, public_url, width_px, height_px, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position";

export const MEDIA_ASSET_CARD_SELECT =
  "id, storage_provider, public_url, width_px, height_px, alt_text, license_code, object_position";

export const WORK_CARD_SELECT = [
  "id",
  "slug",
  "title",
  "original_title",
  "sort_title",
  "edition_code",
  "release_year",
  "status",
  "duration_or_length",
  "rating_score",
  "tagline",
  "synopsis",
  "editorial_note",
  "attributes",
  "is_featured",
  "is_trending",
  "media_categories!inner(slug, short_code, label, plural_label, format_family, frame_treatment, display_order, is_active, description)",
  "work_genres(genres(slug, name))",
  "work_tags(weight, tags(slug, name))",
  "work_creators(role, is_primary, billing_order, creators(id, slug, name, native_name))",
  "work_organizations(role, is_primary, organizations(id, slug, name, native_name, org_type))",
  `work_media_assets(asset_role, is_primary, display_order, media_assets(${MEDIA_ASSET_PUBLIC_SELECT}))`,
].join(", ");

/**
 * Slim list-card select for /explore pagination: omits attributes JSONB,
 * editorial_note, work_tags join, native_name, and extra asset attribution cols.
 */
export const WORK_LIST_CARD_SELECT = [
  "id",
  "slug",
  "title",
  "sort_title",
  "edition_code",
  "release_year",
  "status",
  "duration_or_length",
  "rating_score",
  "tagline",
  "synopsis",
  "is_featured",
  "is_trending",
  "media_categories!inner(slug, short_code, label, plural_label, format_family, frame_treatment, display_order, is_active, description)",
  "work_genres(genres(slug, name))",
  "work_creators(role, is_primary, billing_order, creators(id, slug, name))",
  "work_organizations(role, is_primary, organizations(id, slug, name, org_type))",
  `work_media_assets(asset_role, is_primary, display_order, media_assets(${MEDIA_ASSET_CARD_SELECT}))`,
].join(", ");

export const WORK_DETAIL_EXTRA_SELECT = [
  "work_characters(role, characters(id, slug, canonical_name, native_name, summary, character_aliases(alias, alias_type, language)))",
  "work_franchises(entry_role, order_index, is_primary, franchises(id, slug, name, description))",
  "work_universes(continuity, is_primary, fictional_universes(id, slug, name, description))",
  "work_locations(significance, locations(id, slug, name, is_fictional, description))",
].join(", ");

export const WORK_DETAIL_SELECT = `${WORK_CARD_SELECT}, ${WORK_DETAIL_EXTRA_SELECT}`;

export const COLLECTION_SELECT = [
  "id",
  "slug",
  "room_code",
  "title",
  "subtitle",
  "description",
  "curator_note",
  "display_order",
  `collection_items(position, works(${WORK_CARD_SELECT}))`,
].join(", ");

export const WORK_ARTWORK_SELECT = [
  "slug",
  `work_media_assets(asset_role, is_primary, display_order, media_assets(${MEDIA_ASSET_PUBLIC_SELECT}))`,
].join(", ");

/** Exact 12 publicly granted columns of external_identifiers. */
export const EXTERNAL_IDENTIFIERS_PUBLIC_SELECT = [
  "id",
  "provider",
  "external_id",
  "external_url",
  "last_synced_at",
  "work_id",
  "creator_id",
  "organization_id",
  "character_id",
  "franchise_id",
  "universe_id",
  "location_id",
].join(", ");

export const VERIFIED_CONNECTIONS_SELECT = [
  "id",
  "source_work_id",
  "target_work_id",
  "relation_type",
  "is_bidirectional",
  "explanation",
  "evidence_type",
  "evidence_source",
  "evidence_url",
  "verified_at",
  `source_work:works!verified_connections_source_work_id_fkey(${WORK_CARD_SELECT})`,
  `target_work:works!verified_connections_target_work_id_fkey(${WORK_CARD_SELECT})`,
].join(", ");

/** Exact 10 publicly granted columns of ai_connections + linked work cards. */
export const AI_CONNECTIONS_PUBLIC_SELECT = [
  "id",
  "source_work_id",
  "target_work_id",
  "similarity_type",
  "confidence_score",
  "explanation",
  "evidence_signals",
  "model_name",
  "review_status",
  "generated_at",
  `source_work:works!ai_connections_source_work_id_fkey(${WORK_CARD_SELECT})`,
  `target_work:works!ai_connections_target_work_id_fkey(${WORK_CARD_SELECT})`,
].join(", ");

/** Explicit shared-entity sibling selects (no wildcard `*`). */
export const WORK_FRANCHISE_SIBLINGS_SELECT = `franchise_id, entry_role, order_index, works!inner(${WORK_CARD_SELECT})`;
export const WORK_UNIVERSE_SIBLINGS_SELECT = `universe_id, continuity, works!inner(${WORK_CARD_SELECT})`;
export const WORK_CHARACTER_SIBLINGS_SELECT = `character_id, role, works!inner(${WORK_CARD_SELECT})`;
export const WORK_CREATOR_SIBLINGS_SELECT = `creator_id, role, works!inner(${WORK_CARD_SELECT})`;
export const WORK_ORGANIZATION_SIBLINGS_SELECT = `organization_id, role, works!inner(${WORK_CARD_SELECT})`;
