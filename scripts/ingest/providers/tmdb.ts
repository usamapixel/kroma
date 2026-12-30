/**
 * TMDB REST API adapter (CLI-only read-only ingestion).
 *
 * Covers KROMA's live-action & non-anime screen categories:
 *   movies (FLM), tv-series (TVS).
 *
 * SECURITY:
 * - Reads ONLY `TMDB_READ_ACCESS_TOKEN` (v4 Bearer, preferred) or `TMDB_API_KEY`
 *   (v3 query param fallback) from environment or `.env.local`.
 * - Never prints, logs, or stores credential values in reports or SQL.
 */

import { createHash } from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import path from "node:path";
import { makeWorkExtLookupKey, normalizeTitleKey } from "../dedup";
import { decodeHtmlEntities, deriveTagline, slugifyAscii } from "./anilist";
import type {
  ArtworkMotif,
  DbCharacterRole,
  DbWorkStatus,
  DeferredSequelEntry,
  DiscoverySortMode,
  NormalizedCharacter,
  NormalizedCreatorCredit,
  NormalizedExternalId,
  NormalizedGenre,
  NormalizedOrganizationCredit,
  NormalizedVerifiedRelation,
  NormalizedWorkCandidate,
  RawProviderPageResult,
  TmdbCategorySlug,
} from "../types";

export interface TmdbAuthConfig {
  mode: "bearer" | "api_key";
  credential: string;
}

export interface TmdbGenreRef {
  id: number;
  name: string;
}

export interface TmdbCreditCastMember {
  id: number;
  name: string;
  character?: string | null;
  order?: number;
}

export interface TmdbCreditCrewMember {
  id: number;
  name: string;
  job?: string | null;
  department?: string | null;
}

export interface TmdbExternalIds {
  imdb_id?: string | null;
  wikidata_id?: string | null;
}

export interface TmdbCompanyRef {
  id: number;
  name: string;
  origin_country?: string | null;
}

export interface TmdbCollectionPart {
  id: number;
  title?: string | null;
  original_title?: string | null;
  release_date?: string | null;
}

export interface TmdbCollectionDetail {
  id: number;
  name: string;
  parts: TmdbCollectionPart[];
}

export interface TmdbMovieDetail {
  id: number;
  title: string;
  original_title?: string | null;
  original_language?: string | null;
  origin_country?: string[];
  release_date?: string | null;
  runtime?: number | null;
  status?: string | null;
  vote_average?: number | null;
  vote_count?: number | null;
  popularity?: number | null;
  tagline?: string | null;
  overview?: string | null;
  genres?: TmdbGenreRef[];
  production_companies?: TmdbCompanyRef[];
  production_countries?: Array<{ iso_3166_1: string; name: string }>;
  belongs_to_collection?: { id: number; name: string } | null;
  credits?: {
    cast?: TmdbCreditCastMember[];
    crew?: TmdbCreditCrewMember[];
  };
  external_ids?: TmdbExternalIds;
}

export interface TmdbTvSeason {
  season_number?: number;
  air_date?: string | null;
  episode_count?: number;
}

export interface TmdbTvDetail {
  id: number;
  name: string;
  original_name?: string | null;
  original_language?: string | null;
  origin_country?: string[];
  first_air_date?: string | null;
  last_air_date?: string | null;
  in_production?: boolean;
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
  seasons?: TmdbTvSeason[];
  type?: string | null;
  status?: string | null;
  vote_average?: number | null;
  vote_count?: number | null;
  popularity?: number | null;
  tagline?: string | null;
  overview?: string | null;
  genres?: TmdbGenreRef[];
  created_by?: Array<{ id: number; name: string }>;
  networks?: TmdbCompanyRef[];
  production_companies?: TmdbCompanyRef[];
  aggregate_credits?: {
    cast?: Array<{
      id: number;
      name: string;
      roles?: Array<{ character?: string | null; episode_count?: number }>;
      order?: number;
      total_episode_count?: number;
    }>;
    crew?: Array<{
      id: number;
      name: string;
      jobs?: Array<{ job?: string | null; episode_count?: number }>;
      department?: string | null;
      total_episode_count?: number;
    }>;
  };
  credits?: {
    cast?: TmdbCreditCastMember[];
    crew?: TmdbCreditCrewMember[];
  };
  external_ids?: TmdbExternalIds;
}

interface TmdbDiscoverResultItem {
  id: number;
  title?: string;
  name?: string;
  original_language?: string;
  origin_country?: string[];
  genre_ids?: number[];
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  release_date?: string;
  first_air_date?: string;
}

interface TmdbDiscoverResponse {
  page: number;
  total_pages: number;
  total_results: number;
  results: TmdbDiscoverResultItem[];
}

const ipv4Agent = new https.Agent({ keepAlive: true, family: 4 });

const CATEGORY_PALETTES: Record<
  TmdbCategorySlug,
  { accentFrom: string; accentTo: string; glow: string; motifs: ArtworkMotif[] }
> = {
  movies: {
    accentFrom: "#312E81",
    accentTo: "#09090B",
    glow: "#C7D2FE",
    motifs: ["eclipse", "arch", "prism", "monolith"],
  },
  "tv-series": {
    accentFrom: "#0F766E",
    accentTo: "#09090B",
    glow: "#99F6E4",
    motifs: ["grid", "waves", "constellation", "monolith"],
  },
};

const LANGUAGE_COUNTRY_FALLBACK: Record<string, string> = {
  en: "US",
  ko: "KR",
  fr: "FR",
  de: "DE",
  es: "ES",
  it: "IT",
  ja: "JP",
  zh: "CN",
  sv: "SE",
  da: "DK",
  no: "NO",
  ru: "RU",
  pt: "BR",
  pl: "PL",
  hi: "IN",
  fa: "IR",
  th: "TH",
  tr: "TR",
  cn: "HK",
};

const TMDB_EXCLUDED_GENRE_IDS = new Set([99, 10763, 10764, 10766, 10767]);
const TMDB_ANIMATION_GENRE_ID = 16;
const TMDB_EXCLUDED_TV_TYPES = new Set([
  "documentary",
  "reality",
  "talk show",
  "news",
  "video",
]);

export interface CuratedTvRelationSpec {
  targetExternalId: string;
  targetTitle: string;
  relationType: "sequel_to" | "prequel_to" | "spinoff_of" | "same_universe";
  isBidirectional?: boolean;
  explanation: string;
  evidenceSource: string;
  evidenceUrl: string;
}

const TMDB_TV_ORIGIN_COUNTRY_OVERRIDES: Record<number, string> = {
  // US flagship series whose TMDB origin_country lists CA first due to Vancouver filming.
  1972: "US", // Battlestar Galactica (2004)
  288673: "US", // Carrie (2026)
};

const TMDB_TV_CREATOR_FALLBACKS: Record<
  number,
  Array<{ id: number; name: string; role: string }>
> = {
  // TMDB omits created_by for Justice League Unlimited (2004).
  84200: [{ id: 34934, name: "Bruce Timm", role: "showrunner" }],
};

export function normalizeTmdbNetworkName(raw: string): string {
  return collapseWs(raw).replace(/\s*\(Online\)\s*$/i, "").trim();
}

export function deduplicateTmdbNetworks(networks: TmdbCompanyRef[]): TmdbCompanyRef[] {
  const normalized = networks.map((net) => ({
    ...net,
    name: normalizeTmdbNetworkName(net.name ?? ""),
  }));
  const namesLower = new Set(normalized.map((n) => n.name.toLowerCase()));
  const dropMax = namesLower.has("hbo max") && namesLower.has("max");
  const dropEpix = namesLower.has("mgm+") && namesLower.has("epix");

  return normalized.filter((n) => {
    const low = n.name.toLowerCase();
    if (!n.id || !low) return false;
    if (dropMax && low === "max") return false;
    if (dropEpix && low === "epix") return false;
    return true;
  });
}

/**
 * Curated official TV sequel / prequel / spin-off links keyed by source TMDB TV numeric ID.
 * `dedup.ts` only emits a relation when both endpoints resolve to existing or staged works.
 */
export const CURATED_TV_VERIFIED_RELATIONS: Record<number, CuratedTvRelationSpec[]> = {
  // Game of Thrones prequels (target: Game of Thrones, existing TVS · 014, tv-1399)
  94997: [
    {
      targetExternalId: "tv-1399",
      targetTitle: "Game of Thrones",
      relationType: "prequel_to",
      explanation:
        "HBO prequel series chronicling the rise and civil war of House Targaryen nearly two centuries before Game of Thrones.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/House_of_the_Dragon",
    },
  ],
  224372: [
    {
      targetExternalId: "tv-1399",
      targetTitle: "Game of Thrones",
      relationType: "prequel_to",
      explanation:
        "HBO prequel series adapting George R. R. Martin's Tales of Dunk and Egg, set roughly a century before Game of Thrones.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/A_Knight_of_the_Seven_Kingdoms_(TV_series)",
    },
  ],
  // Avatar sequel (target: Avatar: The Last Airbender, existing TVS · 017, tv-246)
  33880: [
    {
      targetExternalId: "tv-246",
      targetTitle: "Avatar: The Last Airbender",
      relationType: "sequel_to",
      explanation:
        "Official Nickelodeon sequel series set seventy years after Avatar: The Last Airbender, following Avatar Korra.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/The_Legend_of_Korra",
    },
  ],
  // DCAU Batman Beyond (target: Batman: The Animated Series, existing TVS · 028, tv-2098)
  513: [
    {
      targetExternalId: "tv-2098",
      targetTitle: "Batman: The Animated Series",
      relationType: "sequel_to",
      explanation:
        "Official DC Animated Universe sequel set decades after Batman: The Animated Series, with Bruce Wayne mentoring Terry McGinnis.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/Batman_Beyond",
    },
  ],
  // X-Men '97 -> X-Men (1992)
  138502: [
    {
      targetExternalId: "tv-4574",
      targetTitle: "X-Men",
      relationType: "sequel_to",
      explanation:
        "Official revival and direct narrative continuation of the 1992 animated series X-Men.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/X-Men_%2797",
    },
  ],
  // Justice League Unlimited -> Justice League (2001)
  84200: [
    {
      targetExternalId: "tv-1618",
      targetTitle: "Justice League",
      relationType: "sequel_to",
      explanation:
        "Direct sequel and expansion of the 2001 DC Animated Universe series Justice League.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/Justice_League_Unlimited",
    },
  ],
  // Yellowstone prequels & spin-off (target: Yellowstone, tv-73586)
  118357: [
    {
      targetExternalId: "tv-73586",
      targetTitle: "Yellowstone",
      relationType: "prequel_to",
      explanation:
        "Official prequel series depicting the Dutton family's nineteenth-century migration to Montana before Yellowstone.",
      evidenceSource: "Paramount+",
      evidenceUrl: "https://www.paramountplus.com/sneak-peak/dutton-story-viewing-order-guide/",
    },
  ],
  157744: [
    {
      targetExternalId: "tv-73586",
      targetTitle: "Yellowstone",
      relationType: "prequel_to",
      explanation:
        "Official prequel series chronicling the Dutton family during Prohibition and the early twentieth century before Yellowstone.",
      evidenceSource: "Paramount+",
      evidenceUrl: "https://www.paramountplus.com/sneak-peak/yellowstone-origin-stories-1883-1923/",
    },
  ],
  299167: [
    {
      targetExternalId: "tv-73586",
      targetTitle: "Yellowstone",
      relationType: "spinoff_of",
      explanation:
        "Official spin-off following Yellowstone characters Rip Wheeler and Beth Dutton as they begin a new life in South Texas.",
      evidenceSource: "Variety",
      evidenceUrl: "https://au.variety.com/2026/tv/news/dutton-ranch-showrunner-chad-feehan-fired-35884/",
    },
  ],
  // Dexter: Resurrection -> Dexter
  259909: [
    {
      targetExternalId: "tv-1405",
      targetTitle: "Dexter",
      relationType: "sequel_to",
      explanation:
        "Official sequel series continuing the story of Dexter Morgan from the original Showtime series Dexter.",
      evidenceSource: "Variety",
      evidenceUrl: "https://au.variety.com/2025/tv/global/dexter-resurrection-renewed-season-2-28694/",
    },
  ],
  // Merlí. Sapere Aude -> Merlí
  95601: [
    {
      targetExternalId: "tv-62914",
      targetTitle: "Merlí",
      relationType: "spinoff_of",
      explanation:
        "Official spin-off following Merlí alumnus Pol Rubio as he begins philosophy studies at the University of Barcelona.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/Merl%C3%AD:_Sapere_Aude",
    },
  ],
  // One Chicago spin-off -> Chicago Fire
  58841: [
    {
      targetExternalId: "tv-44006",
      targetTitle: "Chicago Fire",
      relationType: "spinoff_of",
      explanation:
        "First spin-off of NBC's Chicago Fire, focusing on the Intelligence Unit of the Chicago Police Department.",
      evidenceSource: "NBC",
      evidenceUrl: "https://www.nbc.com/nbc-insider/nbc-procedural-tv-shows-history-photos",
    },
  ],
  // Station 19 -> Grey's Anatomy
  76773: [
    {
      targetExternalId: "tv-1416",
      targetTitle: "Grey's Anatomy",
      relationType: "spinoff_of",
      explanation:
        "Official Seattle firefighter drama spin-off created within the Grey's Anatomy universe.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/Station_19",
    },
  ],
  // Marvel's The Punisher -> Marvel's Daredevil
  67178: [
    {
      targetExternalId: "tv-61889",
      targetTitle: "Marvel's Daredevil",
      relationType: "spinoff_of",
      explanation:
        "Official spin-off centered on Frank Castle following his introduction in Season 2 of Marvel's Daredevil.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/The_Punisher_(TV_series)",
    },
  ],
  // Star Trek: Deep Space Nine <-> Star Trek: The Next Generation
  580: [
    {
      targetExternalId: "tv-655",
      targetTitle: "Star Trek: The Next Generation",
      relationType: "same_universe",
      isBidirectional: true,
      explanation:
        "Both series take place in the 24th-century Star Trek fictional universe, with Deep Space Nine commissioned following The Next Generation and drawing on characters and Alpha Quadrant factions introduced there.",
      evidenceSource: "Wikipedia",
      evidenceUrl: "https://en.wikipedia.org/wiki/Star_Trek:_Deep_Space_Nine",
    },
  ],
};

export function shouldExcludeTmdbTvItem(params: {
  originalLanguage?: string | null;
  originCountries?: string[];
  genreIds?: number[];
  type?: string | null;
  overview?: string | null;
  firstAirDate?: string | null;
  requireDetailFields?: boolean;
}): boolean {
  const lang = (params.originalLanguage ?? "").trim().toLowerCase();
  const countries = (params.originCountries ?? []).map((c) => c.trim().toUpperCase());
  const genreIds = params.genreIds ?? [];
  const isAnimation = genreIds.includes(TMDB_ANIMATION_GENRE_ID);

  if (isAnimation && (lang === "ja" || countries.includes("JP"))) {
    return true;
  }
  if (isAnimation && (lang === "zh" || lang === "cn")) {
    return true;
  }
  if (genreIds.some((gid) => TMDB_EXCLUDED_GENRE_IDS.has(gid))) {
    return true;
  }
  if (params.type && TMDB_EXCLUDED_TV_TYPES.has(params.type.trim().toLowerCase())) {
    return true;
  }
  if (params.requireDetailFields) {
    if (!params.overview || !params.overview.trim()) return true;
    if (!params.firstAirDate || !params.firstAirDate.trim()) return true;
  }
  return false;
}

const GENERIC_CHARACTER_RE =
  /^(?:himself|herself|themselves|self|narrator|the\s+narrator|voice|host|guest|presenter|announcer|interviewer|contestant|participant|uncredited|extra|cameo|various|additional\s+voices|unknown|unnamed|stenographer|court\s+clerk|defendant|guard|guards|waiter|waitress|officer|police\s+officer|cop|detective|doctor|nurse|soldier|man|woman|boy|girl|kid|child|bartender|driver|clerk|receptionist|reporter|journalist|news\s+anchor|passenger|pedestrian|bystander|student|teacher|lawyer|judge|priest|monk|king|queen|prince|princess|pilot|agent|thug|henchman|bodyguard|secretary|assistant|cashier|customer|shopkeeper|villager|citizen|crowd|dancer|singer|musician)$/i;

const TMDB_TV_STATUS_OVERRIDES: Record<
  number,
  { status: DbWorkStatus; statusNote: string }
> = {
  124834: {
    status: "completed",
    statusNote: "Concluded with the 2026 feature film Heartstopper Forever.",
  },
};

const AGE_PREFIX_RE = /^(?:young|little|old|older|teen|baby)\s+(.+)$/i;
const DERIVATIVE_DESCRIPTOR_RE =
  /(?:\bin\s+director'?s\s+cut\b|(?:'s|’s)\s+(?:daughter|son|wife|husband|mom|mother|dad|father|brother|sister|friend|boss|girlfriend|boyfriend|computer|assistant|doctor|lawyer|agent)\b|\bwaiting\s+for\b)/i;

export function collapseWs(raw: string): string {
  return decodeHtmlEntities(raw)
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .trim();
}

export function slugifyOrganizationName(name: string): string {
  return slugifyAscii(name.replace(/\+/g, " plus "));
}

function computeSortTitle(title: string): string {
  const trimmed = title.trim();
  const match = trimmed.match(/^(The|An|A)\s+(.+)$/i);
  if (match) return `${match[2]}, ${match[1]}`;
  return trimmed;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseYear(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const m = dateStr.match(/^(\d{4})/);
  if (!m) return null;
  const y = Number(m[1]);
  return y >= 1800 && y <= 2100 ? y : null;
}

function normalizeIsoDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : null;
}

function validCountryCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const up = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(up) ? up : null;
}

export function loadTmdbConfig(cwd = process.cwd()): TmdbAuthConfig {
  const parsed: Record<string, string> = {};
  const envFile = path.join(cwd, ".env.local");
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) parsed[m[1]] = m[2].replace(/^["']|["']$/g, "").trim();
    }
  }

  const readToken = (
    process.env.TMDB_READ_ACCESS_TOKEN ||
    parsed.TMDB_READ_ACCESS_TOKEN ||
    ""
  ).trim();
  if (readToken) {
    return { mode: "bearer", credential: readToken };
  }

  const apiKey = (
    process.env.TMDB_API_KEY ||
    parsed.TMDB_API_KEY ||
    ""
  ).trim();
  if (apiKey) {
    return { mode: "api_key", credential: apiKey };
  }

  throw new Error(
    "Missing TMDB credentials. Set TMDB_READ_ACCESS_TOKEN (preferred v4 token) or TMDB_API_KEY (v3 key) in .env.local or your environment."
  );
}

export function mapTmdbGenres(genres: TmdbGenreRef[]): NormalizedGenre[] {
  const out: NormalizedGenre[] = [];
  const seen = new Set<string>();
  const push = (slug: string, name: string) => {
    if (seen.has(slug)) return;
    seen.add(slug);
    out.push({ slug, name });
  };

  for (const g of genres) {
    const clean = collapseWs(g.name ?? "");
    if (!clean) continue;
    switch (clean.toLowerCase()) {
      case "tv movie":
        continue;
      case "science fiction":
        push("sci-fi", "Sci-Fi");
        break;
      case "sci-fi & fantasy":
        push("sci-fi", "Sci-Fi");
        push("fantasy", "Fantasy");
        break;
      case "action & adventure":
        push("action", "Action");
        push("adventure", "Adventure");
        break;
      case "war & politics":
        push("war", "War");
        push("drama", "Drama");
        break;
      case "history":
        push("historical", "Historical");
        break;
      default:
        push(slugifyAscii(clean), clean);
        break;
    }
  }

  return out.slice(0, 5);
}

function stripCharacterQualifiers(segment: string): string {
  return collapseWs(segment)
    .replace(
      /\s*\((?:voice|uncredited|archive\s+footage|adult|teen|child|young|younger|aged|older|flashback|cameo|in\s+director'?s\s+cut|episode\s+[^)]*|seasons?\s+[^)]*|#?\d+)\)\s*/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSingleCharacterName(
  rawPart: string,
  options?: { isLeadMovie?: boolean; isCoreCast?: boolean }
): string | null {
  let cleaned = stripCharacterQualifiers(rawPart);
  if (!cleaned) return null;
  if (DERIVATIVE_DESCRIPTOR_RE.test(cleaned)) return null;

  // Normalize leading honorific "Don " only for multi-word names (e.g. Don Vito Corleone -> Vito Corleone)
  // while preserving single-surname names like "Don Draper".
  cleaned = cleaned.replace(
    /^Don\s+([A-ZÀ-ÖØ-Ý][^\s]*\s+[A-ZÀ-ÖØ-Ý][^\s]*.*)$/,
    "$1"
  );

  if (cleaned.length < 2 || cleaned.length > 45) return null;

  // Preserve numbered juror roles (e.g. 12 Angry Men: "Juror 1", "Juror 8")
  if (/^Juror\s+#?\d+$/i.test(cleaned)) {
    return cleaned.replace(/\s+/g, " ");
  }

  // Allow apostrophes/single quotes for nicknames like Ellis Boyd 'Red' Redding,
  // while rejecting digits and noisy punctuation.
  if (/[\d#!?*@[\]{}]/.test(cleaned)) return null;

  if (options?.isLeadMovie && /^(?:the\s+)?narrator$/i.test(cleaned)) {
    return cleaned;
  }

  if (GENERIC_CHARACTER_RE.test(cleaned)) {
    // A single-word title like "King" voiced across most of a series is a named character,
    // not an extra. Only allowed for TV core cast (>= 50% of episodes).
    if (!(options?.isCoreCast && /^[A-Z][a-z]+$/.test(cleaned) && !/^(?:himself|herself|self|narrator|voice|host|guest|extra|cameo|various|unknown|unnamed)$/i.test(cleaned))) {
      return null;
    }
  }
  if (
    /^(?:the|a|an)\s+(?:guard|waiter|officer|soldier|man|woman|boy|girl|doctor|nurse|driver|clerk|cop|detective|boss|host|guest|narrator|defendant|stenographer)$/i.test(
      cleaned
    )
  ) {
    return null;
  }
  if (
    /^(?:young|old|elderly|little)\s+(?:man|woman|boy|girl|kid|child|soldier)$/i.test(
      cleaned
    )
  ) {
    return null;
  }
  return cleaned;
}

export function extractTmdbCharacterNames(
  raw: string | null | undefined,
  options?: { isLeadMovie?: boolean; isCoreCast?: boolean }
): string[] {
  if (!raw) return [];
  const normalized = stripCharacterQualifiers(raw);
  if (!normalized) return [];

  const rawParts = normalized.includes("/")
    ? normalized.split("/").map((p) => p.trim()).filter(Boolean)
    : [normalized];

  // Guard against "Alter Ego / Codename" splits like "Mark Grayson / Invincible"
  // or "Nolan Grayson / Omni-Man" where part 0 is a full name and part 1 is a single codename.
  let partsToProcess = rawParts;
  if (rawParts.length === 2) {
    const p0Words = rawParts[0].split(/\s+/).filter(Boolean).length;
    const p1Words = rawParts[1].split(/\s+/).filter(Boolean).length;
    if (p0Words >= 2 && p1Words === 1) {
      partsToProcess = [rawParts[0]];
    }
  }
  // "Murphy Cooper / Old Murph": an age-prefixed sibling part is the same person at another age.
  if (partsToProcess.length > 1) {
    const nonAged = partsToProcess.filter((p) => !AGE_PREFIX_RE.test(p));
    if (nonAged.length > 0) partsToProcess = nonAged;
  }

  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of partsToProcess) {
    const cleaned = normalizeSingleCharacterName(part, options);
    if (!cleaned) continue;
    const key = slugifyAscii(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

export function cleanTmdbCharacterName(raw: string | null | undefined): string | null {
  return extractTmdbCharacterNames(raw)[0] ?? null;
}

function collectNormalizedCharacters(
  entries: Array<{ rawCharacter: string | null | undefined; isLeadMovie?: boolean; isCoreCast?: boolean }>,
  maxCount = 5
): NormalizedCharacter[] {
  const candidates: Array<{ slug: string; name: string }> = [];
  const presentSlugs = new Set<string>();

  for (const entry of entries) {
    const names = extractTmdbCharacterNames(entry.rawCharacter, {
      isLeadMovie: entry.isLeadMovie,
      isCoreCast: entry.isCoreCast,
    });
    for (const name of names) {
      const slug = slugifyAscii(name);
      if (!slug) continue;
      candidates.push({ slug, name });
      presentSlugs.add(slug);
    }
  }

  const characters: NormalizedCharacter[] = [];
  const seenChar = new Set<string>();
  for (const cand of candidates) {
    if (characters.length >= maxCount) break;
    if (seenChar.has(cand.slug)) continue;
    const ageMatch = cand.name.match(AGE_PREFIX_RE);
    if (ageMatch) {
      const baseSlug = slugifyAscii(ageMatch[1]);
      if (baseSlug && presentSlugs.has(baseSlug)) {
        continue;
      }
    }
    seenChar.add(cand.slug);
    characters.push({
      slug: cand.slug,
      canonicalName: cand.name,
      nativeName: null,
      summary: null,
      role: "main" as DbCharacterRole,
      aliases: [],
      flaggedAliases: [],
      externalId: null,
    });
  }
  return characters;
}

export function countAiredSeasonsAndEpisodes(
  seasons: TmdbTvSeason[] | null | undefined,
  fallbackSeasons: number | null | undefined,
  fallbackEpisodes: number | null | undefined,
  todayIso = new Date().toISOString().slice(0, 10)
): { seasons: number | null; episodes: number | null } {
  if (Array.isArray(seasons) && seasons.length > 0) {
    const aired = seasons.filter((s) => {
      if (typeof s.season_number !== "number" || s.season_number <= 0) return false;
      if (typeof s.episode_count !== "number" || s.episode_count <= 0) return false;
      const airDate = normalizeIsoDate(s.air_date);
      if (!airDate) return false;
      return airDate <= todayIso;
    });
    if (aired.length > 0) {
      const totalEpisodes = aired.reduce(
        (sum, s) => sum + Math.round(s.episode_count ?? 0),
        0
      );
      return {
        seasons: aired.length,
        episodes: totalEpisodes > 0 ? totalEpisodes : fallbackEpisodes ?? null,
      };
    }
  }
  return {
    seasons:
      typeof fallbackSeasons === "number" && fallbackSeasons > 0
        ? Math.round(fallbackSeasons)
        : null,
    episodes:
      typeof fallbackEpisodes === "number" && fallbackEpisodes > 0
        ? Math.round(fallbackEpisodes)
        : null,
  };
}

function buildMovieDuration(runtime: number | null | undefined): string | null {
  if (typeof runtime === "number" && Number.isFinite(runtime) && runtime > 0) {
    return `${Math.round(runtime)} min`;
  }
  return null;
}

function buildTvDuration(
  seasons: number | null | undefined,
  episodes: number | null | undefined,
  tvType: string | null | undefined
): string | null {
  const s = typeof seasons === "number" && seasons > 0 ? Math.round(seasons) : null;
  const e = typeof episodes === "number" && episodes > 0 ? Math.round(episodes) : null;
  if (tvType?.toLowerCase() === "miniseries" && e !== null) {
    return `Miniseries · ${e} ${e === 1 ? "Episode" : "Episodes"}`;
  }
  if (s !== null && e !== null) {
    return `${s} ${s === 1 ? "Season" : "Seasons"} · ${e} ${e === 1 ? "Episode" : "Episodes"}`;
  }
  if (s !== null) return `${s} ${s === 1 ? "Season" : "Seasons"}`;
  if (e !== null) return `${e} ${e === 1 ? "Episode" : "Episodes"}`;
  return null;
}

function mapMovieStatus(raw: string | null | undefined, releaseYear: number | null): DbWorkStatus {
  const st = (raw ?? "").toLowerCase();
  if (st === "canceled" || st === "cancelled") return "cancelled";
  if (st === "planned" || st === "in production" || st === "post production" || st === "rumored") {
    return "new_release";
  }
  if (releaseYear !== null && releaseYear < 2000) return "classic";
  return "completed";
}

function mapTvStatus(
  raw: string | null | undefined,
  inProduction: boolean | undefined,
  firstYear: number | null
): DbWorkStatus {
  const st = (raw ?? "").toLowerCase();
  if (st === "canceled" || st === "cancelled") return "cancelled";
  if (st === "returning series" || st === "in production" || inProduction) {
    return "ongoing";
  }
  if (st === "planned" || st === "pilot") return "new_release";
  if (firstYear !== null && firstYear < 2000) return "classic";
  return "completed";
}

function buildWorkExternalIds(
  categorySlug: TmdbCategorySlug,
  id: number,
  ext: TmdbExternalIds | undefined
): NormalizedExternalId[] {
  const scope = categorySlug === "tv-series" ? "tv" : "movie";
  const ids: NormalizedExternalId[] = [
    {
      provider: "tmdb",
      externalId: `${scope}-${id}`,
      externalUrl: `https://www.themoviedb.org/${scope}/${id}`,
    },
  ];
  const imdbId = ext?.imdb_id?.trim();
  if (imdbId && /^tt\d+$/.test(imdbId)) {
    ids.push({
      provider: "imdb",
      externalId: imdbId,
      externalUrl: `https://www.imdb.com/title/${imdbId}/`,
    });
  }
  const wikidataId = ext?.wikidata_id?.trim();
  if (wikidataId && /^Q\d+$/.test(wikidataId)) {
    ids.push({
      provider: "wikidata",
      externalId: wikidataId,
      externalUrl: `https://www.wikidata.org/wiki/${wikidataId}`,
    });
  }
  return ids;
}

export function resolveCollectionChronology(
  movieId: number,
  collection: TmdbCollectionDetail | null | undefined
): {
  indexInCollection: number;
  predecessor: TmdbCollectionPart | null;
  relation: NormalizedVerifiedRelation | null;
} {
  if (!collection?.parts?.length) {
    return { indexInCollection: -1, predecessor: null, relation: null };
  }
  const releasedParts = collection.parts
    .filter((p) => Boolean(p?.id) && Boolean(normalizeIsoDate(p.release_date)))
    .sort((a, b) => (a.release_date ?? "").localeCompare(b.release_date ?? ""));
  const idx = releasedParts.findIndex((p) => p.id === movieId);
  if (idx <= 0) {
    return { indexInCollection: idx, predecessor: null, relation: null };
  }
  const prev = releasedParts[idx - 1];
  const prevTitle = collapseWs(prev.title || prev.original_title || `TMDB Movie #${prev.id}`);
  const collName = collapseWs(collection.name);
  return {
    indexInCollection: idx,
    predecessor: prev,
    relation: {
      direction: "source_is_this",
      otherProvider: "tmdb",
      otherExternalId: `movie-${prev.id}`,
      otherTitle: prevTitle,
      otherMediaType: "MOVIE",
      relationType: "sequel_to",
      isBidirectional: false,
      explanation: `TMDB collection "${collName}" orders ${prevTitle} (${prev.release_date?.slice(0, 4) ?? "earlier"}) directly before this film.`,
      evidenceType: "api_relation",
      evidenceSource: `TMDB Collection #${collection.id} (${collName})`,
      evidenceUrl: `https://www.themoviedb.org/collection/${collection.id}`,
      rawRelationType: "COLLECTION_SEQUEL",
    },
  };
}

export function normalizeTmdbMovie(
  detail: TmdbMovieDetail,
  collection?: TmdbCollectionDetail | null
): NormalizedWorkCandidate {
  const title = collapseWs(detail.title || detail.original_title || `TMDB Movie ${detail.id}`);
  const originalTitleRaw = detail.original_title ? collapseWs(detail.original_title) : null;
  const originalTitle =
    originalTitleRaw && originalTitleRaw !== title ? originalTitleRaw : null;
  const altTitles = Array.from(
    new Set([title, originalTitleRaw ?? ""].filter(Boolean))
  );

  const releaseDate = normalizeIsoDate(detail.release_date);
  const releaseYear = parseYear(detail.release_date);
  const originalLanguage = detail.original_language?.trim().toLowerCase() || null;
  const originCountry =
    validCountryCode(detail.origin_country?.[0]) ??
    validCountryCode(detail.production_countries?.[0]?.iso_3166_1) ??
    (originalLanguage ? LANGUAGE_COUNTRY_FALLBACK[originalLanguage] ?? null : null);

  const synopsis = detail.overview ? collapseWs(detail.overview) || null : null;
  const taglineRaw = detail.tagline ? collapseWs(detail.tagline) : "";
  const tagline = taglineRaw || deriveTagline(synopsis);
  const ratingScore =
    typeof detail.vote_average === "number" && detail.vote_average > 0
      ? Math.round(detail.vote_average * 10) / 10
      : null;

  const palette = CATEGORY_PALETTES.movies;
  const motif = palette.motifs[detail.id % palette.motifs.length];

  const externalIdentifiers = buildWorkExternalIds("movies", detail.id, detail.external_ids);
  const genres = mapTmdbGenres(detail.genres ?? []);

  // Creators: Director(s), Writer/Screenplay (up to 2), Original Music Composer (1)
  const creators: NormalizedCreatorCredit[] = [];
  const seenCr = new Set<string>();
  const crew = detail.credits?.crew ?? [];
  const pushCrew = (member: TmdbCreditCrewMember, role: string, maxForRole: number) => {
    const existingForRole = creators.filter((c) => c.role === role).length;
    if (existingForRole >= maxForRole) return;
    const name = collapseWs(member.name ?? "");
    if (!member.id || !name) return;
    const slug = slugifyAscii(name);
    const key = `${slug}::${role}`;
    if (seenCr.has(key)) return;
    seenCr.add(key);
    creators.push({
      slug,
      name,
      nativeName: null,
      country: null, // Never inherit work origin_country
      role,
      isPrimary: creators.length === 0,
      billingOrder: creators.length,
      externalId: {
        provider: "tmdb",
        externalId: `person-${member.id}`,
        externalUrl: `https://www.themoviedb.org/person/${member.id}`,
      },
    });
  };

  for (const m of crew) {
    if (m.job === "Director") pushCrew(m, "director", 2);
  }
  for (const m of crew) {
    if (m.job === "Screenplay" || m.job === "Writer") pushCrew(m, "writer", 2);
  }
  for (const m of crew) {
    if (m.job === "Original Music Composer") pushCrew(m, "composer", 1);
  }

  // Organizations: top 2 production companies as studio
  const organizations: NormalizedOrganizationCredit[] = [];
  const seenOrg = new Set<string>();
  for (const comp of (detail.production_companies ?? []).slice(0, 2)) {
    const name = collapseWs(comp.name ?? "");
    if (!comp.id || !name) continue;
    const slug = slugifyOrganizationName(name);
    if (seenOrg.has(slug)) continue;
    seenOrg.add(slug);
    organizations.push({
      slug,
      name,
      nativeName: null,
      orgType: "studio",
      country: validCountryCode(comp.origin_country),
      role: "studio",
      isPrimary: organizations.length === 0,
      externalId: {
        provider: "tmdb",
        externalId: `company-${comp.id}`,
        externalUrl: `https://www.themoviedb.org/company/${comp.id}`,
      },
    });
  }

  // Characters: up to 5 clean non-generic top-billed cast characters (no invented bios)
  const castSorted = [...(detail.credits?.cast ?? [])].sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999)
  );
  const characters = collectNormalizedCharacters(
    castSorted.map((member, idx) => ({
      rawCharacter: member.character,
      isLeadMovie: (member.order ?? idx) === 0,
    })),
    5
  );

  const collInfo = resolveCollectionChronology(detail.id, collection);
  const relations: NormalizedVerifiedRelation[] = collInfo.relation
    ? [collInfo.relation]
    : [];
  const prequelExternalIds = collInfo.predecessor
    ? [`movie-${collInfo.predecessor.id}`]
    : [];

  const payloadSha256 = createHash("sha256")
    .update(JSON.stringify(detail))
    .digest("hex");

  return {
    provider: "tmdb",
    providerExternalId: `movie-${detail.id}`,
    payloadSha256,
    categorySlug: "movies",
    slug: slugifyAscii(title),
    title,
    originalTitle,
    alternativeTitles: altTitles,
    sortTitle: computeSortTitle(title),
    releaseYear,
    releaseDate,
    endYear: null,
    originCountry,
    originalLanguage,
    status: mapMovieStatus(detail.status, releaseYear),
    durationOrLength: buildMovieDuration(detail.runtime),
    ratingScore,
    popularity:
      typeof detail.popularity === "number" ? Math.round(detail.popularity) : null,
    isSequelInstallment: collInfo.indexInCollection > 0,
    hasSeasonMarker: false,
    prequelExternalIds,
    tagline,
    synopsis,
    attributes: {
      artwork: {
        accentFrom: palette.accentFrom,
        accentTo: palette.accentTo,
        glow: palette.glow,
        motif,
      },
      sourceFormat: "MOVIE",
    },
    externalIdentifiers,
    genres,
    creators,
    organizations,
    characters,
    relations,
    ambiguousRelations: [],
  };
}

export function normalizeTmdbTv(detail: TmdbTvDetail): NormalizedWorkCandidate {
  const title = collapseWs(detail.name || detail.original_name || `TMDB TV ${detail.id}`);
  const originalTitleRaw = detail.original_name ? collapseWs(detail.original_name) : null;
  const originalTitle =
    originalTitleRaw && originalTitleRaw !== title ? originalTitleRaw : null;
  const altTitles = Array.from(
    new Set([title, originalTitleRaw ?? ""].filter(Boolean))
  );

  const releaseDate = normalizeIsoDate(detail.first_air_date);
  const releaseYear = parseYear(detail.first_air_date);
  const endYearRaw =
    detail.in_production || (detail.status ?? "").toLowerCase() === "returning series"
      ? null
      : parseYear(detail.last_air_date);
  const endYear =
    endYearRaw !== null && releaseYear !== null && endYearRaw === releaseYear
      ? null
      : endYearRaw;

  const originalLanguage = detail.original_language?.trim().toLowerCase() || null;
  const originCountry =
    TMDB_TV_ORIGIN_COUNTRY_OVERRIDES[detail.id] ??
    validCountryCode(detail.origin_country?.[0]) ??
    (originalLanguage ? LANGUAGE_COUNTRY_FALLBACK[originalLanguage] ?? null : null);

  const synopsis = detail.overview ? collapseWs(detail.overview) || null : null;
  const taglineRaw = detail.tagline ? collapseWs(detail.tagline) : "";
  const tagline = taglineRaw || deriveTagline(synopsis);
  const ratingScore =
    typeof detail.vote_average === "number" && detail.vote_average > 0
      ? Math.round(detail.vote_average * 10) / 10
      : null;

  const palette = CATEGORY_PALETTES["tv-series"];
  const motif = palette.motifs[detail.id % palette.motifs.length];

  const externalIdentifiers = buildWorkExternalIds("tv-series", detail.id, detail.external_ids);
  const genres = mapTmdbGenres(detail.genres ?? []);

  // Creators: created_by as showrunner (up to 3), fallback to Creator/Executive Producer
  const creators: NormalizedCreatorCredit[] = [];
  const seenCr = new Set<string>();
  const pushCreator = (id: number, rawName: string, role: string, maxCount: number) => {
    if (creators.length >= maxCount) return;
    const name = collapseWs(rawName ?? "");
    if (!id || !name) return;
    const slug = slugifyAscii(name);
    const key = `${slug}::${role}`;
    if (seenCr.has(key)) return;
    seenCr.add(key);
    creators.push({
      slug,
      name,
      nativeName: null,
      country: null, // Never inherit work origin_country
      role,
      isPrimary: creators.length === 0,
      billingOrder: creators.length,
      externalId: {
        provider: "tmdb",
        externalId: `person-${id}`,
        externalUrl: `https://www.themoviedb.org/person/${id}`,
      },
    });
  };

  for (const cb of detail.created_by ?? []) {
    pushCreator(cb.id, cb.name, "showrunner", 3);
  }
  if (creators.length === 0) {
    const aggCrew = detail.aggregate_credits?.crew ?? [];
    for (const m of aggCrew) {
      if (m.jobs?.some((j) => j.job === "Creator" || j.job === "Series Director")) {
        pushCreator(m.id, m.name, "showrunner", 2);
      }
    }
  }
  if (creators.length === 0) {
    for (const m of detail.credits?.crew ?? []) {
      if (m.job === "Executive Producer" || m.job === "Director") {
        pushCreator(m.id, m.name, m.job === "Director" ? "director" : "showrunner", 2);
      }
    }
  }
  if (creators.length === 0) {
    for (const fb of TMDB_TV_CREATOR_FALLBACKS[detail.id] ?? []) {
      pushCreator(fb.id, fb.name, fb.role, 2);
    }
  }

  // Organizations: primary network (up to 2, rebrand-deduplicated) + fallback production company (1)
  const organizations: NormalizedOrganizationCredit[] = [];
  const seenOrg = new Set<string>();
  for (const net of deduplicateTmdbNetworks(detail.networks ?? []).slice(0, 2)) {
    const name = net.name;
    if (!net.id || !name) continue;
    const slug = slugifyOrganizationName(name);
    if (seenOrg.has(slug)) continue;
    seenOrg.add(slug);
    organizations.push({
      slug,
      name,
      nativeName: null,
      orgType: "network",
      country: validCountryCode(net.origin_country),
      role: "network",
      isPrimary: organizations.length === 0,
      externalId: {
        provider: "tmdb",
        externalId: `network-${net.id}`,
        externalUrl: `https://www.themoviedb.org/network/${net.id}`,
      },
    });
  }
  if (organizations.length === 0) {
    for (const comp of (detail.production_companies ?? []).slice(0, 1)) {
      const name = collapseWs(comp.name ?? "");
      if (!comp.id || !name) continue;
      const slug = slugifyOrganizationName(name);
      if (seenOrg.has(slug)) continue;
      seenOrg.add(slug);
      organizations.push({
        slug,
        name,
        nativeName: null,
        orgType: "studio",
        country: validCountryCode(comp.origin_country),
        role: "studio",
        isPrimary: true,
        externalId: {
          provider: "tmdb",
          externalId: `company-${comp.id}`,
          externalUrl: `https://www.themoviedb.org/company/${comp.id}`,
        },
      });
    }
  }

  // Characters: up to 5 clean non-generic main cast characters (prefer aggregate_credits)
  const aggCast = detail.aggregate_credits?.cast ?? [];
  let rawCharList: Array<{ rawCharacter: string | null | undefined; isCoreCast?: boolean }>;
  if (aggCast.length > 0) {
    const maxEp = Math.max(0, ...aggCast.map((m) => m.total_episode_count ?? 0));
    const minEp = maxEp >= 10 ? Math.max(2, Math.floor(maxEp * 0.25)) : 0;
    const coreEp = maxEp >= 10 ? Math.floor(maxEp * 0.5) : 0;
    const eligible = aggCast.filter((m) => (m.total_episode_count ?? 0) >= minEp);
    eligible.sort((a, b) => {
      const aCore = (a.total_episode_count ?? 0) >= coreEp ? 1 : 0;
      const bCore = (b.total_episode_count ?? 0) >= coreEp ? 1 : 0;
      if (aCore !== bCore) return bCore - aCore;
      if (aCore === 1) {
        return (a.order ?? 999) - (b.order ?? 999);
      }
      const epDiff = (b.total_episode_count ?? 0) - (a.total_episode_count ?? 0);
      if (epDiff !== 0) return epDiff;
      return (a.order ?? 999) - (b.order ?? 999);
    });
    rawCharList = eligible.map((m) => ({
      rawCharacter: m.roles?.[0]?.character,
      isCoreCast: coreEp > 0 && (m.total_episode_count ?? 0) >= coreEp,
    }));
  } else {
    rawCharList = [...(detail.credits?.cast ?? [])]
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
      .map((m) => ({
        rawCharacter: m.character,
      }));
  }
  const characters = collectNormalizedCharacters(rawCharList, 5);

  const airedCounts = countAiredSeasonsAndEpisodes(
    detail.seasons,
    detail.number_of_seasons,
    detail.number_of_episodes
  );
  const statusOverride = TMDB_TV_STATUS_OVERRIDES[detail.id];
  const resolvedStatus =
    statusOverride?.status ??
    mapTvStatus(detail.status, detail.in_production, releaseYear);

  const format =
    detail.type?.toLowerCase() === "miniseries" ? "MINISERIES" : "TV_SERIES";

  const payloadSha256 = createHash("sha256")
    .update(JSON.stringify(detail))
    .digest("hex");

  return {
    provider: "tmdb",
    providerExternalId: `tv-${detail.id}`,
    payloadSha256,
    categorySlug: "tv-series",
    slug: slugifyAscii(title),
    title,
    originalTitle,
    alternativeTitles: altTitles,
    sortTitle: computeSortTitle(title),
    releaseYear,
    releaseDate,
    endYear,
    originCountry,
    originalLanguage,
    status: resolvedStatus,
    durationOrLength: buildTvDuration(
      airedCounts.seasons,
      airedCounts.episodes,
      detail.type
    ),
    ratingScore,
    popularity:
      typeof detail.popularity === "number" ? Math.round(detail.popularity) : null,
    isSequelInstallment: false,
    hasSeasonMarker: false,
    prequelExternalIds: [],
    tagline,
    synopsis,
    attributes: {
      artwork: {
        accentFrom: palette.accentFrom,
        accentTo: palette.accentTo,
        glow: palette.glow,
        motif,
      },
      sourceFormat: format,
      ...(statusOverride?.statusNote ? { statusNote: statusOverride.statusNote } : {}),
    },
    externalIdentifiers,
    genres,
    creators,
    organizations,
    characters,
    relations: (CURATED_TV_VERIFIED_RELATIONS[detail.id] ?? []).map((rel) => ({
      otherProvider: "tmdb" as const,
      otherExternalId: rel.targetExternalId,
      otherTitle: rel.targetTitle,
      otherMediaType: "TV_SERIES",
      relationType: rel.relationType,
      direction: "source_is_this" as const,
      isBidirectional: rel.isBidirectional ?? rel.relationType === "same_universe",
      rawRelationType: `CURATED_TV_${rel.relationType.toUpperCase()}`,
      explanation: rel.explanation,
      evidenceType: "editorial_citation" as const,
      evidenceSource: rel.evidenceSource,
      evidenceUrl: rel.evidenceUrl,
    })),
    ambiguousRelations: [],
  };
}

function isCandidateAlreadyIndexed(
  cand: NormalizedWorkCandidate,
  existingExtKeys: Set<string>,
  existingSlugsByCategory: Set<string>,
  existingTitleKeysByCategory: Set<string>
): boolean {
  for (const ext of cand.externalIdentifiers) {
    const key = makeWorkExtLookupKey(ext.provider, ext.externalId, cand.categorySlug);
    if (existingExtKeys.has(key)) return true;
  }
  if (existingSlugsByCategory.has(`${cand.categorySlug}::${cand.slug}`)) return true;
  const titleKey = normalizeTitleKey(cand.title);
  if (titleKey && existingTitleKeysByCategory.has(`${cand.categorySlug}::${titleKey}`)) {
    return true;
  }
  return false;
}

export function selectCuratedTmdbCandidates(params: {
  candidates: NormalizedWorkCandidate[];
  limit: number;
  includeSequels: boolean;
  existingExtKeys: Set<string>;
  existingSlugsByCategory?: Set<string>;
  existingTitleKeysByCategory?: Set<string>;
}): { selected: NormalizedWorkCandidate[]; deferredSequels: DeferredSequelEntry[] } {
  const {
    candidates,
    limit,
    includeSequels,
    existingExtKeys,
    existingSlugsByCategory = new Set<string>(),
    existingTitleKeysByCategory = new Set<string>(),
  } = params;

  if (includeSequels) {
    return { selected: candidates.slice(0, limit), deferredSequels: [] };
  }

  const poolTmdbMovieIds = new Set(
    candidates
      .filter((c) => c.categorySlug === "movies")
      .map((c) => c.providerExternalId)
  );

  const alreadyIndexed: NormalizedWorkCandidate[] = [];
  const preferred: NormalizedWorkCandidate[] = [];
  const deferred: NormalizedWorkCandidate[] = [];

  for (const cand of candidates) {
    if (
      isCandidateAlreadyIndexed(
        cand,
        existingExtKeys,
        existingSlugsByCategory,
        existingTitleKeysByCategory
      )
    ) {
      alreadyIndexed.push(cand);
      continue;
    }

    const predecessorAvailable =
      cand.prequelExternalIds.some(
        (id) =>
          existingExtKeys.has(makeWorkExtLookupKey("tmdb", id, "movies")) ||
          poolTmdbMovieIds.has(id)
      ) ||
      cand.relations.some((r) => {
        if (r.otherProvider !== "tmdb" || r.rawRelationType !== "COLLECTION_SEQUEL") {
          return false;
        }
        const normOther = normalizeTitleKey(r.otherTitle);
        return Boolean(normOther && existingTitleKeysByCategory.has(`movies::${normOther}`));
      });
    if (cand.isSequelInstallment && !predecessorAvailable) {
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
      reason: `Collection sequel whose immediate predecessor (${cand.prequelExternalIds.join(", ")}) is not yet indexed in KROMA or the current batch.`,
    }));

  return { selected: [...alreadyIndexed, ...newSelected], deferredSequels };
}

function tmdbGetJson<T>(
  auth: TmdbAuthConfig,
  apiPath: string,
  query: Record<string, string>,
  attempt = 0
): Promise<T> {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams(query);
    if (auth.mode === "api_key") {
      params.set("api_key", auth.credential);
    }
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "KROMA-Ingest/0.1 (read-only dry-run)",
    };
    if (auth.mode === "bearer") {
      headers.Authorization = `Bearer ${auth.credential}`;
    }
    const reqPath = `/3${apiPath}?${params.toString()}`;
    const req = https.request(
      {
        hostname: "api.themoviedb.org",
        path: reqPath,
        method: "GET",
        agent: ipv4Agent,
        headers,
        timeout: 20000,
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", async () => {
          const status = res.statusCode ?? 0;
          if ((status === 429 || status >= 500) && attempt < 3) {
            const retryAfterSec = Number(res.headers["retry-after"] ?? 0);
            const waitMs =
              retryAfterSec > 0 ? retryAfterSec * 1000 : 1200 * Math.pow(2, attempt);
            await sleep(waitMs);
            tmdbGetJson<T>(auth, apiPath, query, attempt + 1).then(resolve, reject);
            return;
          }
          if (status < 200 || status >= 300) {
            reject(
              new Error(`TMDB API ${apiPath} returned HTTP ${status}: ${raw.slice(0, 200)}`)
            );
            return;
          }
          try {
            resolve(JSON.parse(raw) as T);
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error(`TMDB API request timed out on ${apiPath}`));
    });
    req.on("error", async (err) => {
      if (attempt < 3) {
        await sleep(1000 * Math.pow(2, attempt));
        tmdbGetJson<T>(auth, apiPath, query, attempt + 1).then(resolve, reject);
      } else {
        reject(err);
      }
    });
    req.end();
  });
}

export async function fetchTmdbCategoryBatch(options: {
  category: TmdbCategorySlug;
  limit: number;
  startPage: number;
  sort?: DiscoverySortMode;
  includeSequels?: boolean;
  minScore?: number | null;
  existingExtKeys?: Set<string>;
  existingSlugsByCategory?: Set<string>;
  existingTitleKeysByCategory?: Set<string>;
  excludeExternalIds?: string[];
  includeExternalIds?: string[];
  maxPages?: number;
}): Promise<RawProviderPageResult> {
  const auth = loadTmdbConfig();
  const sortMode = options.sort ?? "curated";
  const includeSequels = options.includeSequels ?? sortMode !== "curated";
  const minScoreRaw =
    options.minScore !== undefined
      ? options.minScore
      : sortMode === "curated"
        ? 75
        : null;
  const minVoteAvg = minScoreRaw !== null ? minScoreRaw / 10 : null;

  const existingExtKeys = options.existingExtKeys ?? new Set<string>();
  const existingSlugsByCategory = options.existingSlugsByCategory ?? new Set<string>();
  const existingTitleKeysByCategory =
    options.existingTitleKeysByCategory ?? new Set<string>();
  const target = Math.max(1, Math.min(options.limit, 200));
  const maxPages = options.maxPages ?? Math.max(8, Math.ceil(target / 3));

  const isMovie = options.category === "movies";
  const scope = isMovie ? "movie" : "tv";
  const excludeIdSet = new Set(
    (options.excludeExternalIds ?? []).map((id) => id.trim().toLowerCase()).filter(Boolean)
  );
  const pinnedIdsForCategory = Array.from(
    new Set(
      (options.includeExternalIds ?? [])
        .map((id) => id.trim().toLowerCase())
        .filter((id) => id.startsWith(`${scope}-`) && !excludeIdSet.has(id))
    )
  );
  const seenPoolExternalIds = new Set<string>();
  const discoverPath = isMovie ? "/discover/movie" : "/discover/tv";
  const sortBy = sortMode === "popularity" ? "popularity.desc" : "vote_average.desc";
  const voteCountGte = isMovie
    ? sortMode === "curated"
      ? "4000"
      : "1000"
    : sortMode === "curated"
      ? target > 50
        ? "500"
        : "1500"
      : "500";
  const withoutGenres = isMovie ? "99" : "99,10763,10764,10766,10767";

  const collectionCache = new Map<number, TmdbCollectionDetail | null>();
  const pool: NormalizedWorkCandidate[] = [];
  let newPreferredCount = 0;
  let page = Math.max(1, options.startPage);
  let lastPage = page;
  let pagesFetched = 0;
  let hasNextPage = true;

  const fetchSingleTmdbCandidate = async (
    tmdbId: number
  ): Promise<NormalizedWorkCandidate | null> => {
    if (isMovie) {
      const detail = await tmdbGetJson<TmdbMovieDetail>(auth, `/movie/${tmdbId}`, {
        language: "en-US",
        append_to_response: "credits,external_ids",
      });
      let collection: TmdbCollectionDetail | null = null;
      if (detail.belongs_to_collection?.id) {
        const cid = detail.belongs_to_collection.id;
        if (!collectionCache.has(cid)) {
          await sleep(100);
          try {
            const coll = await tmdbGetJson<TmdbCollectionDetail>(
              auth,
              `/collection/${cid}`,
              { language: "en-US" }
            );
            collectionCache.set(cid, coll);
          } catch {
            collectionCache.set(cid, null);
          }
        }
        collection = collectionCache.get(cid) ?? null;
      }
      return normalizeTmdbMovie(detail, collection);
    }
    const detail = await tmdbGetJson<TmdbTvDetail>(auth, `/tv/${tmdbId}`, {
      language: "en-US",
      append_to_response: "aggregate_credits,credits,external_ids",
    });
    if (
      shouldExcludeTmdbTvItem({
        originalLanguage: detail.original_language,
        originCountries: detail.origin_country,
        genreIds: (detail.genres ?? []).map((g) => g.id),
        type: detail.type,
        overview: detail.overview,
        firstAirDate: detail.first_air_date,
        requireDetailFields: true,
      })
    ) {
      return null;
    }
    return normalizeTmdbTv(detail);
  };

  for (const extId of pinnedIdsForCategory) {
    if (includeSequels && pool.length >= target) break;
    if (!includeSequels && newPreferredCount >= target) break;
    const numericId = Number(extId.slice(scope.length + 1));
    if (!Number.isInteger(numericId) || numericId <= 0) continue;
    await sleep(100);
    const cand = await fetchSingleTmdbCandidate(numericId);
    if (!cand) continue;
    seenPoolExternalIds.add(cand.providerExternalId);
    pool.push(cand);
    if (
      !includeSequels &&
      !isCandidateAlreadyIndexed(
        cand,
        existingExtKeys,
        existingSlugsByCategory,
        existingTitleKeysByCategory
      )
    ) {
      newPreferredCount++;
    }
  }

  while (hasNextPage && pagesFetched < maxPages) {
    if (includeSequels && pool.length >= target) break;
    if (!includeSequels && newPreferredCount >= target) break;

    const query: Record<string, string> = {
      language: "en-US",
      include_adult: "false",
      sort_by: sortBy,
      "vote_count.gte": voteCountGte,
      without_genres: withoutGenres,
      page: String(page),
    };
    if (minVoteAvg !== null) {
      query["vote_average.gte"] = minVoteAvg.toFixed(1);
    }

    const discover = await tmdbGetJson<TmdbDiscoverResponse>(auth, discoverPath, query);
    pagesFetched++;
    lastPage = page;
    hasNextPage = page < discover.total_pages;

    for (const item of discover.results ?? []) {
      if (!item?.id) continue;
      const extKey = `${scope}-${item.id}`;
      if (excludeIdSet.has(extKey) || seenPoolExternalIds.has(extKey)) {
        continue;
      }
      // Avoid duplicating KROMA's anime and documentary/reality categories
      const genreIds = item.genre_ids ?? [];
      if (isMovie) {
        if (
          item.original_language === "ja" &&
          genreIds.includes(TMDB_ANIMATION_GENRE_ID)
        ) {
          continue;
        }
        if (genreIds.some((gid) => TMDB_EXCLUDED_GENRE_IDS.has(gid))) {
          continue;
        }
      } else if (
        shouldExcludeTmdbTvItem({
          originalLanguage: item.original_language,
          originCountries: item.origin_country,
          genreIds,
        })
      ) {
        continue;
      }

      await sleep(100);
      const cand = await fetchSingleTmdbCandidate(item.id);
      if (!cand) continue;
      seenPoolExternalIds.add(cand.providerExternalId);
      pool.push(cand);

      if (
        !includeSequels &&
        !isCandidateAlreadyIndexed(
          cand,
          existingExtKeys,
          existingSlugsByCategory,
          existingTitleKeysByCategory
        )
      ) {
        const predecessorInCatalogOrPool = cand.prequelExternalIds.some(
          (id) =>
            existingExtKeys.has(makeWorkExtLookupKey("tmdb", id, "movies")) ||
            pool.some((p) => p.categorySlug === "movies" && p.providerExternalId === id)
        );
        if (!cand.isSequelInstallment || predecessorInCatalogOrPool) {
          newPreferredCount++;
        }
      }

      if (includeSequels && pool.length >= target) break;
      if (!includeSequels && newPreferredCount >= target) break;
    }

    page++;
  }

  const { selected, deferredSequels } = selectCuratedTmdbCandidates({
    candidates: pool,
    limit: target,
    includeSequels,
    existingExtKeys,
    existingSlugsByCategory,
    existingTitleKeysByCategory,
  });

  return {
    provider: "tmdb",
    category: options.category,
    candidates: selected,
    deferredSequels,
    selectionPolicy: {
      sort: sortMode,
      includeSequels,
      minScore: minScoreRaw,
    },
    pagesFetched,
    startPage: options.startPage,
    lastPage,
    nextPage: lastPage + 1,
    hasNextPage,
    rateLimitRemaining: null,
  };
}
