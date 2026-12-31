import { isAllowedAuthenticArtworkUrl } from "@/lib/artwork-validation";
import { getCategoryPresentation } from "@/lib/category-registry";
import { isSafeHttpUrl } from "@/lib/connection-labels";
import type {
  AiConnectionRecord,
  ArtworkMotif,
  CategoryMeta,
  CreatorRoleLabel,
  ExternalIdentifierRecord,
  MediaArtworkSpec,
  MediaAssetRecord,
  MediaItem,
  MediaStatus,
  ResolvedCollection,
  VerifiedConnectionRecord,
  WorkCharacterEntry,
  WorkCreatorCredit,
  WorkFranchiseEntry,
  WorkLocationEntry,
  WorkOrganizationCredit,
  WorkUniverseEntry,
} from "@/types/media";
import type {
  DbAiConnectionPublicRow,
  DbCollectionRow,
  DbExternalIdentifierPublicRow,
  DbMediaCategoryRow,
  DbVerifiedConnectionRow,
  DbWorkCardRow,
  DbWorkCharacterJoinRow,
  DbWorkCreatorJoinRow,
  DbWorkFranchiseJoinRow,
  DbWorkLocationJoinRow,
  DbWorkMediaAssetJoinRow,
  DbWorkOrganizationJoinRow,
  DbWorkStatus,
  DbWorkUniverseJoinRow,
} from "./database.types";

const ROOM_ACCENT_FALLBACKS = ["#38BDF8", "#F472B6", "#E5B567", "#153EE8"];

const STATUS_MAP: Record<DbWorkStatus, MediaStatus> = {
  completed: "Completed",
  ongoing: "Ongoing",
  classic: "Classic",
  new_release: "New Release",
  hiatus: "Hiatus",
  cancelled: "Cancelled",
};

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

function titleCase(raw: string): string {
  return raw
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function mapDbStatus(status: string | null | undefined): MediaStatus {
  if (status && status in STATUS_MAP) {
    return STATUS_MAP[status as DbWorkStatus];
  }
  return "Completed";
}

export function mapCategoryRow(
  row: Omit<DbMediaCategoryRow, "id"> | DbMediaCategoryRow
): CategoryMeta {
  const presentation = getCategoryPresentation(row.slug);
  return {
    ...presentation,
    id: row.slug,
    label: row.label,
    pluralLabel: row.plural_label,
    shortLabel: row.short_code,
    formatFamily: row.format_family,
    frameTreatment: row.frame_treatment,
    displayOrder: row.display_order,
    isActive: row.is_active,
    description: row.description || presentation.description,
  };
}

export function mapMediaAssetJoinRow(
  slug: string,
  link: DbWorkMediaAssetJoinRow
): MediaAssetRecord | null {
  const asset = link.media_assets;
  if (!asset) return null;
  if (!isAllowedAuthenticArtworkUrl(asset.public_url)) return null;

  return {
    slug,
    src: asset.public_url,
    alt: asset.alt_text ?? "",
    credit: asset.credit_line ?? "",
    license: asset.license_code ?? "",
    objectPosition: asset.object_position || "center",
    widthPx:
      typeof asset.width_px === "number" && asset.width_px > 0
        ? asset.width_px
        : undefined,
    heightPx:
      typeof asset.height_px === "number" && asset.height_px > 0
        ? asset.height_px
        : undefined,
    sourceName: asset.source_name || undefined,
    sourceUrl: asset.source_url ?? undefined,
    storageProvider: asset.storage_provider,
    assetRole: link.asset_role,
  };
}

export function selectPrimaryArtwork(
  slug: string,
  links: DbWorkMediaAssetJoinRow[] | null | undefined
): MediaAssetRecord | null {
  if (!links || links.length === 0) return null;

  const sorted = [...links].sort((a, b) => {
    const aCover = a.asset_role === "cover" ? 0 : 1;
    const bCover = b.asset_role === "cover" ? 0 : 1;
    if (aCover !== bCover) return aCover - bCover;
    const aPrimary = a.is_primary ? 0 : 1;
    const bPrimary = b.is_primary ? 0 : 1;
    if (aPrimary !== bPrimary) return aPrimary - bPrimary;
    return a.display_order - b.display_order;
  });

  for (const link of sorted) {
    const mapped = mapMediaAssetJoinRow(slug, link);
    if (mapped) return mapped;
  }
  return null;
}

export function mapGalleryAssets(
  slug: string,
  links: DbWorkMediaAssetJoinRow[] | null | undefined
): MediaAssetRecord[] {
  if (!links || links.length === 0) return [];
  return [...links]
    .sort((a, b) => a.display_order - b.display_order)
    .map((link) => mapMediaAssetJoinRow(slug, link))
    .filter((asset): asset is MediaAssetRecord => Boolean(asset));
}

function normalizeCreatorRole(rawRole: string, isOrganization: boolean): CreatorRoleLabel {
  const key = rawRole.trim().toLowerCase();
  switch (key) {
    case "studio":
      return "Studio";
    case "director":
      return "Director";
    case "author":
    case "writer":
      return "Author";
    case "developer":
      return "Developer";
    case "artist":
    case "performer":
      return "Artist";
    case "composer":
      return "Composer";
    case "mangaka":
      return "Mangaka";
    case "showrunner":
      return "Showrunner";
    case "publisher":
      return isOrganization ? "Studio" : titleCase(rawRole);
    default:
      return rawRole.trim() ? titleCase(rawRole) : isOrganization ? "Studio" : "Author";
  }
}

export function derivePrimaryCredit(
  workCreators: DbWorkCreatorJoinRow[] | null | undefined,
  workOrganizations: DbWorkOrganizationJoinRow[] | null | undefined
): { creator: string; creatorRole: CreatorRoleLabel } {
  const creators = [...(workCreators ?? [])]
    .filter((entry) => Boolean(entry.creators))
    .sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      return a.billing_order - b.billing_order;
    });

  const orgs = [...(workOrganizations ?? [])]
    .filter((entry) => Boolean(entry.organizations))
    .sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      return 0;
    });

  const primaryCreator = creators.find((entry) => entry.is_primary);
  if (primaryCreator?.creators) {
    return {
      creator: primaryCreator.creators.name,
      creatorRole: normalizeCreatorRole(primaryCreator.role, false),
    };
  }

  const primaryOrg = orgs.find((entry) => entry.is_primary);
  if (primaryOrg?.organizations) {
    return {
      creator: primaryOrg.organizations.name,
      creatorRole: normalizeCreatorRole(
        primaryOrg.role || primaryOrg.organizations.org_type,
        true
      ),
    };
  }

  if (creators[0]?.creators) {
    return {
      creator: creators[0].creators.name,
      creatorRole: normalizeCreatorRole(creators[0].role, false),
    };
  }

  if (orgs[0]?.organizations) {
    return {
      creator: orgs[0].organizations.name,
      creatorRole: normalizeCreatorRole(
        orgs[0].role || orgs[0].organizations.org_type,
        true
      ),
    };
  }

  return { creator: "Unknown", creatorRole: "Author" };
}

function buildArtworkSpec(row: DbWorkCardRow, categorySlug: string): MediaArtworkSpec {
  const presentation = getCategoryPresentation(categorySlug);
  const rawArtwork =
    row.attributes &&
    typeof row.attributes === "object" &&
    row.attributes.artwork &&
    typeof row.attributes.artwork === "object"
      ? (row.attributes.artwork as Record<string, unknown>)
      : null;

  const motifValue =
    typeof rawArtwork?.motif === "string" &&
    VALID_MOTIFS.has(rawArtwork.motif as ArtworkMotif)
      ? (rawArtwork.motif as ArtworkMotif)
      : "arch";

  const fallbackCode =
    row.edition_code ||
    `${presentation.shortLabel} · ${row.slug.slice(0, 3).toUpperCase()}`;

  return {
    accentFrom:
      typeof rawArtwork?.accentFrom === "string"
        ? rawArtwork.accentFrom
        : presentation.glowHex,
    accentTo:
      typeof rawArtwork?.accentTo === "string" ? rawArtwork.accentTo : "#121110",
    glow:
      typeof rawArtwork?.glow === "string" ? rawArtwork.glow : presentation.glowHex,
    motif: motifValue,
    editionCode: fallbackCode,
  };
}

export function mapWorkRow(row: DbWorkCardRow): MediaItem {
  const categorySlug = row.media_categories?.slug ?? "unknown";
  const { creator, creatorRole } = derivePrimaryCredit(
    row.work_creators,
    row.work_organizations
  );

  const genres = (row.work_genres ?? [])
    .map((entry) => entry.genres?.name)
    .filter((name): name is string => Boolean(name));

  const tags = [...(row.work_tags ?? [])]
    .sort((a, b) => b.weight - a.weight)
    .map((entry) => entry.tags?.name)
    .filter((name): name is string => Boolean(name));

  const parsedRating = Number(row.rating_score ?? 0);

  const creditSet = new Set<string>();
  for (const entry of row.work_creators ?? []) {
    const name = entry.creators?.name?.trim();
    if (name && name !== creator) creditSet.add(name);
  }
  for (const entry of row.work_organizations ?? []) {
    const name = entry.organizations?.name?.trim();
    if (name && name !== creator) creditSet.add(name);
  }
  const additionalCredits = creditSet.size > 0 ? Array.from(creditSet) : undefined;

  const attrs =
    row.attributes && typeof row.attributes === "object"
      ? (row.attributes as Record<string, unknown>)
      : null;
  const rawAudio =
    typeof attrs?.audio_preview_url === "string"
      ? attrs.audio_preview_url
      : undefined;
  const rawRss =
    typeof attrs?.rss_feed_url === "string" ? attrs.rss_feed_url : undefined;

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    originalTitle: row.original_title ?? undefined,
    category: categorySlug,
    year: row.release_year ?? 0,
    rating: Number.isFinite(parsedRating) ? parsedRating : 0,
    genres,
    creator,
    creatorRole,
    additionalCredits,
    durationOrLength: row.duration_or_length ?? "",
    status: mapDbStatus(row.status),
    tagline: row.tagline ?? "",
    synopsis: row.synopsis ?? "",
    editorialNote: row.editorial_note ?? "",
    tags,
    featured: row.is_featured,
    trending: row.is_trending,
    artwork: buildArtworkSpec(row, categorySlug),
    primaryArtwork: selectPrimaryArtwork(row.slug, row.work_media_assets),
    audioPreviewUrl: isSafeHttpUrl(rawAudio) ? rawAudio : undefined,
    rssFeedUrl: isSafeHttpUrl(rawRss) ? rawRss : undefined,
  };
}

export function mapCollectionRow(
  row: DbCollectionRow,
  index: number
): ResolvedCollection {
  const items = [...(row.collection_items ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((entry) => (entry.works ? mapWorkRow(entry.works) : null))
    .filter((item): item is MediaItem => Boolean(item));

  return {
    id: row.slug,
    title: row.title,
    subtitle: row.subtitle ?? "",
    description: row.description ?? "",
    curatorNote: row.curator_note ?? "",
    accentHex: ROOM_ACCENT_FALLBACKS[index % ROOM_ACCENT_FALLBACKS.length],
    itemSlugs: items.map((item) => item.slug),
    items,
  };
}

export function mapCreatorCredits(
  links: DbWorkCreatorJoinRow[] | null | undefined
): WorkCreatorCredit[] {
  return [...(links ?? [])]
    .filter((entry): entry is DbWorkCreatorJoinRow & { creators: NonNullable<DbWorkCreatorJoinRow["creators"]> } =>
      Boolean(entry.creators)
    )
    .sort((a, b) => {
      if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
      return a.billing_order - b.billing_order;
    })
    .map((entry) => ({
      id: entry.creators.id,
      slug: entry.creators.slug,
      name: entry.creators.name,
      nativeName: entry.creators.native_name ?? undefined,
      role: entry.role,
      isPrimary: entry.is_primary,
      billingOrder: entry.billing_order,
    }));
}

export function mapOrganizationCredits(
  links: DbWorkOrganizationJoinRow[] | null | undefined
): WorkOrganizationCredit[] {
  return [...(links ?? [])]
    .filter((entry): entry is DbWorkOrganizationJoinRow & { organizations: NonNullable<DbWorkOrganizationJoinRow["organizations"]> } =>
      Boolean(entry.organizations)
    )
    .sort((a, b) => (a.is_primary === b.is_primary ? 0 : a.is_primary ? -1 : 1))
    .map((entry) => ({
      id: entry.organizations.id,
      slug: entry.organizations.slug,
      name: entry.organizations.name,
      nativeName: entry.organizations.native_name ?? undefined,
      orgType: entry.organizations.org_type,
      role: entry.role,
      isPrimary: entry.is_primary,
    }));
}

export function mapCharacterEntries(
  links: DbWorkCharacterJoinRow[] | null | undefined
): WorkCharacterEntry[] {
  return (links ?? [])
    .filter((entry): entry is DbWorkCharacterJoinRow & { characters: NonNullable<DbWorkCharacterJoinRow["characters"]> } =>
      Boolean(entry.characters)
    )
    .map((entry) => ({
      id: entry.characters.id,
      slug: entry.characters.slug,
      canonicalName: entry.characters.canonical_name,
      nativeName: entry.characters.native_name ?? undefined,
      summary: entry.characters.summary ?? undefined,
      role: entry.role,
      aliases: (entry.characters.character_aliases ?? []).map((a) => ({
        alias: a.alias,
        aliasType: a.alias_type,
        language: a.language ?? undefined,
      })),
    }));
}

export function mapFranchiseEntries(
  links: DbWorkFranchiseJoinRow[] | null | undefined
): WorkFranchiseEntry[] {
  return (links ?? [])
    .filter((entry): entry is DbWorkFranchiseJoinRow & { franchises: NonNullable<DbWorkFranchiseJoinRow["franchises"]> } =>
      Boolean(entry.franchises)
    )
    .map((entry) => ({
      id: entry.franchises.id,
      slug: entry.franchises.slug,
      name: entry.franchises.name,
      description: entry.franchises.description ?? undefined,
      entryRole: entry.entry_role,
      orderIndex: entry.order_index ?? undefined,
      isPrimary: entry.is_primary,
    }));
}

export function mapUniverseEntries(
  links: DbWorkUniverseJoinRow[] | null | undefined
): WorkUniverseEntry[] {
  return (links ?? [])
    .filter((entry): entry is DbWorkUniverseJoinRow & { fictional_universes: NonNullable<DbWorkUniverseJoinRow["fictional_universes"]> } =>
      Boolean(entry.fictional_universes)
    )
    .map((entry) => ({
      id: entry.fictional_universes.id,
      slug: entry.fictional_universes.slug,
      name: entry.fictional_universes.name,
      description: entry.fictional_universes.description ?? undefined,
      continuity: entry.continuity,
      isPrimary: entry.is_primary,
    }));
}

export function mapLocationEntries(
  links: DbWorkLocationJoinRow[] | null | undefined
): WorkLocationEntry[] {
  return (links ?? [])
    .filter((entry): entry is DbWorkLocationJoinRow & { locations: NonNullable<DbWorkLocationJoinRow["locations"]> } =>
      Boolean(entry.locations)
    )
    .map((entry) => ({
      id: entry.locations.id,
      slug: entry.locations.slug,
      name: entry.locations.name,
      isFictional: entry.locations.is_fictional,
      description: entry.locations.description ?? undefined,
      significance: entry.significance,
    }));
}

export function mapExternalIdentifierRow(
  row: DbExternalIdentifierPublicRow
): ExternalIdentifierRecord {
  return {
    id: row.id,
    provider: row.provider,
    externalId: row.external_id,
    externalUrl: row.external_url ?? undefined,
    lastSyncedAt: row.last_synced_at,
  };
}

export function mapVerifiedConnectionRow(
  row: DbVerifiedConnectionRow,
  currentWorkId: string
): VerifiedConnectionRecord | null {
  const isOutgoing = row.source_work_id === currentWorkId;
  const linked = isOutgoing ? row.target_work : row.source_work;
  if (!linked) return null;

  return {
    id: row.id,
    direction: isOutgoing ? "outgoing" : "incoming",
    relationType: row.relation_type,
    isBidirectional: row.is_bidirectional,
    explanation: row.explanation ?? undefined,
    evidenceType: row.evidence_type,
    evidenceSource: row.evidence_source,
    evidenceUrl: row.evidence_url ?? undefined,
    verifiedAt: row.verified_at,
    work: mapWorkRow(linked),
  };
}

export function mapAiConnectionRow(
  row: DbAiConnectionPublicRow,
  currentWorkId: string
): AiConnectionRecord | null {
  const isOutgoing = row.source_work_id === currentWorkId;
  const linked = isOutgoing ? row.target_work : row.source_work;
  if (!linked) return null;

  const confidence = Number(row.confidence_score);
  return {
    id: row.id,
    similarityType: row.similarity_type,
    confidenceScore: Number.isFinite(confidence) ? confidence : 0,
    explanation: row.explanation,
    evidenceSignals:
      row.evidence_signals && typeof row.evidence_signals === "object"
        ? row.evidence_signals
        : {},
    modelName: row.model_name,
    reviewStatus: row.review_status,
    generatedAt: row.generated_at,
    work: mapWorkRow(linked),
  };
}

/**
 * Strips PostgREST filter syntax characters from user search input so
 * free-text queries cannot alter query structure.
 */
export function sanitizePostgrestSearch(input: string): string {
  return input
    .replace(/[,()*\\"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
