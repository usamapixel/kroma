/**
 * Strict schema validation against `supabase/migrations/0001_initial_schema.sql`.
 */

import type {
  ArtworkMotif,
  DbAliasType,
  DbCharacterRole,
  DbEvidenceType,
  DbOrgType,
  DbRelationType,
  DbWorkStatus,
  ExternalIdProvider,
  NormalizedWorkCandidate,
  ValidationIssue,
  ValidationResult,
} from "./types";

const VALID_STATUSES = new Set<DbWorkStatus>([
  "completed",
  "ongoing",
  "classic",
  "new_release",
  "hiatus",
  "cancelled",
]);

const VALID_MOTIFS = new Set<ArtworkMotif>([
  "eclipse",
  "grid",
  "waves",
  "prism",
  "constellation",
  "monolith",
  "vinyl",
  "arch",
]);

const VALID_ORG_TYPES = new Set<DbOrgType>([
  "studio",
  "publisher",
  "developer",
  "record_label",
  "network",
  "imprint",
  "other",
]);

const VALID_CHARACTER_ROLES = new Set<DbCharacterRole>([
  "protagonist",
  "main",
  "supporting",
  "antagonist",
  "cameo",
  "mentioned",
]);

const VALID_ALIAS_TYPES = new Set<DbAliasType>([
  "native",
  "nickname",
  "title",
  "romanization",
  "alternate",
]);

const VALID_RELATION_TYPES = new Set<DbRelationType>([
  "adaptation_of",
  "sequel_to",
  "prequel_to",
  "spinoff_of",
  "same_universe",
  "shared_character",
  "documented_influence",
  "soundtrack_for",
  "remake_of",
  "companion_work",
]);

const VALID_EVIDENCE_TYPES = new Set<DbEvidenceType>([
  "api_relation",
  "wikidata_claim",
  "editorial_citation",
  "official_credit",
]);

const VALID_EXT_PROVIDERS = new Set<ExternalIdProvider>([
  "anilist",
  "tmdb",
  "igdb",
  "openlibrary",
  "musicbrainz",
  "wikidata",
  "vndb",
  "isbn",
  "imdb",
  "mal",
]);

const VALID_CATEGORIES = new Set([
  "anime",
  "manga",
  "manhwa",
  "manhua",
  "light-novels",
  "movies",
  "tv-series",
  "books",
]);

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const COUNTRY_CODE_RE = /^[A-Z]{2}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HTML_ENTITY_RE = /&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/;
const MARKDOWN_LINK_RE = /\[[^\]]+\]\(https?:/;
const BARE_URL_RE = /https?:\/\//;

function isValidHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateCandidate(
  candidate: NormalizedWorkCandidate
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!VALID_CATEGORIES.has(candidate.categorySlug)) {
    errors.push({
      field: "categorySlug",
      code: "INVALID_CATEGORY",
      message: `Unsupported category '${candidate.categorySlug}'.`,
    });
  }

  if (!candidate.slug || !SLUG_RE.test(candidate.slug)) {
    errors.push({
      field: "slug",
      code: "INVALID_SLUG",
      message: `Slug '${candidate.slug}' must be non-empty kebab-case ASCII.`,
    });
  }

  if (!candidate.title.trim()) {
    errors.push({
      field: "title",
      code: "MISSING_TITLE",
      message: "Work title is required (NOT NULL).",
    });
  }

  if (!candidate.sortTitle.trim()) {
    errors.push({
      field: "sortTitle",
      code: "MISSING_SORT_TITLE",
      message: "sort_title is required (NOT NULL).",
    });
  }

  if (
    candidate.originCountry !== null &&
    !COUNTRY_CODE_RE.test(candidate.originCountry)
  ) {
    errors.push({
      field: "originCountry",
      code: "INVALID_COUNTRY_CODE",
      message: `origin_country '${candidate.originCountry}' must match CHAR(2) uppercase ISO code.`,
    });
  }

  if (candidate.releaseYear !== null) {
    const minYear = candidate.categorySlug === "books" ? -3000 : 1800;
    const maxYear = 2100;
    if (
      !Number.isInteger(candidate.releaseYear) ||
      candidate.releaseYear < minYear ||
      candidate.releaseYear > maxYear
    ) {
      errors.push({
        field: "releaseYear",
        code: "INVALID_RELEASE_YEAR",
        message: `release_year '${candidate.releaseYear}' is out of range (${minYear}–${maxYear}).`,
      });
    }
  }

  if (candidate.releaseDate !== null && !ISO_DATE_RE.test(candidate.releaseDate)) {
    errors.push({
      field: "releaseDate",
      code: "INVALID_RELEASE_DATE",
      message: `release_date '${candidate.releaseDate}' must be YYYY-MM-DD.`,
    });
  }

  if (
    candidate.endYear !== null &&
    candidate.releaseYear !== null &&
    candidate.endYear < candidate.releaseYear
  ) {
    errors.push({
      field: "endYear",
      code: "INVALID_YEAR_RANGE",
      message: `end_year (${candidate.endYear}) cannot be earlier than release_year (${candidate.releaseYear}).`,
    });
  }

  if (!VALID_STATUSES.has(candidate.status)) {
    errors.push({
      field: "status",
      code: "INVALID_STATUS",
      message: `status '${candidate.status}' violates works.status CHECK constraint.`,
    });
  }

  if (candidate.ratingScore !== null) {
    if (
      typeof candidate.ratingScore !== "number" ||
      Number.isNaN(candidate.ratingScore) ||
      candidate.ratingScore < 0 ||
      candidate.ratingScore > 10
    ) {
      errors.push({
        field: "ratingScore",
        code: "INVALID_RATING",
        message: `rating_score '${candidate.ratingScore}' must be within [0, 10].`,
      });
    }
  }

  const art = candidate.attributes?.artwork;
  if (!art) {
    errors.push({
      field: "attributes.artwork",
      code: "MISSING_ARTWORK_SPEC",
      message: "attributes.artwork is required for KROMA print-plate fallback.",
    });
  } else {
    if (!VALID_MOTIFS.has(art.motif)) {
      errors.push({
        field: "attributes.artwork.motif",
        code: "INVALID_MOTIF",
        message: `artwork.motif '${art.motif}' is not in VALID_MOTIFS.`,
      });
    }
    if (
      !HEX_COLOR_RE.test(art.accentFrom) ||
      !HEX_COLOR_RE.test(art.accentTo) ||
      !HEX_COLOR_RE.test(art.glow)
    ) {
      errors.push({
        field: "attributes.artwork",
        code: "INVALID_HEX_COLOR",
        message: "artwork accentFrom, accentTo, and glow must be 6-digit hex colors.",
      });
    }
  }

  if (!candidate.externalIdentifiers.length) {
    errors.push({
      field: "externalIdentifiers",
      code: "MISSING_EXTERNAL_ID",
      message: "At least one external identifier is required for provenance and deduplication.",
    });
  }

  for (const ext of candidate.externalIdentifiers) {
    if (!VALID_EXT_PROVIDERS.has(ext.provider)) {
      errors.push({
        field: "externalIdentifiers.provider",
        code: "INVALID_PROVIDER",
        message: `External identifier provider '${ext.provider}' violates CHECK constraint.`,
      });
    }
    if (!ext.externalId.trim()) {
      errors.push({
        field: "externalIdentifiers.externalId",
        code: "EMPTY_EXTERNAL_ID",
        message: `External identifier for '${ext.provider}' is empty.`,
      });
    }
    if (!isValidHttpsUrl(ext.externalUrl)) {
      errors.push({
        field: "externalIdentifiers.externalUrl",
        code: "INVALID_EXTERNAL_URL",
        message: `External identifier URL '${ext.externalUrl}' must be a valid HTTPS URL.`,
      });
    }
  }

  if (!candidate.synopsis) {
    warnings.push({
      field: "synopsis",
      code: "MISSING_SYNOPSIS",
      message: "Synopsis is empty; consider curating before publishing.",
    });
  } else {
    if (HTML_ENTITY_RE.test(candidate.synopsis)) {
      warnings.push({
        field: "synopsis",
        code: "UNDECODED_HTML_ENTITY",
        message: "Synopsis contains an undecoded HTML entity.",
      });
    }
    if (MARKDOWN_LINK_RE.test(candidate.synopsis) || BARE_URL_RE.test(candidate.synopsis)) {
      warnings.push({
        field: "synopsis",
        code: "RAW_URL_OR_MARKDOWN",
        message: "Synopsis contains a raw URL or Markdown link.",
      });
    }
  }

  if (candidate.tagline) {
    if (HTML_ENTITY_RE.test(candidate.tagline)) {
      warnings.push({
        field: "tagline",
        code: "UNDECODED_HTML_ENTITY",
        message: "Tagline contains an undecoded HTML entity.",
      });
    }
    if (MARKDOWN_LINK_RE.test(candidate.tagline) || BARE_URL_RE.test(candidate.tagline)) {
      warnings.push({
        field: "tagline",
        code: "RAW_URL_OR_MARKDOWN",
        message: "Tagline contains a raw URL or Markdown link.",
      });
    }
  }

  for (const creator of candidate.creators) {
    if (!creator.slug || !SLUG_RE.test(creator.slug) || !creator.name.trim()) {
      errors.push({
        field: "creators",
        code: "INVALID_CREATOR",
        message: `Creator '${creator.name}' has invalid slug '${creator.slug}'.`,
      });
    }
    if (creator.country !== null && !COUNTRY_CODE_RE.test(creator.country)) {
      errors.push({
        field: "creators.country",
        code: "INVALID_COUNTRY_CODE",
        message: `Creator '${creator.name}' country '${creator.country}' must be CHAR(2).`,
      });
    }
    if (creator.externalId && !isValidHttpsUrl(creator.externalId.externalUrl)) {
      errors.push({
        field: "creators.externalId",
        code: "INVALID_EXTERNAL_URL",
        message: `Creator '${creator.name}' external URL is not HTTPS.`,
      });
    }
  }

  for (const org of candidate.organizations) {
    if (!org.slug || !SLUG_RE.test(org.slug) || !org.name.trim()) {
      errors.push({
        field: "organizations",
        code: "INVALID_ORGANIZATION",
        message: `Organization '${org.name}' has invalid slug '${org.slug}'.`,
      });
    }
    if (!VALID_ORG_TYPES.has(org.orgType)) {
      errors.push({
        field: "organizations.orgType",
        code: "INVALID_ORG_TYPE",
        message: `Organization '${org.name}' org_type '${org.orgType}' violates CHECK constraint.`,
      });
    }
    if (org.country !== null && !COUNTRY_CODE_RE.test(org.country)) {
      errors.push({
        field: "organizations.country",
        code: "INVALID_COUNTRY_CODE",
        message: `Organization '${org.name}' country '${org.country}' must be CHAR(2).`,
      });
    }
  }

  for (const character of candidate.characters) {
    if (!character.slug || !SLUG_RE.test(character.slug) || !character.canonicalName.trim()) {
      errors.push({
        field: "characters",
        code: "INVALID_CHARACTER",
        message: `Character '${character.canonicalName}' has invalid slug '${character.slug}'.`,
      });
    }
    if (character.summary) {
      if (HTML_ENTITY_RE.test(character.summary)) {
        warnings.push({
          field: "characters.summary",
          code: "UNDECODED_HTML_ENTITY",
          message: `Character '${character.canonicalName}' summary contains an undecoded HTML entity.`,
        });
      }
      if (
        MARKDOWN_LINK_RE.test(character.summary) ||
        BARE_URL_RE.test(character.summary)
      ) {
        warnings.push({
          field: "characters.summary",
          code: "RAW_URL_OR_MARKDOWN",
          message: `Character '${character.canonicalName}' summary contains a raw URL or Markdown link.`,
        });
      }
    }
    if (!VALID_CHARACTER_ROLES.has(character.role)) {
      errors.push({
        field: "characters.role",
        code: "INVALID_CHARACTER_ROLE",
        message: `Character '${character.canonicalName}' role '${character.role}' violates CHECK constraint.`,
      });
    }
    const baseNames = new Set(
      [character.canonicalName, character.nativeName ?? ""]
        .map((n) => n.trim().toLowerCase())
        .filter(Boolean)
    );
    for (const aliasObj of character.aliases) {
      if (!VALID_ALIAS_TYPES.has(aliasObj.aliasType)) {
        errors.push({
          field: "characters.aliases.aliasType",
          code: "INVALID_ALIAS_TYPE",
          message: `Character '${character.canonicalName}' alias_type '${aliasObj.aliasType}' violates CHECK constraint.`,
        });
      }
      if (baseNames.has(aliasObj.alias.trim().toLowerCase())) {
        errors.push({
          field: "characters.aliases",
          code: "DUPLICATE_BASE_NAME_ALIAS",
          message: `Character '${character.canonicalName}' alias '${aliasObj.alias}' duplicates canonical_name or native_name.`,
        });
      }
    }
  }

  for (const rel of candidate.relations) {
    if (!VALID_RELATION_TYPES.has(rel.relationType)) {
      errors.push({
        field: "relations.relationType",
        code: "INVALID_RELATION_TYPE",
        message: `Relation type '${rel.relationType}' violates CHECK constraint.`,
      });
    }
    if (!VALID_EVIDENCE_TYPES.has(rel.evidenceType)) {
      errors.push({
        field: "relations.evidenceType",
        code: "INVALID_EVIDENCE_TYPE",
        message: `Evidence type '${rel.evidenceType}' violates CHECK constraint.`,
      });
    }
    if (!rel.evidenceSource.trim() || !isValidHttpsUrl(rel.evidenceUrl)) {
      errors.push({
        field: "relations.evidenceUrl",
        code: "INVALID_EVIDENCE_URL",
        message: `Relation '${rel.rawRelationType}' to '${rel.otherExternalId}' must include non-empty evidenceSource and HTTPS evidenceUrl.`,
      });
    }
    if (
      rel.otherProvider === candidate.provider &&
      rel.otherExternalId === candidate.providerExternalId
    ) {
      errors.push({
        field: "relations",
        code: "SELF_RELATION",
        message: `Self-connection detected on ${candidate.provider}:${candidate.providerExternalId}.`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
