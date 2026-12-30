export type PlannedMediaCategory =
  | "anime"
  | "manga"
  | "manhwa"
  | "manhua"
  | "movies"
  | "tv-series"
  | "video-games"
  | "visual-novels"
  | "light-novels"
  | "web-novels"
  | "comics"
  | "graphic-novels"
  | "books"
  | "documentaries"
  | "music"
  | "audiobooks"
  | "podcasts";

/**
 * Supports all 15 planned categories with full autocomplete while allowing
 * future database-driven category slugs without breaking compilation.
 */
export type MediaCategory = PlannedMediaCategory | (string & {});

export type FormatFamily = "moving_image" | "print" | "interactive" | "audio";

export type ArtworkFrameTreatment =
  | "cel"
  | "manga"
  | "cinema"
  | "broadcast"
  | "game"
  | "book"
  | "vinyl"
  | "editorial";

export type ArtworkMotif =
  | "eclipse"
  | "grid"
  | "waves"
  | "prism"
  | "constellation"
  | "monolith"
  | "vinyl"
  | "arch";

export type MediaStatus =
  | "Completed"
  | "Ongoing"
  | "Classic"
  | "New Release"
  | "Hiatus"
  | "Cancelled";

export type CreatorRoleLabel =
  | "Studio"
  | "Director"
  | "Author"
  | "Developer"
  | "Artist"
  | "Composer"
  | "Mangaka"
  | "Showrunner"
  | (string & {});

export type SortOption = "featured" | "rating" | "newest" | "title";

export interface MediaArtworkSpec {
  accentFrom: string;
  accentTo: string;
  glow: string;
  motif: ArtworkMotif;
  editionCode: string;
}

export interface MediaAssetRecord {
  slug: string;
  src: string;
  alt: string;
  credit: string;
  license: string;
  objectPosition?: string;
  widthPx?: number;
  heightPx?: number;
  sourceName?: string;
  sourceUrl?: string;
  storageProvider?: "local_public" | "supabase_storage" | "external_cdn";
  assetRole?: "cover" | "banner" | "plate" | "thumbnail" | "gallery";
}

export interface MediaItem {
  id: string;
  slug: string;
  title: string;
  originalTitle?: string;
  category: MediaCategory;
  year: number;
  rating: number;
  genres: string[];
  creator: string;
  creatorRole: CreatorRoleLabel;
  additionalCredits?: string[];
  durationOrLength: string;
  status: MediaStatus;
  tagline: string;
  synopsis: string;
  editorialNote: string;
  tags: string[];
  featured?: boolean;
  trending?: boolean;
  artwork: MediaArtworkSpec;
  primaryArtwork?: MediaAssetRecord | null;
  audioPreviewUrl?: string;
  rssFeedUrl?: string;
}

export interface WorkCreatorCredit {
  id: string;
  slug: string;
  name: string;
  nativeName?: string;
  role: string;
  isPrimary: boolean;
  billingOrder: number;
}

export interface WorkOrganizationCredit {
  id: string;
  slug: string;
  name: string;
  nativeName?: string;
  orgType: string;
  role: string;
  isPrimary: boolean;
}

export interface CharacterAliasRecord {
  alias: string;
  aliasType: string;
  language?: string;
}

export interface WorkCharacterEntry {
  id: string;
  slug: string;
  canonicalName: string;
  nativeName?: string;
  summary?: string;
  role: string;
  aliases: CharacterAliasRecord[];
}

export interface WorkFranchiseEntry {
  id: string;
  slug: string;
  name: string;
  description?: string;
  entryRole: string;
  orderIndex?: number;
  isPrimary: boolean;
}

export interface WorkUniverseEntry {
  id: string;
  slug: string;
  name: string;
  description?: string;
  continuity: string;
  isPrimary: boolean;
}

export interface WorkLocationEntry {
  id: string;
  slug: string;
  name: string;
  isFictional: boolean;
  description?: string;
  significance: string;
}

export interface ExternalIdentifierRecord {
  id: number;
  provider: string;
  externalId: string;
  externalUrl?: string;
  lastSyncedAt: string;
}

export interface VerifiedConnectionRecord {
  id: string;
  direction: "outgoing" | "incoming";
  relationType: string;
  isBidirectional: boolean;
  explanation?: string;
  evidenceType: string;
  evidenceSource: string;
  evidenceUrl?: string;
  verifiedAt: string;
  work: MediaItem;
}

export interface AiConnectionRecord {
  id: string;
  similarityType: string;
  confidenceScore: number;
  explanation: string;
  evidenceSignals: Record<string, unknown>;
  modelName: string;
  reviewStatus: string;
  generatedAt: string;
  work: MediaItem;
}

export type SharedEntityKind =
  | "franchise"
  | "universe"
  | "character"
  | "creator"
  | "organization";

export interface SharedEntityReason {
  kind: SharedEntityKind;
  entityId: string;
  entitySlug: string;
  entityName: string;
  detail?: string;
}

export interface SharedEntityConnection {
  work: MediaItem;
  reasons: SharedEntityReason[];
}

export interface WorkDetailRecord {
  item: MediaItem;
  artwork: MediaAssetRecord | null;
  gallery: MediaAssetRecord[];
  creators: WorkCreatorCredit[];
  organizations: WorkOrganizationCredit[];
  characters: WorkCharacterEntry[];
  franchises: WorkFranchiseEntry[];
  universes: WorkUniverseEntry[];
  locations: WorkLocationEntry[];
  externalIdentifiers: ExternalIdentifierRecord[];
  verifiedConnections: VerifiedConnectionRecord[];
  aiConnections: AiConnectionRecord[];
}

export type CategoryIconName =
  | "Sparkles"
  | "BookOpenText"
  | "Film"
  | "Tv"
  | "Gamepad2"
  | "BookMarked"
  | "Disc3"
  | "ScrollText"
  | "BookOpen"
  | "Clapperboard"
  | "PanelsTopLeft"
  | "FileText"
  | "Layers"
  | "Headphones"
  | "Radio";

export interface CategoryMeta {
  id: MediaCategory;
  label: string;
  pluralLabel: string;
  shortLabel: string;
  formatFamily: FormatFamily;
  frameTreatment: ArtworkFrameTreatment;
  displayOrder: number;
  isActive: boolean;
  description: string;
  accentClass: string;
  badgeClass: string;
  glowHex: string;
  iconName: CategoryIconName;
}

export interface CuratedCollection {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  curatorNote: string;
  accentHex: string;
  itemSlugs: string[];
}

export interface ResolvedCollection extends CuratedCollection {
  items: MediaItem[];
}
