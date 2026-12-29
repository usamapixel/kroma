/**
 * AniList GraphQL adapter (free public read API, no API key required).
 *
 * Covers 5 of KROMA's 15 planned categories:
 *   anime, manga, manhwa, manhua, light-novels.
 */

import { createHash } from "node:crypto";
import https from "node:https";
import { normalizeTitleKey } from "../dedup";
import type {
  AniListCategorySlug,
  ArtworkMotif,
  DbCharacterRole,
  DbWorkStatus,
  DeferredSequelEntry,
  DiscoverySortMode,
  NormalizedCharacter,
  NormalizedCharacterAlias,
  NormalizedCreatorCredit,
  NormalizedExternalId,
  NormalizedGenre,
  NormalizedOrganizationCredit,
  NormalizedVerifiedRelation,
  NormalizedWorkCandidate,
  RawProviderPageResult,
} from "../types";

export interface AniListDate {
  year: number | null;
  month: number | null;
  day: number | null;
}

export interface AniListMediaNode {
  id: number;
  idMal: number | null;
  siteUrl: string | null;
  type: "ANIME" | "MANGA";
  format: string | null;
  status: string | null;
  countryOfOrigin: string | null;
  episodes: number | null;
  duration: number | null;
  chapters: number | null;
  volumes: number | null;
  averageScore: number | null;
  popularity: number | null;
  startDate: AniListDate | null;
  endDate: AniListDate | null;
  title: {
    romaji: string | null;
    english: string | null;
    native: string | null;
  };
  description: string | null;
  genres: string[];
  studios: {
    nodes: Array<{
      id: number;
      name: string;
      isAnimationStudio: boolean;
      siteUrl: string | null;
    }>;
  };
  staff: {
    edges: Array<{
      role: string;
      node: {
        id: number;
        name: { full: string | null; native: string | null };
        country?: string | null;
        siteUrl: string | null;
      };
    }>;
  };
  characters: {
    edges: Array<{
      role: string;
      node: {
        id: number;
        name: {
          full: string | null;
          native: string | null;
          alternative: string[];
        };
        description: string | null;
        siteUrl: string | null;
      };
    }>;
  };
  relations: {
    edges: Array<{
      relationType: string;
      node: {
        id: number;
        type: "ANIME" | "MANGA";
        format: string | null;
        episodes?: number | null;
        chapters?: number | null;
        volumes?: number | null;
        startDate?: AniListDate | null;
        title: { romaji: string | null; english: string | null };
        siteUrl: string | null;
      };
    }>;
  };
}

interface AniListGraphQLResponse {
  data?: {
    Page?: {
      pageInfo: {
        currentPage: number;
        hasNextPage: boolean;
        perPage: number;
        total: number | null;
      };
      media: AniListMediaNode[];
    };
  };
  errors?: Array<{ message: string; status?: number }>;
}

const ANILIST_QUERY = `
query (
  $type: MediaType,
  $countryOfOrigin: CountryCode,
  $formatIn: [MediaFormat],
  $sort: [MediaSort],
  $minScore: Int,
  $page: Int,
  $perPage: Int
) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { currentPage hasNextPage perPage total }
    media(
      type: $type,
      countryOfOrigin: $countryOfOrigin,
      format_in: $formatIn,
      sort: $sort,
      averageScore_greater: $minScore,
      isAdult: false
    ) {
      id
      idMal
      siteUrl
      type
      format
      status
      countryOfOrigin
      episodes
      duration
      chapters
      volumes
      averageScore
      popularity
      startDate { year month day }
      endDate { year month day }
      title { romaji english native }
      description(asHtml: false)
      genres
      studios(isMain: true) {
        nodes { id name isAnimationStudio siteUrl }
      }
      staff(sort: [RELEVANCE, ID], perPage: 8) {
        edges {
          role
          node { id name { full native } siteUrl }
        }
      }
      characters(role: MAIN, sort: [FAVOURITES_DESC, ID], perPage: 5) {
        edges {
          role
          node { id name { full native alternative } description(asHtml: false) siteUrl }
        }
      }
      relations {
        edges {
          relationType(version: 2)
          node {
            id
            type
            format
            episodes
            chapters
            volumes
            startDate { year }
            title { romaji english }
            siteUrl
          }
        }
      }
    }
  }
}`;

const ipv4Agent = new https.Agent({ keepAlive: true, family: 4 });

const CATEGORY_FILTERS: Record<
  AniListCategorySlug,
  { type: "ANIME" | "MANGA"; countryOfOrigin?: string; formatIn: string[] }
> = {
  anime: {
    type: "ANIME",
    formatIn: ["TV", "MOVIE", "OVA", "ONA", "TV_SHORT"],
  },
  manga: {
    type: "MANGA",
    countryOfOrigin: "JP",
    formatIn: ["MANGA", "ONE_SHOT"],
  },
  manhwa: {
    type: "MANGA",
    countryOfOrigin: "KR",
    formatIn: ["MANGA", "ONE_SHOT"],
  },
  manhua: {
    type: "MANGA",
    countryOfOrigin: "CN",
    formatIn: ["MANGA", "ONE_SHOT"],
  },
  "light-novels": {
    type: "MANGA",
    formatIn: ["NOVEL"],
  },
};

const COUNTRY_LANGUAGE: Record<string, string> = {
  JP: "ja",
  KR: "ko",
  CN: "zh",
  TW: "zh",
};

const CATEGORY_PALETTES: Record<
  AniListCategorySlug,
  { accentFrom: string; accentTo: string; glow: string; motifs: ArtworkMotif[] }
> = {
  anime: {
    accentFrom: "#7F1D1D",
    accentTo: "#0B1120",
    glow: "#FCA5A5",
    motifs: ["constellation", "arch", "prism", "waves"],
  },
  manga: {
    accentFrom: "#27272A",
    accentTo: "#09090B",
    glow: "#E4E4E7",
    motifs: ["grid", "monolith", "arch", "eclipse"],
  },
  manhwa: {
    accentFrom: "#1E3A8A",
    accentTo: "#09090B",
    glow: "#93C5FD",
    motifs: ["prism", "grid", "waves", "arch"],
  },
  manhua: {
    accentFrom: "#14532D",
    accentTo: "#09090B",
    glow: "#86EFAC",
    motifs: ["waves", "arch", "eclipse", "monolith"],
  },
  "light-novels": {
    accentFrom: "#78350F",
    accentTo: "#0C0A09",
    glow: "#FDE68A",
    motifs: ["constellation", "eclipse", "monolith", "arch"],
  },
};

const SORT_MODE_MAP: Record<DiscoverySortMode, string[]> = {
  curated: ["POPULARITY_DESC", "SCORE_DESC", "ID"],
  popularity: ["POPULARITY_DESC", "ID"],
  score: ["SCORE_DESC", "POPULARITY_DESC", "ID"],
};

const SEASON_MARKER_RE =
  /\b(season\s*[2-9]\d*|part\s*[2-9]\d*|final\s+season|the\s+final|2nd\s+season|3rd\s+season|4th\s+season|cour\s*[2-9]|episode\s+[2-9]|second\s+season|third\s+season)\b/i;

const CJK_RE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

const HONORIFIC_RE =
  /-(chan|kun|san|sama|senpai|sensei|dono|tan|pyon|chin|cchi|ya|yan)\b|\b(heichou|heishichou|taichou)\b|(ちゃん|くん|さん|さま|先輩|先生)$|^(?:o|ko)-[a-z]{3,}$/i;

const JOKE_OR_QUESTIONABLE_ALIAS_RE =
  /\b(bastard|idiot|stupid|dumb|fool|moron|freak|pervert|ero|ugly|fat|baldy|bald|eyebrows|half-and-half|yarou|baka|aho)\b|\b(urchin|moss|marimo|curly|potato|block|egg|melon|pinecone)\s+head\b|\bhead$|野郎/i;

const FORM_OF_ADDRESS_RE = /^(young|old|little|big|kid|boy|girl)\s+/i;

const DIMINUTIVE_SUFFIX_RE =
  /(kichi|chan|kun|rin|ko|cchi|tan|pyon|yan|ya|suke|zo|bo)$/i;

const EPITHET_MARKER_RE =
  /\bno\b|\b(?:straw\s+hat|black\s+leg|cat\s+burglar|pirate\s+hunter|demon\s+child|symbol\s+of)\b/i;

const TITLE_ALIAS_RE =
  /^the\s+(?:[a-z]+\s+of\s+.+|archivist|magician|alchemist|slayer|hunter|doctor|professor|captain|general|emperor|empress|king|queen|witch|saint|hero|phantom|demon|commander|knight|lord|lady)\b|\b(witch|king|queen|prince|princess|lord|lady|knight|captain|general|president|doctor|professor|saint|slayer|hunter|alchemist|demon|yaksha|phantom|hero|emperor|empress|commander)\b/i;

const NAMED_HTML_ENTITIES: Record<string, string> = {
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  apos: "'",
  quot: '"',
  lt: "<",
  gt: ">",
  nbsp: " ",
  times: "×",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  aacute: "á",
  ouml: "ö",
  uuml: "ü",
  auml: "ä",
  ntilde: "ñ",
  ccedil: "ç",
};

export function decodeHtmlEntities(raw: string): string {
  if (!raw || !raw.includes("&")) return raw;
  return raw
    .replace(/&#(\d+);/g, (match, dec) => {
      const cp = Number.parseInt(dec, 10);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (match, hex) => {
      const cp = Number.parseInt(hex, 16);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
    })
    .replace(/&([a-zA-Z]+);/g, (match, name) => {
      const lower = name.toLowerCase();
      if (lower === "amp") return match;
      return NAMED_HTML_ENTITIES[lower] ?? match;
    })
    .replace(/&amp;/gi, "&");
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function isRomanizationVariant(aliasKey: string, canonicalKey: string): boolean {
  if (!aliasKey || !canonicalKey || CJK_RE.test(aliasKey)) return false;
  const aliasTokens = aliasKey.split(/\s+/).filter(Boolean);
  const canonTokens = canonicalKey.split(/\s+/).filter(Boolean);
  const sortedAlias = [...aliasTokens].sort().join(" ");
  const sortedCanon = [...canonTokens].sort().join(" ");
  const maxLen = Math.max(sortedAlias.length, sortedCanon.length);
  if (maxLen < 4) return false;
  const dist = levenshteinDistance(sortedAlias, sortedCanon);
  const ratio = 1 - dist / maxLen;
  if (dist <= 2 && ratio >= 0.72) return true;
  const canonSet = new Set(canonTokens);
  const sharedExact = aliasTokens.some((tok) => tok.length >= 3 && canonSet.has(tok));
  return ratio >= 0.72 && sharedExact;
}

function isDiminutiveOrClipping(
  cleaned: string,
  aliasKey: string,
  singleTokens: Set<string>
): boolean {
  if (CJK_RE.test(cleaned) || aliasKey.includes(" ")) return false;
  for (const tok of singleTokens) {
    if (aliasKey.length <= 5 && tok.startsWith(aliasKey) && aliasKey !== tok) {
      return true;
    }
    if (
      tok.length === 4 &&
      aliasKey.length === 4 &&
      aliasKey !== tok &&
      aliasKey.slice(0, 3) === tok.slice(0, 3)
    ) {
      return true;
    }
    if (DIMINUTIVE_SUFFIX_RE.test(aliasKey)) {
      if (tok.length >= 4 && aliasKey.startsWith(tok.slice(0, 3)) && aliasKey !== tok) {
        return true;
      }
      if (tok.length >= 4 && aliasKey.includes(tok.slice(1))) {
        return true;
      }
      if (
        /(cchan|chan|kun)$/.test(aliasKey) &&
        tok.length >= 4 &&
        aliasKey.length <= 8 &&
        aliasKey.startsWith(tok.slice(0, 2))
      ) {
        return true;
      }
    }
  }
  return false;
}

function normalizeAliasKey(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/[^a-zA-Z0-9\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+/g, " ")
    .trim()
    .toLowerCase();
}

export interface ClassifiedAliasResult {
  accepted: NormalizedCharacterAlias[];
  flagged: Array<{ alias: string; reason: string }>;
}

export function classifyCharacterAliases(
  canonicalName: string,
  nativeName: string | null,
  rawAliases: string[],
  maxAliases = 3
): ClassifiedAliasResult {
  const canonicalKey = normalizeAliasKey(decodeHtmlEntities(canonicalName));
  const baseKeys = new Set<string>();
  const singleTokens = new Set<string>();
  for (const base of [canonicalName, nativeName ?? ""]) {
    const key = normalizeAliasKey(decodeHtmlEntities(base));
    if (!key) continue;
    baseKeys.add(key);
    for (const tok of key.split(/\s+/)) {
      if (tok.length >= 2) singleTokens.add(tok);
    }
  }

  // Split bilingual parenthetical forms like "Hououin Kyouma (鳳凰院凶真)"
  // so legitimate native scripts are preserved under aliasType = "native".
  const expanded: Array<{ alias: string; fromBilingualGloss: boolean }> = [];
  for (const raw of rawAliases) {
    if (!raw) continue;
    const normalized = decodeHtmlEntities(raw)
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, " ")
      .trim();
    const glossMatch = normalized.match(
      /^(.*?)\s*\(([^)]*[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af][^)]*)\)\s*$/
    );
    if (glossMatch) {
      if (glossMatch[1]?.trim()) {
        expanded.push({ alias: glossMatch[1].trim(), fromBilingualGloss: true });
      }
      if (glossMatch[2]?.trim()) {
        expanded.push({ alias: glossMatch[2].trim(), fromBilingualGloss: true });
      }
    } else if (normalized) {
      expanded.push({ alias: normalized, fromBilingualGloss: false });
    }
  }

  const seen = new Set<string>();
  const candidates: Array<NormalizedCharacterAlias & { score: number }> = [];
  const flagged: Array<{ alias: string; reason: string }> = [];

  for (const { alias: cleaned, fromBilingualGloss } of expanded) {
    const key = normalizeAliasKey(cleaned);
    if (!key) continue;
    // Always skip exact/normalized duplicates of canonicalName, nativeName, or seen aliases
    if (baseKeys.has(key) || seen.has(key)) continue;
    seen.add(key);

    if (cleaned.length < 3 || cleaned.length > 40) {
      flagged.push({ alias: cleaned, reason: "too_short_or_long" });
      continue;
    }
    if (/[\d#!?~*@"]/.test(cleaned)) {
      flagged.push({ alias: cleaned, reason: "code_or_symbol_noise" });
      continue;
    }
    if (/\b(mr|mrs|ms|dr)\./i.test(cleaned) || /[A-Za-z]\.[A-Za-z]/.test(cleaned)) {
      flagged.push({ alias: cleaned, reason: "abbreviation_or_handle" });
      continue;
    }
    if (/[a-z][A-Z]/.test(cleaned) || /^[A-Z]{2}[a-z]/.test(cleaned)) {
      flagged.push({ alias: cleaned, reason: "abbreviation_or_handle" });
      continue;
    }
    if (HONORIFIC_RE.test(cleaned)) {
      flagged.push({ alias: cleaned, reason: "honorific_nickname" });
      continue;
    }
    if (JOKE_OR_QUESTIONABLE_ALIAS_RE.test(cleaned)) {
      flagged.push({ alias: cleaned, reason: "questionable_or_joke_nickname" });
      continue;
    }
    if (FORM_OF_ADDRESS_RE.test(cleaned)) {
      flagged.push({ alias: cleaned, reason: "form_of_address" });
      continue;
    }
    if (singleTokens.has(key)) {
      flagged.push({ alias: cleaned, reason: "partial_canonical_token" });
      continue;
    }
    if (isDiminutiveOrClipping(cleaned, key, singleTokens)) {
      flagged.push({ alias: cleaned, reason: "diminutive_or_clipping" });
      continue;
    }

    const hasCjk = CJK_RE.test(cleaned);
    const wordCount = cleaned.split(/\s+/).length;
    const isTitle = !hasCjk && wordCount >= 2 && TITLE_ALIAS_RE.test(cleaned);
    const isRomanization = !hasCjk && !isTitle && isRomanizationVariant(key, canonicalKey);
    const keyTokens = key.split(/\s+/).filter(Boolean);
    const hasEpithetWithName =
      !hasCjk &&
      keyTokens.length >= 3 &&
      EPITHET_MARKER_RE.test(cleaned) &&
      keyTokens.some((tok) => tok.length >= 4 && singleTokens.has(tok));

    let aliasType: NormalizedCharacterAlias["aliasType"] | null = null;
    if (hasCjk) {
      aliasType = "native";
    } else if (isTitle) {
      aliasType = "title";
    } else if (isRomanization) {
      aliasType = "romanization";
    } else if (fromBilingualGloss || hasEpithetWithName) {
      aliasType = "alternate";
    }

    if (!aliasType) {
      flagged.push({
        alias: cleaned,
        reason: "unverified_alternate_for_editorial_review",
      });
      continue;
    }

    // Rank recognized titles, romanizations & multi-word alternates above shorter aliases
    const score =
      (aliasType === "title" ? 4 : 0) +
      (aliasType === "romanization" ? 3 : 0) +
      (wordCount >= 2 ? 2 : 0) +
      (hasCjk ? 1 : 0);
    candidates.push({ alias: cleaned, aliasType, language: null, score });
  }

  candidates.sort((a, b) => b.score - a.score || a.alias.localeCompare(b.alias));
  const accepted = candidates
    .slice(0, maxAliases)
    .map(({ alias, aliasType, language }) => ({ alias, aliasType, language }));
  for (const extra of candidates.slice(maxAliases)) {
    flagged.push({
      alias: extra.alias,
      reason: "exceeds_per_character_cap_for_editorial_review",
    });
  }

  return { accepted, flagged };
}

export function filterCharacterAliases(
  canonicalName: string,
  nativeName: string | null,
  rawAliases: string[],
  maxAliases = 3
): NormalizedCharacterAlias[] {
  return classifyCharacterAliases(canonicalName, nativeName, rawAliases, maxAliases)
    .accepted;
}

const AUXILIARY_ANIME_FORMATS = new Set([
  "OVA",
  "SPECIAL",
  "TV_SHORT",
  "MUSIC",
]);

const PROLOGUE_TITLE_RE = /\b(0|zero|pilot|prologue)\b/i;

export function isSubstantivePrequel(
  work: Pick<AniListMediaNode, "type" | "format" | "startDate">,
  prequelNode: AniListMediaNode["relations"]["edges"][number]["node"]
): boolean {
  // Cross-medium prequels (e.g., light novel prequel to a manga) do not make the root a sequel.
  if (!prequelNode?.id || prequelNode.type !== work.type) return false;

  // Retroactive prequels released AFTER the original work (e.g., JJK 0 Movie 2021, No Regrets 2014)
  // never demote the original release.
  const workYear = work.startDate?.year ?? null;
  const preqYear = prequelNode.startDate?.year ?? null;
  if (workYear !== null && preqYear !== null && preqYear > workYear) {
    return false;
  }

  const preqTitle = [
    prequelNode.title?.english ?? "",
    prequelNode.title?.romaji ?? "",
  ].join(" ");

  if (work.type === "ANIME") {
    const fmt = prequelNode.format ?? "";
    if (AUXILIARY_ANIME_FORMATS.has(fmt)) return false;
    if (fmt === "ONA" && prequelNode.episodes !== null && prequelNode.episodes !== undefined && prequelNode.episodes < 6) {
      return false;
    }
    if (fmt === "TV" && prequelNode.episodes !== null && prequelNode.episodes !== undefined && prequelNode.episodes < 6) {
      return false;
    }
    // A standalone Movie 0 / prologue film does not make a root TV series a sequel installment.
    if (fmt === "MOVIE" && work.format !== "MOVIE") return false;
    if (fmt === "MOVIE" && PROLOGUE_TITLE_RE.test(preqTitle)) return false;
    return true;
  }

  // MANGA / NOVEL: require full serialized manga prequel (not ONE_SHOT, NOVEL, or Volume 0 pilot)
  if (prequelNode.format !== "MANGA") return false;
  if (
    prequelNode.chapters !== null &&
    prequelNode.chapters !== undefined &&
    prequelNode.chapters < 6
  ) {
    return false;
  }
  if (
    prequelNode.volumes !== null &&
    prequelNode.volumes !== undefined &&
    prequelNode.volumes < 2
  ) {
    return false;
  }
  if (
    PROLOGUE_TITLE_RE.test(preqTitle) &&
    prequelNode.volumes !== null &&
    prequelNode.volumes !== undefined &&
    prequelNode.volumes <= 1
  ) {
    return false;
  }
  return true;
}

export function detectSequelInstallment(node: AniListMediaNode): {
  hasSameTypePrequel: boolean;
  hasSeasonMarker: boolean;
  prequelExternalIds: string[];
} {
  const titleText = [node.title.english ?? "", node.title.romaji ?? ""].join(" ");
  const hasSeasonMarker = SEASON_MARKER_RE.test(titleText);
  const prequelExternalIds: string[] = [];
  for (const edge of node.relations?.edges ?? []) {
    if (edge.relationType === "PREQUEL" && isSubstantivePrequel(node, edge.node)) {
      prequelExternalIds.push(String(edge.node.id));
    }
  }
  return {
    hasSameTypePrequel: prequelExternalIds.length > 0,
    hasSeasonMarker,
    prequelExternalIds,
  };
}

function isCandidateAlreadyIndexed(
  cand: NormalizedWorkCandidate,
  existingAniListIds: Set<string>,
  existingSlugsByCategory: Set<string>,
  existingTitleKeysByCategory: Set<string>
): boolean {
  if (existingAniListIds.has(cand.providerExternalId)) return true;
  if (existingSlugsByCategory.has(`${cand.categorySlug}::${cand.slug}`)) return true;
  const titleKey = normalizeTitleKey(cand.title);
  if (titleKey && existingTitleKeysByCategory.has(`${cand.categorySlug}::${titleKey}`)) {
    return true;
  }
  return false;
}

export function selectCuratedCandidates(params: {
  candidates: NormalizedWorkCandidate[];
  limit: number;
  includeSequels: boolean;
  existingAniListIds: Set<string>;
  existingSlugsByCategory?: Set<string>;
  existingTitleKeysByCategory?: Set<string>;
}): { selected: NormalizedWorkCandidate[]; deferredSequels: DeferredSequelEntry[] } {
  const {
    candidates,
    limit,
    includeSequels,
    existingAniListIds,
    existingSlugsByCategory = new Set<string>(),
    existingTitleKeysByCategory = new Set<string>(),
  } = params;
  if (includeSequels) {
    return { selected: candidates.slice(0, limit), deferredSequels: [] };
  }

  const alreadyIndexed: NormalizedWorkCandidate[] = [];
  const preferred: NormalizedWorkCandidate[] = [];
  const deferred: NormalizedWorkCandidate[] = [];

  for (const cand of candidates) {
    if (
      isCandidateAlreadyIndexed(
        cand,
        existingAniListIds,
        existingSlugsByCategory,
        existingTitleKeysByCategory
      )
    ) {
      alreadyIndexed.push(cand);
      continue;
    }

    const prequelInCatalog = cand.prequelExternalIds.some((id) =>
      existingAniListIds.has(id)
    );
    const isDeferredSequel =
      cand.hasSeasonMarker || (cand.isSequelInstallment && !prequelInCatalog);
    if (isDeferredSequel) {
      deferred.push(cand);
    } else {
      preferred.push(cand);
    }
  }

  const newSelected = preferred.slice(0, limit);
  const backfillCount = Math.max(0, limit - newSelected.length);
  if (backfillCount > 0) {
    newSelected.push(...deferred.slice(0, backfillCount));
  }

  const deferredSequels: DeferredSequelEntry[] = deferred
    .slice(backfillCount)
    .map((cand) => ({
      providerExternalId: cand.providerExternalId,
      title: cand.title,
      releaseYear: cand.releaseYear,
      reason: cand.hasSeasonMarker
        ? "Later season/part installment deferred in curated mode to prefer standalone works and franchise entry points."
        : `Sequel installment whose prequel (${cand.prequelExternalIds.join(", ")}) is not yet indexed in KROMA.`,
    }));

  // Keep encountered already-indexed works so dedup reports duplicates & links cross-relations
  // without consuming slots reserved for genuinely new candidates.
  return { selected: [...alreadyIndexed, ...newSelected], deferredSequels };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function slugifyAscii(input: string): string {
  const cleaned = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return cleaned || "entry";
}

const COMMON_ABBREVIATIONS_RE =
  /\b(?:mr|mrs|ms|dr|prof|st|jr|sr|vs|no|vol|ch|inc|ltd|co|etc|e\.g|i\.e)\.$/i;

export function splitSentences(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch !== "." && ch !== "!" && ch !== "?") continue;

    // Advance across consecutive sentence punctuation (e.g. "...", "?!", closing quotes/parens)
    let endPunct = i;
    while (
      endPunct + 1 < trimmed.length &&
      /[.!?…"”’')\]"]/.test(trimmed[endPunct + 1])
    ) {
      endPunct++;
    }

    const nextIdx = endPunct + 1;
    if (nextIdx >= trimmed.length) {
      break;
    }
    if (!/\s/.test(trimmed[nextIdx])) {
      i = endPunct;
      continue;
    }

    let afterSpace = nextIdx;
    while (afterSpace < trimmed.length && /\s/.test(trimmed[afterSpace])) {
      afterSpace++;
    }
    const nextChar = trimmed[afterSpace] ?? "";
    const beforePunct = trimmed.slice(start, i + 1);
    const isEllipsis = ch === "." && (trimmed[i + 1] === "." || trimmed[i - 1] === ".");

    // Do not break mid-sentence ellipses followed by lowercase text
    if (isEllipsis && /^[a-z]/.test(nextChar)) {
      i = endPunct;
      continue;
    }

    // Do not break on abbreviations, single-letter initials, or dotted acronyms
    if (ch === "." && !isEllipsis) {
      const isSingleInitial = /(?:^|\s)[A-Z]\.$/.test(beforePunct);
      const isDottedAcronym = /(?:^|\s)(?:[A-Za-z]\.){2,}$/.test(beforePunct);
      const isCommonAbbr = COMMON_ABBREVIATIONS_RE.test(beforePunct);
      if (isSingleInitial || isDottedAcronym || isCommonAbbr) {
        i = endPunct;
        continue;
      }
    }

    const piece = trimmed.slice(start, nextIdx).trim();
    if (piece) sentences.push(piece);
    start = afterSpace;
    i = afterSpace - 1;
  }

  const tail = trimmed.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences;
}

function cleanText(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const text = decodeHtmlEntities(
    raw
      .replace(/~!([\s\S]*?)!~/g, "") // strip AniList spoiler blocks
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/?(i|b|em|strong|p|a|span|h\d)[^>]*>/gi, "")
  )
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();
  return text || null;
}

export function cleanCharacterSummary(
  raw: string | null | undefined,
  maxLength = 320
): string | null {
  if (!raw) return null;

  let text = decodeHtmlEntities(raw)
    .replace(/~!([\s\S]*?)!~/g, "") // strip AniList spoiler blocks
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/?[a-zA-Z][^>]*>/g, "")
    .replace(/\b(?:img\d*|webm|youtube)\([^)]*\)/gi, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/)[^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\(https?:[^\s)]*/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/~~~([\s\S]*?)~~~/g, "$1")
    .replace(/~~([^~\n]+)~~/g, "$1")
    .replace(/__([^_\n]+)__/g, "$1")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s.,!?;:)])/g, "$1$2")
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s.,!?;:)])/g, "$1$2");

  const cleanedLines: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine
      .replace(/^\s*#+\s*/, "")
      .replace(/^\s*>\s*/, "")
      .replace(/__|(\*\*)/g, "")
      .replace(/\s+/g, " ")
      .replace(/\s+([.,!?;:])/g, "$1")
      .replace(/\s*[&/,|-]+\s*$/, "")
      .trim();

    if (!line) continue;
    if (/^[-*•—–]+$/.test(line)) continue;
    if (/^[A-Za-z][A-Za-z0-9\s/'-]{0,32}:\s*$/.test(line)) continue;
    // Strip empty header prefixes left when spoilers sat inline (e.g., "Devil Fruit: Bounty: ...")
    line = line.replace(/\b[A-Za-z][A-Za-z0-9\s/'-]{0,24}:\s*(?=[A-Z][A-Za-z0-9\s/'-]{0,24}:)/g, "").trim();
    if (!line || /^[A-Za-z][A-Za-z0-9\s/'-]{0,32}:\s*$/.test(line)) continue;

    if (!/[.!?…"']$/.test(line)) {
      line = `${line}.`;
    }
    cleanedLines.push(line);
  }

  text = cleanedLines
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();

  if (!text) return null;
  if (text.length <= maxLength) return text;

  const sentences = splitSentences(text);
  let acc = "";
  for (const sentence of sentences) {
    const candidate = acc ? `${acc} ${sentence}` : sentence;
    if (candidate.length <= maxLength) {
      acc = candidate;
    } else {
      break;
    }
  }

  if (acc.length >= 60) {
    return acc;
  }

  const trimmed = text
    .slice(0, Math.max(1, maxLength - 1))
    .replace(/\s+\S*$/, "")
    .replace(/[,;:\-(&/]+$/, "")
    .trim();
  return trimmed ? `${trimmed}…` : `${text.slice(0, Math.max(1, maxLength - 1))}…`;
}

export function deriveTagline(
  synopsis: string | null,
  maxLength = 200
): string | null {
  if (!synopsis) return null;
  const sentences = splitSentences(synopsis);
  if (sentences.length === 0) return null;

  let selected = sentences[0];
  if (selected.length < 45 && sentences[1]) {
    const combined = `${selected} ${sentences[1]}`;
    if (combined.length <= maxLength) {
      selected = combined;
    }
  }

  if (selected.length <= maxLength) return selected;

  const trimmed = selected
    .slice(0, Math.max(1, maxLength - 1))
    .replace(/\s+\S*$/, "")
    .replace(/[,;:\-(&/…]+$/, "")
    .trim();
  return trimmed ? `${trimmed}…` : `${selected.slice(0, Math.max(1, maxLength - 1))}…`;
}

function toIsoDate(d: AniListDate | null): string | null {
  if (!d?.year || !d?.month || !d?.day) return null;
  const y = String(d.year).padStart(4, "0");
  const m = String(d.month).padStart(2, "0");
  const day = String(d.day).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function mapStatus(raw: string | null, releaseYear: number | null): DbWorkStatus {
  switch (raw) {
    case "RELEASING":
      return "ongoing";
    case "HIATUS":
      return "hiatus";
    case "CANCELLED":
      return "cancelled";
    case "NOT_YET_RELEASED":
      return "new_release";
    case "FINISHED":
    default:
      if (releaseYear !== null && releaseYear < 2000) return "classic";
      return "completed";
  }
}

function formatDuration(node: AniListMediaNode): string | null {
  if (node.type === "ANIME") {
    if (node.format === "MOVIE" && node.duration) return `${node.duration} min`;
    if (node.episodes && node.episodes > 1) return `${node.episodes} Episodes`;
    if (node.episodes === 1 && node.duration) return `${node.duration} min`;
    if (node.episodes === 1) return "1 Episode";
    return null;
  }
  if (node.volumes && node.volumes > 0) {
    return node.volumes === 1 ? "1 Volume" : `${node.volumes} Volumes`;
  }
  if (node.chapters && node.chapters > 0) {
    return node.chapters === 1 ? "1 Chapter" : `${node.chapters} Chapters`;
  }
  return node.format === "ONE_SHOT" ? "One-Shot" : null;
}

function mapStaffRole(
  rawRole: string,
  mediaType: "ANIME" | "MANGA"
): string | null {
  const norm = rawRole.toLowerCase().trim();
  if (norm === "director" || norm === "chief director") return "director";
  if (norm.includes("original creator")) return "original_creator";
  if (norm.includes("original story")) return "original_creator";
  if (norm === "story & art") return mediaType === "MANGA" ? "mangaka" : "original_creator";
  if (norm === "story") return mediaType === "MANGA" ? "mangaka" : "writer";
  if (norm === "art") return mediaType === "MANGA" ? "illustrator" : "illustrator";
  if (norm === "music") return "composer";
  return null;
}

function makeHttpsSiteUrl(
  fallbackPath: string,
  siteUrl: string | null | undefined
): string {
  if (siteUrl && /^https:\/\//i.test(siteUrl)) return siteUrl;
  return `https://anilist.co/${fallbackPath}`;
}

function computeSortTitle(title: string): string {
  const trimmed = title.trim();
  const match = trimmed.match(/^(The|An|A)\s+(.+)$/i);
  if (match) return `${match[2]}, ${match[1]}`;
  return trimmed;
}

export function mapAniListRelationsDetailed(node: AniListMediaNode): {
  relations: NormalizedVerifiedRelation[];
  ambiguous: Array<{
    fromProviderId: string;
    fromTitle: string;
    otherProvider: "anilist";
    otherExternalId: string;
    otherTitle: string;
    rawRelationType: string;
    reason: string;
  }>;
} {
  const out: NormalizedVerifiedRelation[] = [];
  const ambiguous: Array<{
    fromProviderId: string;
    fromTitle: string;
    otherProvider: "anilist";
    otherExternalId: string;
    otherTitle: string;
    rawRelationType: string;
    reason: string;
  }> = [];
  const sourceUrl = makeHttpsSiteUrl(
    `${node.type.toLowerCase()}/${node.id}`,
    node.siteUrl
  );
  const thisTitle =
    node.title?.english?.trim() || node.title?.romaji?.trim() || `AniList #${node.id}`;
  const thisYear = node.startDate?.year ?? null;

  for (const edge of node.relations?.edges ?? []) {
    const rawRt = edge.relationType;
    const other = edge.node;
    if (!other?.id) continue;

    const otherTitle =
      other.title?.english?.trim() || other.title?.romaji?.trim() || `AniList #${other.id}`;
    const otherYear = other.startDate?.year ?? null;

    let direction: "source_is_this" | "target_is_this";
    let relationType: NormalizedVerifiedRelation["relationType"];
    let isBidirectional = false;
    let explanation: string;

    switch (rawRt) {
      case "SOURCE":
        direction = "source_is_this";
        relationType = "adaptation_of";
        explanation = `AniList lists ${otherTitle} (${other.type.toLowerCase()} #${other.id}) as the direct source work for this entry.`;
        break;
      case "ADAPTATION":
        direction = "target_is_this";
        relationType = "adaptation_of";
        explanation = `AniList lists ${otherTitle} (${other.type.toLowerCase()} #${other.id}) as an official adaptation of this source work.`;
        break;
      case "PREQUEL":
        if (thisYear === null || otherYear === null || thisYear === otherYear) {
          ambiguous.push({
            fromProviderId: String(node.id),
            fromTitle: thisTitle,
            otherProvider: "anilist",
            otherExternalId: String(other.id),
            otherTitle,
            rawRelationType: rawRt,
            reason: `Ambiguous release chronology for PREQUEL (${thisYear ?? "?"} vs ${otherYear ?? "?"}); skipped instead of guessing sequel_to vs prequel_to.`,
          });
          continue;
        }
        if (otherYear < thisYear) {
          direction = "source_is_this";
          relationType = "sequel_to";
          explanation = `AniList lists ${otherTitle} (${otherYear}, #${other.id}) as the earlier work preceding ${thisTitle} (${thisYear}).`;
        } else {
          // Retroactive prequel released after the original work
          direction = "target_is_this";
          relationType = "prequel_to";
          explanation = `AniList lists ${otherTitle} (${otherYear}, #${other.id}) as a retroactively released prequel set before ${thisTitle} (${thisYear}).`;
        }
        break;
      case "SEQUEL":
        if (thisYear === null || otherYear === null || thisYear === otherYear) {
          ambiguous.push({
            fromProviderId: String(node.id),
            fromTitle: thisTitle,
            otherProvider: "anilist",
            otherExternalId: String(other.id),
            otherTitle,
            rawRelationType: rawRt,
            reason: `Ambiguous release chronology for SEQUEL (${thisYear ?? "?"} vs ${otherYear ?? "?"}); skipped instead of guessing sequel_to vs prequel_to.`,
          });
          continue;
        }
        if (otherYear > thisYear) {
          direction = "target_is_this";
          relationType = "sequel_to";
          explanation = `AniList lists ${otherTitle} (${otherYear}, #${other.id}) as the later sequel following ${thisTitle} (${thisYear}).`;
        } else {
          direction = "source_is_this";
          relationType = "prequel_to";
          explanation = `AniList lists ${thisTitle} (${thisYear}) as a retroactively released prequel set before ${otherTitle} (${otherYear}, #${other.id}).`;
        }
        break;
      case "PARENT":
        direction = "source_is_this";
        relationType = "spinoff_of";
        explanation = `AniList lists ${otherTitle} (${other.type.toLowerCase()} #${other.id}) as the parent work.`;
        break;
      case "SPIN_OFF":
        direction = "target_is_this";
        relationType = "spinoff_of";
        explanation = `AniList lists ${otherTitle} (${other.type.toLowerCase()} #${other.id}) as an official spin-off.`;
        break;
      case "SIDE_STORY":
        direction = "source_is_this";
        relationType = "companion_work";
        isBidirectional = true;
        explanation = `AniList lists this entry and ${otherTitle} (${other.type.toLowerCase()} #${other.id}) as side-story companion works.`;
        break;
      default:
        // Skip CHARACTER, OTHER, SUMMARY, COMPILATION, ALTERNATIVE, CONTAINS
        continue;
    }

    out.push({
      direction,
      otherProvider: "anilist",
      otherExternalId: String(other.id),
      otherTitle,
      otherMediaType: other.type,
      relationType,
      isBidirectional,
      explanation,
      evidenceType: "api_relation",
      evidenceSource: `AniList GraphQL (${rawRt}: #${node.id} <-> #${other.id})`,
      evidenceUrl: sourceUrl,
      rawRelationType: rawRt,
    });
  }

  return { relations: out, ambiguous };
}

export function mapAniListRelations(
  node: AniListMediaNode
): NormalizedVerifiedRelation[] {
  return mapAniListRelationsDetailed(node).relations;
}

export function normalizeAniListNode(
  node: AniListMediaNode,
  categorySlug: AniListCategorySlug
): NormalizedWorkCandidate {
  const title = decodeHtmlEntities(
    node.title.english?.trim() ||
      node.title.romaji?.trim() ||
      node.title.native?.trim() ||
      `AniList ${node.id}`
  );
  const originalTitle = node.title.native?.trim()
    ? decodeHtmlEntities(node.title.native.trim())
    : null;
  const altTitles = Array.from(
    new Set(
      [node.title.english, node.title.romaji, node.title.native]
        .map((t) => (t?.trim() ? decodeHtmlEntities(t.trim()) : ""))
        .filter(Boolean)
    )
  );

  const releaseYear = node.startDate?.year ?? null;
  const endYearRaw = node.endDate?.year ?? null;
  const endYear =
    endYearRaw !== null && releaseYear !== null && endYearRaw === releaseYear
      ? null
      : endYearRaw;

  const originCountry =
    node.countryOfOrigin && /^[A-Z]{2}$/.test(node.countryOfOrigin)
      ? node.countryOfOrigin
      : null;
  const originalLanguage = originCountry
    ? COUNTRY_LANGUAGE[originCountry] ?? null
    : null;

  const synopsis = cleanText(node.description);
  const tagline = deriveTagline(synopsis);
  const ratingScore =
    typeof node.averageScore === "number"
      ? Math.round(node.averageScore) / 10
      : null;

  const palette = CATEGORY_PALETTES[categorySlug];
  const motif = palette.motifs[node.id % palette.motifs.length];

  const externalIdentifiers: NormalizedExternalId[] = [
    {
      provider: "anilist",
      externalId: String(node.id),
      externalUrl: makeHttpsSiteUrl(
        `${node.type.toLowerCase()}/${node.id}`,
        node.siteUrl
      ),
    },
  ];
  if (node.idMal) {
    const malScope = node.type === "ANIME" ? "anime" : "manga";
    externalIdentifiers.push({
      provider: "mal",
      externalId: `${malScope}-${node.idMal}`,
      externalUrl: `https://myanimelist.net/${malScope}/${node.idMal}`,
    });
  }

  const genres: NormalizedGenre[] = Array.from(
    new Set(node.genres.map((g) => g.trim()).filter(Boolean))
  )
    .slice(0, 5)
    .map((name) => ({ slug: slugifyAscii(name), name }));

  const seenCreatorKeys = new Set<string>();
  const creators: NormalizedCreatorCredit[] = [];
  for (const edge of node.staff?.edges ?? []) {
    const mappedRole = mapStaffRole(edge.role, node.type);
    const fullName = edge.node?.name?.full?.trim()
      ? decodeHtmlEntities(edge.node.name.full.trim())
      : "";
    if (!mappedRole || !fullName || !edge.node?.id) continue;
    const creatorSlug = slugifyAscii(fullName);
    const dedupKey = `${creatorSlug}::${mappedRole}`;
    if (seenCreatorKeys.has(dedupKey)) continue;
    seenCreatorKeys.add(dedupKey);
    const verifiedCreatorCountry =
      edge.node.country && /^[A-Z]{2}$/.test(edge.node.country)
        ? edge.node.country
        : null;
    creators.push({
      slug: creatorSlug,
      name: fullName,
      nativeName: edge.node.name.native?.trim()
        ? decodeHtmlEntities(edge.node.name.native.trim())
        : null,
      country: verifiedCreatorCountry,
      role: mappedRole,
      isPrimary: creators.length === 0,
      billingOrder: creators.length,
      externalId: {
        provider: "anilist",
        externalId: `staff-${edge.node.id}`,
        externalUrl: makeHttpsSiteUrl(
          `staff/${edge.node.id}`,
          edge.node.siteUrl
        ),
      },
    });
  }

  const seenOrgKeys = new Set<string>();
  const organizations: NormalizedOrganizationCredit[] = [];
  for (const studio of node.studios?.nodes ?? []) {
    const orgName = studio.name?.trim() ? decodeHtmlEntities(studio.name.trim()) : "";
    if (!studio?.id || !orgName) continue;
    const orgSlug = slugifyAscii(orgName);
    if (seenOrgKeys.has(orgSlug)) continue;
    seenOrgKeys.add(orgSlug);
    organizations.push({
      slug: orgSlug,
      name: orgName,
      nativeName: null,
      orgType: "studio",
      country: "JP",
      role: "studio",
      isPrimary: false,
      externalId: {
        provider: "anilist",
        externalId: `studio-${studio.id}`,
        externalUrl: makeHttpsSiteUrl(
          `studio/${studio.id}`,
          studio.siteUrl
        ),
      },
    });
  }

  const seenCharIds = new Set<number>();
  const characters: NormalizedCharacter[] = [];
  for (const edge of node.characters?.edges ?? []) {
    const charNode = edge.node;
    const canonicalName = charNode?.name?.full?.trim()
      ? decodeHtmlEntities(charNode.name.full.trim())
      : "";
    if (!charNode?.id || !canonicalName || seenCharIds.has(charNode.id)) continue;
    seenCharIds.add(charNode.id);

    const nativeName = charNode.name.native?.trim()
      ? decodeHtmlEntities(charNode.name.native.trim())
      : null;
    const charSlug = slugifyAscii(canonicalName);
    const { accepted: aliases, flagged } = classifyCharacterAliases(
      canonicalName,
      nativeName,
      charNode.name.alternative ?? [],
      3
    );

    characters.push({
      slug: charSlug,
      canonicalName,
      nativeName,
      summary: cleanCharacterSummary(charNode.description, 360),
      role: (edge.role === "MAIN" ? "main" : "supporting") as DbCharacterRole,
      aliases,
      flaggedAliases: flagged.map((f) => ({
        characterSlug: charSlug,
        characterName: canonicalName,
        alias: f.alias,
        reason: f.reason,
      })),
      externalId: {
        provider: "anilist",
        externalId: `character-${charNode.id}`,
        externalUrl: makeHttpsSiteUrl(
          `character/${charNode.id}`,
          charNode.siteUrl
        ),
      },
    });
  }

  const payloadSha256 = createHash("sha256")
    .update(JSON.stringify(node))
    .digest("hex");

  const sequelInfo = detectSequelInstallment(node);
  const relationMapping = mapAniListRelationsDetailed(node);

  return {
    provider: "anilist",
    providerExternalId: String(node.id),
    payloadSha256,
    categorySlug,
    slug: slugifyAscii(title),
    title,
    originalTitle,
    alternativeTitles: altTitles,
    sortTitle: computeSortTitle(title),
    releaseYear,
    releaseDate: toIsoDate(node.startDate),
    endYear,
    originCountry,
    originalLanguage,
    status: mapStatus(node.status, releaseYear),
    durationOrLength: formatDuration(node),
    ratingScore,
    popularity: node.popularity ?? null,
    isSequelInstallment: sequelInfo.hasSameTypePrequel,
    hasSeasonMarker: sequelInfo.hasSeasonMarker,
    prequelExternalIds: sequelInfo.prequelExternalIds,
    tagline,
    synopsis,
    attributes: {
      artwork: {
        accentFrom: palette.accentFrom,
        accentTo: palette.accentTo,
        glow: palette.glow,
        motif,
      },
      sourceFormat: node.format,
    },
    externalIdentifiers,
    genres,
    creators,
    organizations,
    characters,
    relations: relationMapping.relations,
    ambiguousRelations: relationMapping.ambiguous,
  };
}

function postAniListGraphQL(
  variables: Record<string, unknown>,
  attempt = 0
): Promise<{
  data: AniListGraphQLResponse;
  rateLimitRemaining: number | null;
}> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ query: ANILIST_QUERY, variables });
    const req = https.request(
      {
        hostname: "graphql.anilist.co",
        path: "/",
        method: "POST",
        agent: ipv4Agent,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": "KROMA-Ingest/0.1 (read-only dry-run)",
          "Content-Length": Buffer.byteLength(body),
        },
        timeout: 20000,
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", async () => {
          const status = res.statusCode ?? 0;
          const remainingHeader = res.headers["x-ratelimit-remaining"];
          const rateLimitRemaining =
            typeof remainingHeader === "string" ? Number(remainingHeader) : null;

          if ((status === 429 || status >= 500) && attempt < 3) {
            const retryAfterSec = Number(res.headers["retry-after"] ?? 0);
            const waitMs =
              retryAfterSec > 0 ? retryAfterSec * 1000 : 1500 * Math.pow(2, attempt);
            await sleep(waitMs);
            postAniListGraphQL(variables, attempt + 1).then(resolve, reject);
            return;
          }

          if (status < 200 || status >= 300) {
            reject(
              new Error(`AniList API returned HTTP ${status}: ${raw.slice(0, 240)}`)
            );
            return;
          }

          try {
            const parsed = JSON.parse(raw) as AniListGraphQLResponse;
            if (parsed.errors?.length) {
              reject(
                new Error(
                  `AniList GraphQL error: ${parsed.errors.map((e) => e.message).join("; ")}`
                )
              );
              return;
            }
            resolve({ data: parsed, rateLimitRemaining });
          } catch (err) {
            reject(err);
          }
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("AniList GraphQL request timed out"));
    });
    req.on("error", async (err) => {
      if (attempt < 3) {
        await sleep(1200 * Math.pow(2, attempt));
        postAniListGraphQL(variables, attempt + 1).then(resolve, reject);
      } else {
        reject(err);
      }
    });
    req.write(body);
    req.end();
  });
}

export async function fetchAniListCategoryBatch(options: {
  category: AniListCategorySlug;
  limit: number;
  startPage: number;
  sort?: DiscoverySortMode;
  includeSequels?: boolean;
  minScore?: number | null;
  existingAniListIds?: Set<string>;
  existingSlugsByCategory?: Set<string>;
  existingTitleKeysByCategory?: Set<string>;
  maxPages?: number;
}): Promise<RawProviderPageResult> {
  const filter = CATEGORY_FILTERS[options.category];
  if (!filter) {
    throw new Error(`Unsupported AniList category: ${options.category}`);
  }

  const sortMode = options.sort ?? "curated";
  const includeSequels = options.includeSequels ?? sortMode !== "curated";
  const minScore =
    options.minScore !== undefined
      ? options.minScore
      : sortMode === "curated"
        ? 75
        : null;
  const sortList = SORT_MODE_MAP[sortMode];

  const existingAniListIds = options.existingAniListIds ?? new Set<string>();
  const existingSlugsByCategory = options.existingSlugsByCategory ?? new Set<string>();
  const existingTitleKeysByCategory =
    options.existingTitleKeysByCategory ?? new Set<string>();
  const maxPages = options.maxPages ?? 6;

  const target = Math.max(1, Math.min(options.limit, 200));
  const perPage = includeSequels ? Math.min(target, 50) : 50;
  const pool: NormalizedWorkCandidate[] = [];
  let newPreferredCount = 0;
  let page = Math.max(1, options.startPage);
  let lastPage = page;
  let pagesFetched = 0;
  let hasNextPage = true;
  let rateLimitRemaining: number | null = null;

  while (hasNextPage && pagesFetched < maxPages) {
    if (includeSequels && pool.length >= target) break;
    if (!includeSequels && newPreferredCount >= target) break;

    if (pagesFetched > 0) {
      const waitMs =
        rateLimitRemaining !== null && rateLimitRemaining <= 5 ? 5000 : 1500;
      await sleep(waitMs);
    }

    const variables: Record<string, unknown> = {
      type: filter.type,
      formatIn: filter.formatIn,
      sort: sortList,
      page,
      perPage,
    };
    if (filter.countryOfOrigin) {
      variables.countryOfOrigin = filter.countryOfOrigin;
    }
    if (minScore !== null) {
      variables.minScore = minScore;
    }

    const response = await postAniListGraphQL(variables);
    rateLimitRemaining = response.rateLimitRemaining;

    const pageData = response.data.data?.Page;
    if (!pageData) {
      throw new Error("AniList response missing data.Page payload.");
    }

    pagesFetched++;
    lastPage = page;
    hasNextPage = pageData.pageInfo.hasNextPage;

    for (const node of pageData.media) {
      const cand = normalizeAniListNode(node, options.category);
      pool.push(cand);
      if (
        !includeSequels &&
        !isCandidateAlreadyIndexed(
          cand,
          existingAniListIds,
          existingSlugsByCategory,
          existingTitleKeysByCategory
        )
      ) {
        const prequelInCatalog = cand.prequelExternalIds.some((id) =>
          existingAniListIds.has(id)
        );
        const isDeferredSequel =
          cand.hasSeasonMarker || (cand.isSequelInstallment && !prequelInCatalog);
        if (!isDeferredSequel) {
          newPreferredCount++;
        }
      }
    }

    page++;
  }

  const { selected, deferredSequels } = selectCuratedCandidates({
    candidates: pool,
    limit: target,
    includeSequels,
    existingAniListIds,
    existingSlugsByCategory,
    existingTitleKeysByCategory,
  });

  return {
    provider: "anilist",
    category: options.category,
    candidates: selected,
    deferredSequels,
    selectionPolicy: {
      sort: sortMode,
      includeSequels,
      minScore,
    },
    pagesFetched,
    startPage: options.startPage,
    lastPage,
    nextPage: lastPage + 1,
    hasNextPage,
    rateLimitRemaining,
  };
}
