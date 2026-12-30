/**
 * Open Library + Wikidata read-only provider adapter for KROMA books ingestion.
 *
 * SECURITY: Runs strictly via CLI (`scripts/ingest/`). NEVER import from `src/`.
 *
 * Enforces all Phase 2 & Phase 3 quality rules:
 * - Follows `/type/redirect` chains (max 3 hops, cycle detection).
 * - Dereferences edition IDs (`OL...M`) via `/books/{id}.json -> works[0].key`.
 * - Rejects low-edition translation stubs when a richer canonical work exists.
 * - Chunks Wikidata `wbgetentities` requests at <= 30 QIDs per request.
 * - Validates literary-work `P31` classes and rejects place/film/TV homonyms.
 * - Validates ISBN-13 check digit, registration group prefix, and round-trip `/isbn/` work key.
 * - Validates cover URLs through `src/lib/artwork-validation.ts` requiring `?default=false`.
 * - Never inherits work `originCountry` as author nationality (`creator.country = null`).
 * - Never stages multi-season series-level adaptations as single-book `adaptation_of`.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { validateArtworkMetadata } from "../../../src/lib/artwork-validation";
import { splitSentences } from "./anilist";
import type {
  ArtworkMotif,
  ArtworkPlateSpec,
  DbWorkStatus,
  DiscoverySortMode,
  NormalizedCreatorCredit,
  NormalizedExternalId,
  NormalizedGenre,
  NormalizedOrganizationCredit,
  NormalizedVerifiedRelation,
  NormalizedWorkCandidate,
  OpenLibraryCategorySlug,
  RawProviderPageResult,
  SkippedRelationEntry,
} from "../types";

export const OPENLIBRARY_USER_AGENT =
  "KromaCatalogIngest/1.0 (https://kroma-phi-six.vercel.app)";

const OPENLIBRARY_BASE_URL = "https://openlibrary.org";
const WIKIDATA_API_URL = "https://www.wikidata.org/w/api.php";
const WIKIDATA_BATCH_MAX = 30;
const MAX_REDIRECT_HOPS = 3;
const REQUEST_TIMEOUT_MS = 15_000;
const LIVE_REQUEST_DELAY_MS = 150;
const MIN_COVER_BYTES = 5 * 1024;
const MIN_PAGES = 30;
const MAX_PAGES = 3000;

/** Literary work Wikidata P31 classes accepted by the homonym guard. */
export const ALLOWED_LITERARY_WORK_P31 = new Set<string>([
  "Q7725634", // literary work
  "Q8261", // novel
  "Q149537", // novella
  "Q47461344", // written work
  "Q1279564", // short story collection
  "Q571", // book
  "Q1667921", // novel series (checked separately when used as P144 target)
]);

/** Non-literary Wikidata P31 classes explicitly rejected as homonyms. */
export const DISALLOWED_HOMONYM_P31 = new Set<string>([
  "Q532", // village (e.g. Wool, Dorset Q1218503)
  "Q3957", // town
  "Q515", // city
  "Q11424", // film
  "Q5398426", // television series
  "Q7889", // video game
  "Q3331189", // version, edition or translation
]);

/** Non-English ISBN-13 registration groups rejected when selecting English editions. */
const NON_ENGLISH_ISBN_PREFIXES = [
  "97910", // France
  "9782", // French
  "9783", // German
  "9784", // Japan
  "9785", // Russia
  "9787", // China
  "97883", // Poland
  "97884", // Spain
  "97888", // Italy
  "97889", // Korea
  "97911", // Korea
  "978975", // Turkey
];

/** Canonical genre slugs allowed in KROMA's 46-genre taxonomy. */
const SEEDED_BOOK_GENRE_MAP = new Map<string, NormalizedGenre[]>([
  ["science fiction", [{ slug: "sci-fi", name: "Sci-Fi" }]],
  ["sci-fi", [{ slug: "sci-fi", name: "Sci-Fi" }]],
  ["fantasy", [{ slug: "fantasy", name: "Fantasy" }]],
  ["dark fantasy", [{ slug: "dark-fantasy", name: "Dark Fantasy" }]],
  ["epic fantasy", [{ slug: "epic", name: "Epic" }, { slug: "fantasy", name: "Fantasy" }]],
  ["epic", [{ slug: "epic", name: "Epic" }]],
  ["adventure", [{ slug: "adventure", name: "Adventure" }]],
  ["action", [{ slug: "action", name: "Action" }]],
  ["classic", [{ slug: "classic", name: "Classic" }]],
  ["classics", [{ slug: "classic", name: "Classic" }]],
  ["literary", [{ slug: "literary", name: "Literary" }]],
  ["literary fiction", [{ slug: "literary", name: "Literary" }]],
  ["fiction", [{ slug: "literary", name: "Literary" }]],
  ["drama", [{ slug: "drama", name: "Drama" }]],
  ["historical", [{ slug: "historical", name: "Historical" }]],
  ["historical fiction", [{ slug: "historical", name: "Historical" }]],
  ["horror", [{ slug: "horror", name: "Horror" }]],
  ["gothic", [{ slug: "horror", name: "Horror" }]],
  ["mystery", [{ slug: "mystery", name: "Mystery" }]],
  ["detective", [{ slug: "mystery", name: "Mystery" }]],
  ["thriller", [{ slug: "thriller", name: "Thriller" }]],
  ["suspense", [{ slug: "thriller", name: "Thriller" }]],
  ["crime", [{ slug: "crime", name: "Crime" }]],
  ["romance", [{ slug: "romance", name: "Romance" }]],
  ["comedy", [{ slug: "comedy", name: "Comedy" }]],
  ["humor", [{ slug: "comedy", name: "Comedy" }]],
  ["satire", [{ slug: "comedy", name: "Comedy" }, { slug: "literary", name: "Literary" }]],
  ["cyberpunk", [{ slug: "cyberpunk", name: "Cyberpunk" }]],
  ["dystopian", [{ slug: "sci-fi", name: "Sci-Fi" }]],
  ["dystopia", [{ slug: "sci-fi", name: "Sci-Fi" }]],
  ["philosophical", [{ slug: "philosophical", name: "Philosophical" }]],
  ["philosophy", [{ slug: "philosophical", name: "Philosophical" }]],
  ["psychological", [{ slug: "psychological", name: "Psychological" }]],
  ["magic realism", [{ slug: "magical-realism", name: "Magical Realism" }]],
  ["magical realism", [{ slug: "magical-realism", name: "Magical Realism" }]],
  ["war", [{ slug: "war", name: "War" }]],
  ["western", [{ slug: "western", name: "Western" }]],
]);

const WIKIDATA_COUNTRY_TO_ISO: Record<string, string> = {
  Q30: "US",
  Q145: "GB",
  Q16: "CA",
  Q408: "AU",
  Q27: "IE",
  Q148: "CN",
  Q17: "JP",
  Q884: "KR",
  Q142: "FR",
  Q183: "DE",
  Q38: "IT",
  Q29: "ES",
  Q159: "RU",
  Q15180: "RU",
  Q36: "PL",
  Q213: "CZ",
  Q33946: "CZ",
  Q414: "AR",
  Q739: "CO",
  Q1033: "NG",
  Q668: "IN",
};

const WIKIDATA_LANG_TO_ISO: Record<string, string> = {
  Q1860: "en",
  Q7850: "zh",
  Q9192: "zh",
  Q5287: "ja",
  Q9176: "ko",
  Q150: "fr",
  Q188: "de",
  Q652: "it",
  Q1321: "es",
  Q7737: "ru",
  Q809: "pl",
  Q9056: "cs",
};

const OL_LANG_TO_ISO: Record<string, string> = {
  eng: "en",
  chi: "zh",
  zho: "zh",
  jpn: "ja",
  kor: "ko",
  fre: "fr",
  fra: "fr",
  ger: "de",
  deu: "de",
  ita: "it",
  spa: "es",
  rus: "ru",
  pol: "pl",
  cze: "cs",
  ces: "cs",
};

const MOTIFS: ArtworkMotif[] = [
  "monolith",
  "arch",
  "constellation",
  "eclipse",
  "prism",
  "waves",
];

const PALETTES: Array<{ from: string; to: string; glow: string }> = [
  { from: "#1a1f2c", to: "#2d3748", glow: "#63b3ed" },
  { from: "#23192b", to: "#3d2645", glow: "#d69e2e" },
  { from: "#132226", to: "#1f3c42", glow: "#4fd1c5" },
  { from: "#2b1b17", to: "#4a251c", glow: "#f6ad55" },
  { from: "#1c1f1a", to: "#2f3829", glow: "#9ae6b4" },
  { from: "#1e1b29", to: "#322b47", glow: "#b794f4" },
];

export type FetchLike = (
  input: string | URL,
  init?: RequestInit
) => Promise<Response>;

export interface OpenLibraryAuthorRef {
  author?: { key?: string };
  key?: string;
}

export interface OpenLibraryWorkPayload {
  key?: string;
  type?: { key?: string };
  location?: string;
  title?: string;
  description?: string | { value?: string };
  first_publish_date?: string;
  subjects?: string[];
  covers?: number[];
  authors?: OpenLibraryAuthorRef[];
  links?: Array<{ title?: string; url?: string }>;
}

export interface OpenLibraryEditionPayload {
  key?: string;
  title?: string;
  isbn_13?: string[];
  isbn_10?: string[];
  publishers?: string[];
  publish_date?: string;
  physical_format?: string;
  number_of_pages?: number;
  languages?: Array<{ key?: string }>;
  works?: Array<{ key?: string }>;
  covers?: number[];
}

export interface OpenLibraryEditionsListPayload {
  size?: number;
  entries?: OpenLibraryEditionPayload[];
}

export interface OpenLibrarySearchDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  edition_count?: number;
  language?: string[];
}

export interface OpenLibraryAuthorPayload {
  key?: string;
  name?: string;
  personal_name?: string;
}

export interface WikidataClaimValue {
  mainsnak?: {
    datavalue?: {
      type?: string;
      value?: string | { id?: string; time?: string };
    };
  };
}

export interface WikidataEntityPayload {
  id: string;
  labels?: { en?: { value?: string } };
  descriptions?: { en?: { value?: string } };
  claims?: Record<string, WikidataClaimValue[]>;
}

export interface ResolvedOpenLibraryWork {
  canonicalWorkId: string;
  redirectedFrom: string[];
  work: OpenLibraryWorkPayload;
  editionCount: number | null;
  replacedStubFrom: string | null;
}

export interface VerifiedEditionSelection {
  isbn13: string;
  edition: OpenLibraryEditionPayload;
  pages: number | null;
  publisher: string | null;
  languageIso: string | null;
}

export interface CoverValidationOutcome {
  url: string;
  valid: boolean;
  byteSize?: number;
  contentType?: string;
  reason?: string;
}

export interface OpenLibraryBatchOptions {
  category: OpenLibraryCategorySlug;
  limit: number;
  startPage: number;
  sort: DiscoverySortMode;
  includeSequels: boolean;
  minScore: number | null;
  existingExtKeys?: Set<string>;
  existingSlugsByCategory?: Set<string>;
  existingTitleKeysByCategory?: Set<string>;
  excludeExternalIds?: string[];
  includeExternalIds?: string[];
  fetchFn?: FetchLike;
  manifestDir?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function collapseWs(raw: string): string {
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\s+/g, " ").trim();
}

export function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&lsquo;|&rsquo;|&apos;/gi, "'")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&hellip;/gi, "…")
    .replace(/&#(\d+);/g, (_, num: string) =>
      String.fromCodePoint(Number.parseInt(num, 10))
    )
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    );
}

export function slugifyKebab(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeOrganizationSlug(name: string): string {
  const stripped = name
    .replace(/\b(inc|incorporated|ltd|limited|plc|llc|corp|corporation|co)\.?$/gi, "")
    .trim();
  return slugifyKebab(stripped || name);
}

export function buildSortTitle(title: string): string {
  return collapseWs(title).replace(/^(?:the|a|an)\s+/i, "") || collapseWs(title);
}

export function parseReleaseYear(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const m = String(raw).match(/\b(1[0-9]{3}|20[0-2][0-9]|2030)\b/);
  if (!m) return null;
  const yr = Number(m[1]);
  return yr >= 1000 && yr <= 2030 ? yr : null;
}

export function cleanOpenLibraryDescription(
  raw: string | { value?: string } | null | undefined
): string | null {
  const text = typeof raw === "string" ? raw : raw?.value ?? "";
  if (!text.trim()) return null;

  let cleaned = text.replace(/\r\n/g, "\n");
  // Drop trailing source/separator blocks commonly appended by Open Library editors
  cleaned = cleaned.replace(/\n\s*-{3,}[\s\S]*$/m, "");
  cleaned = cleaned.replace(/\(\[source\]\[[^\]]*\]\)/gi, "");
  cleaned = cleaned.replace(/\[source\]/gi, "");
  // Convert Markdown links [label](url) -> label
  cleaned = cleaned.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/gi, "$1");
  // Strip reference-style link definitions like [1]: https://...
  cleaned = cleaned.replace(/^\s*\[[^\]]+\]:\s*https?:\/\/\S+.*$/gim, "");
  // Remove bare URLs and HTML tags
  cleaned = cleaned.replace(/https?:\/\/\S+/gi, "");
  cleaned = cleaned.replace(/<[^>]+>/g, " ");
  // Remove leftover bold/italic markers
  cleaned = cleaned.replace(/[*_`]+/g, "");
  cleaned = decodeHtmlEntities(cleaned);
  cleaned = collapseWs(cleaned);
  cleaned = cleaned.replace(/\s+([,.;:!?])/g, "$1");
  return cleaned.length > 0 ? cleaned : null;
}

export function extractBookTagline(synopsis: string | null): string | null {
  if (!synopsis) return null;
  const sentences = splitSentences(synopsis);
  if (sentences.length === 0) return null;
  const first = collapseWs(sentences[0]);
  return first.length >= 12 && first.length <= 240 ? first : null;
}

export function isValidIsbn13(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const isbn = raw.replace(/[^0-9]/g, "");
  if (!/^\d{13}$/.test(isbn)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(isbn[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(isbn[12]);
}

export function isAllowedIsbnPrefixForLanguage(
  isbn13: string,
  expectedLanguageIso: string
): boolean {
  const clean = isbn13.replace(/[^0-9]/g, "");
  if (expectedLanguageIso !== "en") return true;
  return !NON_ENGLISH_ISBN_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

export function mapSubjectsToSeededGenres(
  subjects: string[] | undefined,
  explicitGenres?: NormalizedGenre[]
): NormalizedGenre[] {
  const out: NormalizedGenre[] = [];
  const seen = new Set<string>();
  const push = (g: NormalizedGenre) => {
    if (!seen.has(g.slug)) {
      seen.add(g.slug);
      out.push(g);
    }
  };
  for (const g of explicitGenres ?? []) push(g);
  if (out.length > 0) return out.slice(0, 5);

  for (const raw of subjects ?? []) {
    const key = collapseWs(raw).toLowerCase();
    const mapped = SEEDED_BOOK_GENRE_MAP.get(key);
    if (mapped) {
      for (const g of mapped) push(g);
    }
    if (out.length >= 4) break;
  }
  return out;
}

export function buildDeterministicArtworkSpec(seed: string): ArtworkPlateSpec {
  const hash = crypto.createHash("sha256").update(seed).digest();
  const palette = PALETTES[hash[0] % PALETTES.length];
  const motif = MOTIFS[hash[1] % MOTIFS.length];
  return {
    accentFrom: palette.from,
    accentTo: palette.to,
    glow: palette.glow,
    motif,
  };
}

export function extractWikidataClaimValues(
  entity: WikidataEntityPayload | undefined,
  prop: string
): string[] {
  const claims = entity?.claims?.[prop] ?? [];
  const vals: string[] = [];
  for (const c of claims) {
    const dv = c.mainsnak?.datavalue;
    if (!dv) continue;
    if (dv.type === "string" && typeof dv.value === "string") {
      vals.push(dv.value);
    } else if (
      dv.type === "wikibase-entityid" &&
      typeof dv.value === "object" &&
      dv.value?.id
    ) {
      vals.push(dv.value.id);
    } else if (
      dv.type === "time" &&
      typeof dv.value === "object" &&
      dv.value?.time
    ) {
      vals.push(dv.value.time);
    }
  }
  return vals;
}

export function isLiteraryWorkEntity(
  entity: WikidataEntityPayload | undefined
): boolean {
  const p31 = extractWikidataClaimValues(entity, "P31");
  if (p31.length === 0) return false;
  if (p31.some((q) => DISALLOWED_HOMONYM_P31.has(q))) return false;
  return p31.some((q) => ALLOWED_LITERARY_WORK_P31.has(q));
}

export function chunkIds<T>(items: T[], maxChunkSize = WIKIDATA_BATCH_MAX): T[][] {
  const size = Math.max(1, Math.min(maxChunkSize, WIKIDATA_BATCH_MAX));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function createHttpClient(fetchFn?: FetchLike) {
  const isLive = !fetchFn;
  const doFetch: FetchLike = fetchFn ?? globalThis.fetch;
  let lastRequestAt = 0;

  async function request(
    url: string,
    init?: RequestInit
  ): Promise<{ ok: boolean; status: number; res: Response }> {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (isLive && LIVE_REQUEST_DELAY_MS > 0) {
        const elapsed = Date.now() - lastRequestAt;
        if (elapsed < LIVE_REQUEST_DELAY_MS) {
          await sleep(LIVE_REQUEST_DELAY_MS - elapsed);
        }
        lastRequestAt = Date.now();
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const res = await doFetch(url, {
          ...init,
          headers: {
            "User-Agent": OPENLIBRARY_USER_AGENT,
            ...(init?.headers ?? {}),
          },
          redirect: "follow",
          signal: controller.signal,
        });
        clearTimeout(timer);

        // Never retry 403 anti-bot challenges or 404 responses
        if (res.status === 403 || res.status === 404) {
          return { ok: false, status: res.status, res };
        }
        if ((res.status === 429 || res.status >= 500) && attempt < maxAttempts) {
          const retryAfter = Number(res.headers.get("retry-after") ?? "");
          const backoffMs =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? retryAfter * 1000
              : 1000 * 2 ** (attempt - 1);
          await sleep(isLive ? backoffMs : 0);
          continue;
        }
        return { ok: res.ok, status: res.status, res };
      } catch (err) {
        clearTimeout(timer);
        if (attempt < maxAttempts) {
          await sleep(isLive ? 1000 * 2 ** (attempt - 1) : 0);
          continue;
        }
        throw err;
      }
    }
    throw new Error(`Request exhausted retries: ${url}`);
  }

  async function getJson<T>(url: string): Promise<{ status: number; data: T | null }> {
    const { ok, status, res } = await request(url, {
      headers: { Accept: "application/json" },
    });
    if (!ok) return { status, data: null };
    const text = await res.text();
    try {
      return { status, data: JSON.parse(text) as T };
    } catch {
      return { status, data: null };
    }
  }

  return { request, getJson };
}

export async function fetchWikidataEntitiesBatched(
  qids: string[],
  fetchFn?: FetchLike
): Promise<Map<string, WikidataEntityPayload>> {
  const unique = Array.from(new Set(qids.filter((q) => /^Q\d+$/.test(q))));
  const client = createHttpClient(fetchFn);
  const out = new Map<string, WikidataEntityPayload>();

  for (const batch of chunkIds(unique, WIKIDATA_BATCH_MAX)) {
    const url = `${WIKIDATA_API_URL}?action=wbgetentities&ids=${encodeURIComponent(
      batch.join("|")
    )}&props=labels|descriptions|claims&languages=en&format=json`;
    const { data } = await client.getJson<{
      entities?: Record<string, WikidataEntityPayload>;
    }>(url);
    for (const [id, ent] of Object.entries(data?.entities ?? {})) {
      out.set(id, ent);
    }
  }

  return out;
}

export async function resolveCanonicalOpenLibraryWork(
  rawId: string,
  options?: {
    expectedTitle?: string;
    expectedAuthor?: string;
    fetchFn?: FetchLike;
    minEditionsBeforeStubCheck?: number;
  }
): Promise<ResolvedOpenLibraryWork> {
  const client = createHttpClient(options?.fetchFn);
  const redirectedFrom: string[] = [];
  let currentId = rawId.trim().replace(/^\/(?:works|books)\//i, "").replace(/\.json$/i, "");

  // Step 1: Dereference edition IDs (OL...M) to their underlying work (OL...W)
  if (/^OL\d+M$/i.test(currentId)) {
    const edRes = await client.getJson<OpenLibraryEditionPayload>(
      `${OPENLIBRARY_BASE_URL}/books/${currentId}.json`
    );
    const workKey = edRes.data?.works?.[0]?.key;
    if (!workKey) {
      throw new Error(
        `Edition ID '${currentId}' has no parent work key in Open Library.`
      );
    }
    redirectedFrom.push(currentId);
    currentId = workKey.replace(/^\/works\//i, "");
  }

  if (!/^OL\d+W$/i.test(currentId)) {
    throw new Error(`Invalid Open Library work identifier '${rawId}'.`);
  }

  // Step 2: Follow /type/redirect chains (max 3 hops, cycle safe)
  const visited = new Set<string>();
  let work: OpenLibraryWorkPayload | null = null;
  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    if (visited.has(currentId)) {
      throw new Error(
        `Redirect cycle detected while resolving Open Library work '${rawId}': ${Array.from(
          visited
        ).join(" -> ")} -> ${currentId}`
      );
    }
    visited.add(currentId);

    const wRes = await client.getJson<OpenLibraryWorkPayload>(
      `${OPENLIBRARY_BASE_URL}/works/${currentId}.json`
    );
    if (!wRes.data) {
      throw new Error(
        `Open Library work '${currentId}' unavailable (HTTP ${wRes.status}).`
      );
    }
    if (wRes.data.type?.key === "/type/redirect") {
      if (hop === MAX_REDIRECT_HOPS) {
        throw new Error(
          `Exceeded max redirect hops (${MAX_REDIRECT_HOPS}) resolving '${rawId}'.`
        );
      }
      const nextId = (wRes.data.location ?? "").replace(/^\/works\//i, "");
      if (!/^OL\d+W$/i.test(nextId)) {
        throw new Error(
          `Invalid redirect target '${wRes.data.location}' from '${currentId}'.`
        );
      }
      redirectedFrom.push(currentId);
      currentId = nextId;
      continue;
    }
    work = wRes.data;
    break;
  }

  if (!work) {
    throw new Error(`Failed to resolve Open Library work '${rawId}'.`);
  }

  // Step 3: Check edition count & detect thin translation stubs
  const edListRes = await client.getJson<OpenLibraryEditionsListPayload>(
    `${OPENLIBRARY_BASE_URL}/works/${currentId}/editions.json?limit=5`
  );
  let editionCount: number | null =
    typeof edListRes.data?.size === "number" ? edListRes.data.size : null;
  let replacedStubFrom: string | null = null;
  const stubThreshold = options?.minEditionsBeforeStubCheck ?? 5;
  const hasDesc = Boolean(cleanOpenLibraryDescription(work.description));
  const looksLikeStub =
    options?.expectedTitle &&
    ((typeof editionCount === "number" && editionCount <= stubThreshold) || !hasDesc);

  if (looksLikeStub && options?.expectedTitle) {
    const params = new URLSearchParams({
      title: options.expectedTitle,
      limit: "10",
    });
    if (options.expectedAuthor) params.set("author", options.expectedAuthor);
    const searchRes = await client.getJson<{ docs?: OpenLibrarySearchDoc[] }>(
      `${OPENLIBRARY_BASE_URL}/search.json?${params.toString()}`
    );
    const normTarget = collapseWs(options.expectedTitle).toLowerCase();
    const candidates = (searchRes.data?.docs ?? [])
      .filter((d) => {
        if (!d.key || !/^\/works\/OL\d+W$/i.test(d.key)) return false;
        const candId = d.key.replace(/^\/works\//i, "");
        if (candId === currentId) return false;
        const candTitle = collapseWs(d.title ?? "").toLowerCase();
        const titleOk =
          candTitle === normTarget || candTitle.includes(normTarget);
        const countOk =
          typeof d.edition_count === "number" &&
          d.edition_count > Math.max((editionCount ?? 0) * 2, stubThreshold);
        return titleOk && countOk;
      })
      .sort((a, b) => (b.edition_count ?? 0) - (a.edition_count ?? 0));

    const best = candidates[0];
    if (best?.key) {
      const betterId = best.key.replace(/^\/works\//i, "");
      const betterWorkRes = await client.getJson<OpenLibraryWorkPayload>(
        `${OPENLIBRARY_BASE_URL}/works/${betterId}.json`
      );
      if (betterWorkRes.data && betterWorkRes.data.type?.key !== "/type/redirect") {
        replacedStubFrom = currentId;
        redirectedFrom.push(currentId);
        currentId = betterId;
        work = betterWorkRes.data;
        editionCount = best.edition_count ?? editionCount;
      }
    }
  }

  return {
    canonicalWorkId: currentId,
    redirectedFrom,
    work,
    editionCount,
    replacedStubFrom,
  };
}

function isAudioOrOmnibusFormat(ed: OpenLibraryEditionPayload): boolean {
  const fmt = `${ed.physical_format ?? ""} ${ed.title ?? ""}`.toLowerCase();
  return (
    fmt.includes("audio") ||
    fmt.includes("sound recording") ||
    fmt.includes("ebook collection") ||
    fmt.includes("box set")
  );
}

export async function selectCanonicalIsbn13(
  canonicalWorkId: string,
  editions: OpenLibraryEditionPayload[],
  options?: { expectedLanguageIso?: string; fetchFn?: FetchLike }
): Promise<VerifiedEditionSelection | null> {
  const client = createHttpClient(options?.fetchFn);
  const expectedLang = options?.expectedLanguageIso ?? "en";

  const ranked: Array<{
    isbn: string;
    ed: OpenLibraryEditionPayload;
    score: number;
  }> = [];

  for (const ed of editions) {
    const isbns = (ed.isbn_13 ?? []).map((x) => x.replace(/[^0-9]/g, ""));
    const langs = (ed.languages ?? []).map((l) =>
      (l.key ?? "").replace("/languages/", "")
    );
    const hasEng = langs.includes("eng");
    const isAudio = isAudioOrOmnibusFormat(ed);

    for (const isbn of isbns) {
      if (!isValidIsbn13(isbn)) continue;
      if (!isAllowedIsbnPrefixForLanguage(isbn, expectedLang)) continue;
      const prefixScore = isbn.startsWith("9780") || isbn.startsWith("9781") ? 4 : 0;
      const langScore = hasEng ? 6 : langs.length === 0 && prefixScore > 0 ? 3 : 0;
      const printScore = isAudio ? -5 : 4;
      const pubScore = ed.publishers && ed.publishers.length > 0 ? 2 : 0;
      const pagesScore =
        typeof ed.number_of_pages === "number" &&
        ed.number_of_pages >= MIN_PAGES &&
        ed.number_of_pages <= MAX_PAGES
          ? 2
          : 0;
      ranked.push({
        isbn,
        ed,
        score: prefixScore + langScore + printScore + pubScore + pagesScore,
      });
    }
  }

  ranked.sort((a, b) => b.score - a.score);

  for (const item of ranked.slice(0, 8)) {
    const verifyRes = await client.getJson<OpenLibraryEditionPayload>(
      `${OPENLIBRARY_BASE_URL}/isbn/${item.isbn}.json`
    );
    if (!verifyRes.data) continue;
    const parentKeys = (verifyRes.data.works ?? []).map((w) =>
      (w.key ?? "").replace(/^\/works\//i, "")
    );
    if (!parentKeys.includes(canonicalWorkId)) continue;

    const rawPages = verifyRes.data.number_of_pages ?? item.ed.number_of_pages;
    const pages =
      typeof rawPages === "number" && rawPages >= MIN_PAGES && rawPages <= MAX_PAGES
        ? rawPages
        : null;
    const langKey = (
      verifyRes.data.languages?.[0]?.key ??
      item.ed.languages?.[0]?.key ??
      ""
    ).replace("/languages/", "");

    return {
      isbn13: item.isbn,
      edition: verifyRes.data,
      pages,
      publisher:
        verifyRes.data.publishers?.[0] ?? item.ed.publishers?.[0] ?? null,
      languageIso: OL_LANG_TO_ISO[langKey] ?? null,
    };
  }

  return null;
}

export async function validateOpenLibraryCoverUrl(
  url: string,
  title: string,
  workId: string,
  fetchFn?: FetchLike
): Promise<CoverValidationOutcome> {
  if (!url.includes("?default=false")) {
    return {
      url,
      valid: false,
      reason: "Open Library cover URL must include '?default=false' to prevent 1x1 blank GIFs.",
    };
  }

  const metaCheck = validateArtworkMetadata({
    url,
    altText: `${title} book cover`,
    sourceName: "Open Library",
    creditLine: `Published book cover via Open Library (${workId})`,
  });
  if (!metaCheck.valid) {
    return { url, valid: false, reason: metaCheck.reason };
  }

  const client = createHttpClient(fetchFn);
  const { ok, status, res } = await client.request(url, { method: "GET" });
  if (!ok) {
    return { url, valid: false, reason: `HTTP ${status} fetching cover.` };
  }
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("image/")) {
    return {
      url,
      valid: false,
      contentType,
      reason: `Unexpected Content-Type '${contentType}'.`,
    };
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength < MIN_COVER_BYTES) {
    return {
      url,
      valid: false,
      byteSize: buf.byteLength,
      contentType,
      reason: `Cover image too small (${buf.byteLength} bytes < ${MIN_COVER_BYTES}); likely a placeholder/1x1 GIF.`,
    };
  }
  return { url, valid: true, byteSize: buf.byteLength, contentType };
}

export function normalizeOpenLibraryWork(params: {
  canonicalWorkId: string;
  work: OpenLibraryWorkPayload;
  authors?: Array<{ key: string; name: string }>;
  selectedEdition?: VerifiedEditionSelection | null;
  wikidataQid?: string | null;
  wikidataEntity?: WikidataEntityPayload;
  override?: {
    slug?: string;
    title?: string;
    originalTitle?: string | null;
    sortTitle?: string;
    releaseYear?: number | null;
    originCountry?: string | null;
    originalLanguage?: string | null;
    status?: DbWorkStatus;
    pages?: number | null;
    synopsis?: string | null;
    genres?: NormalizedGenre[];
    creators?: NormalizedCreatorCredit[];
    coverUrl?: string;
    coverCredit?: string;
    coverSourceName?: string;
    coverSourceUrl?: string;
    coverAltText?: string;
    coverWidthPx?: number;
    coverHeightPx?: number;
    relations?: NormalizedVerifiedRelation[];
    ambiguousRelations?: SkippedRelationEntry[];
  };
}): NormalizedWorkCandidate {
  const { canonicalWorkId, work, override } = params;
  const title = collapseWs(
    decodeHtmlEntities(override?.title ?? work.title ?? canonicalWorkId)
  );
  const originalTitle =
    override?.originalTitle !== undefined
      ? override.originalTitle
      : null;
  const slug = override?.slug ?? slugifyKebab(title);
  const sortTitle = override?.sortTitle ?? buildSortTitle(title);

  const releaseYear =
    override?.releaseYear !== undefined
      ? override.releaseYear
      : parseReleaseYear(work.first_publish_date);

  const wdCountryQid = extractWikidataClaimValues(
    params.wikidataEntity,
    "P495"
  )[0];
  const wdLangQid = extractWikidataClaimValues(
    params.wikidataEntity,
    "P407"
  )[0];

  const originCountry =
    override?.originCountry !== undefined
      ? override.originCountry
      : wdCountryQid
        ? WIKIDATA_COUNTRY_TO_ISO[wdCountryQid] ?? null
        : null;

  const originalLanguage =
    override?.originalLanguage !== undefined
      ? override.originalLanguage
      : wdLangQid
        ? WIKIDATA_LANG_TO_ISO[wdLangQid] ?? null
        : params.selectedEdition?.languageIso ?? null;

  const synopsis =
    override?.synopsis !== undefined
      ? cleanOpenLibraryDescription(override.synopsis)
      : cleanOpenLibraryDescription(work.description);
  const tagline = extractBookTagline(synopsis);

  const pages =
    override?.pages !== undefined
      ? override.pages
      : params.selectedEdition?.pages ?? null;
  const durationOrLength =
    typeof pages === "number" && pages >= MIN_PAGES && pages <= MAX_PAGES
      ? `${pages} Pages`
      : null;

  const status: DbWorkStatus =
    override?.status ??
    (releaseYear !== null && releaseYear < 1995 ? "classic" : "completed");

  const externalIdentifiers: NormalizedExternalId[] = [
    {
      provider: "openlibrary",
      externalId: canonicalWorkId,
      externalUrl: `${OPENLIBRARY_BASE_URL}/works/${canonicalWorkId}`,
    },
  ];
  if (params.wikidataQid) {
    externalIdentifiers.push({
      provider: "wikidata",
      externalId: params.wikidataQid,
      externalUrl: `https://www.wikidata.org/wiki/${params.wikidataQid}`,
    });
  }
  if (params.selectedEdition?.isbn13) {
    externalIdentifiers.push({
      provider: "isbn",
      externalId: params.selectedEdition.isbn13,
      externalUrl: `${OPENLIBRARY_BASE_URL}/isbn/${params.selectedEdition.isbn13}`,
    });
  }

  // Creators: NEVER inherit work originCountry as author nationality
  const creators: NormalizedCreatorCredit[] =
    override?.creators ??
    (params.authors ?? []).map((a, idx) => {
      const cleanName = collapseWs(decodeHtmlEntities(a.name));
      const authorId = a.key.replace(/^\/authors\//i, "");
      return {
        slug: slugifyKebab(cleanName),
        name: cleanName,
        nativeName: null,
        country: null,
        role: "author",
        isPrimary: idx === 0,
        billingOrder: idx,
        externalId: /^OL\d+A$/i.test(authorId)
          ? {
              provider: "openlibrary",
              externalId: authorId,
              externalUrl: `${OPENLIBRARY_BASE_URL}/authors/${authorId}`,
            }
          : null,
      };
    });

  // Primary publisher organization (normalized slug for reuse)
  const organizations: NormalizedOrganizationCredit[] = [];
  if (params.selectedEdition?.publisher) {
    const pubName = collapseWs(decodeHtmlEntities(params.selectedEdition.publisher));
    const orgSlug = normalizeOrganizationSlug(pubName);
    if (orgSlug) {
      organizations.push({
        slug: orgSlug,
        name: pubName,
        nativeName: null,
        orgType: "publisher",
        country: null,
        role: "publisher",
        isPrimary: true,
        externalId: null,
      });
    }
  }

  const genres = mapSubjectsToSeededGenres(work.subjects, override?.genres);
  const payloadSha256 = crypto
    .createHash("sha256")
    .update(`${canonicalWorkId}::${title}::${releaseYear ?? ""}`)
    .digest("hex");

  return {
    provider: "openlibrary",
    providerExternalId: canonicalWorkId,
    payloadSha256,
    categorySlug: "books",
    slug,
    title,
    originalTitle,
    alternativeTitles: originalTitle && originalTitle !== title ? [originalTitle] : [],
    sortTitle,
    releaseYear,
    releaseDate: null,
    endYear: null,
    originCountry,
    originalLanguage,
    status,
    durationOrLength,
    ratingScore: null,
    popularity: null,
    isSequelInstallment: (override?.relations ?? []).some(
      (r) => r.direction === "source_is_this" && r.relationType === "sequel_to"
    ),
    hasSeasonMarker: false,
    prequelExternalIds: [],
    tagline,
    synopsis,
    attributes: {
      artwork: buildDeterministicArtworkSpec(slug),
      sourceFormat: "Novel",
      ...(override?.coverUrl ? { coverUrl: override.coverUrl } : {}),
      ...(override?.coverCredit ? { coverCredit: override.coverCredit } : {}),
      ...(override?.coverSourceName ? { coverSourceName: override.coverSourceName } : {}),
      ...(override?.coverSourceUrl ? { coverSourceUrl: override.coverSourceUrl } : {}),
      ...(override?.coverAltText ? { coverAltText: override.coverAltText } : {}),
      ...(override?.coverWidthPx ? { coverWidthPx: override.coverWidthPx } : {}),
      ...(override?.coverHeightPx ? { coverHeightPx: override.coverHeightPx } : {}),
    },
    externalIdentifiers,
    genres,
    creators,
    organizations,
    characters: [],
    relations: override?.relations ?? [],
    ambiguousRelations: override?.ambiguousRelations ?? [],
  };
}

interface ManifestBookEntry {
  slug: string;
  title: string;
  original_title: string | null;
  sort_title: string;
  release_year: number | null;
  origin_country: string | null;
  original_language: string | null;
  status: DbWorkStatus;
  pages: number | null;
  synopsis: string | null;
  creators: Array<{
    slug: string;
    name: string;
    role: string;
    is_primary: boolean;
    billing_order: number;
  }>;
  genres: NormalizedGenre[];
  external_identifiers: Array<{
    provider: "openlibrary" | "wikidata" | "isbn";
    external_id: string;
    external_url: string;
  }>;
  openlibrary_work_id: string;
  wikidata_qid: string;
  artwork?: {
    public_url?: string;
    source_name?: string;
    source_url?: string;
    credit_line?: string;
    alt_text?: string;
    width_px?: number;
    height_px?: number;
  };
}

interface ManifestRelationshipEntry {
  source_slug: string;
  source_title: string;
  source_category: string;
  target_slug: string;
  target_title: string;
  target_category: string;
  relation_type: NormalizedVerifiedRelation["relationType"];
  is_bidirectional: boolean;
  evidence_type: NormalizedVerifiedRelation["evidenceType"];
  evidence_source: string;
  evidence_url: string;
  claim_verification_status: string;
}

interface Phase3RelationshipEvidenceFile {
  verified_connections: Array<{
    source_slug: string;
    source_title: string;
    source_wikidata_qid: string;
    target_slug: string;
    target_title: string;
    target_wikidata_qid: string;
    relation_type: NormalizedVerifiedRelation["relationType"];
    is_bidirectional: boolean;
    evidence_type: NormalizedVerifiedRelation["evidenceType"];
    evidence_source: string;
    evidence_url: string;
    rationale: string;
  }>;
  unresolved_or_deferred_connections: Array<{
    source_slug: string;
    source_title: string;
    source_wikidata_qid: string;
    target_slug: string;
    target_title: string;
    target_wikidata_qid: string;
    proposed_relation_type: string;
    verdict: string;
    rationale: string;
  }>;
}

function loadCuratedManifestRelations(
  manifestDir: string,
  booksBySlug: Map<string, ManifestBookEntry>,
  liveSlugToQid: Map<string, string>
): {
  relationsByBookSlug: Map<string, NormalizedVerifiedRelation[]>;
  ambiguousByBookSlug: Map<string, SkippedRelationEntry[]>;
} {
  const relationsByBookSlug = new Map<string, NormalizedVerifiedRelation[]>();
  const ambiguousByBookSlug = new Map<string, SkippedRelationEntry[]>();

  const addRel = (slug: string, rel: NormalizedVerifiedRelation) => {
    const arr = relationsByBookSlug.get(slug) ?? [];
    arr.push(rel);
    relationsByBookSlug.set(slug, arr);
  };
  const addAmb = (slug: string, amb: SkippedRelationEntry) => {
    const arr = ambiguousByBookSlug.get(slug) ?? [];
    arr.push(amb);
    ambiguousByBookSlug.set(slug, arr);
  };

  const relPath = path.join(manifestDir, "book-relationship-proposal.json");
  if (fs.existsSync(relPath)) {
    const relDoc = JSON.parse(fs.readFileSync(relPath, "utf8")) as {
      proposed_official_connections: ManifestRelationshipEntry[];
    };
    for (const edge of relDoc.proposed_official_connections) {
      if (edge.claim_verification_status !== "verified_wikidata_claim") continue;

      const srcBook = booksBySlug.get(edge.source_slug);
      const tgtBook = booksBySlug.get(edge.target_slug);
      const srcQid = srcBook?.wikidata_qid ?? liveSlugToQid.get(edge.source_slug);
      const tgtQid = tgtBook?.wikidata_qid ?? liveSlugToQid.get(edge.target_slug);

      if (srcBook && tgtQid) {
        addRel(edge.source_slug, {
          direction: "source_is_this",
          otherProvider: "wikidata",
          otherExternalId: tgtQid,
          otherTitle: edge.target_title,
          otherMediaType: edge.target_category.toUpperCase(),
          relationType: edge.relation_type,
          isBidirectional: edge.is_bidirectional,
          explanation: `Verified via ${edge.evidence_source}.`,
          evidenceType: edge.evidence_type,
          evidenceSource: edge.evidence_source,
          evidenceUrl: edge.evidence_url,
          rawRelationType: `WIKIDATA_${edge.relation_type.toUpperCase()}`,
        });
      } else if (tgtBook && srcQid) {
        addRel(edge.target_slug, {
          direction: "target_is_this",
          otherProvider: "wikidata",
          otherExternalId: srcQid,
          otherTitle: edge.source_title,
          otherMediaType: edge.source_category.toUpperCase(),
          relationType: edge.relation_type,
          isBidirectional: edge.is_bidirectional,
          explanation: `Verified via ${edge.evidence_source}.`,
          evidenceType: edge.evidence_type,
          evidenceSource: edge.evidence_source,
          evidenceUrl: edge.evidence_url,
          rawRelationType: `WIKIDATA_${edge.relation_type.toUpperCase()}`,
        });
      }
    }
  }

  const p3Path = path.join(manifestDir, "phase3-relationship-evidence.json");
  if (fs.existsSync(p3Path)) {
    const p3 = JSON.parse(
      fs.readFileSync(p3Path, "utf8")
    ) as Phase3RelationshipEvidenceFile;
    for (const v of p3.verified_connections) {
      if (booksBySlug.has(v.source_slug)) {
        addRel(v.source_slug, {
          direction: "source_is_this",
          otherProvider: "wikidata",
          otherExternalId: v.target_wikidata_qid,
          otherTitle: v.target_title,
          otherMediaType: "BOOKS",
          relationType: v.relation_type,
          isBidirectional: v.is_bidirectional,
          explanation: v.rationale,
          evidenceType: v.evidence_type,
          evidenceSource: v.evidence_source,
          evidenceUrl: v.evidence_url,
          rawRelationType: `PHASE3_VERIFIED_${v.relation_type.toUpperCase()}`,
        });
      }
    }
    for (const held of p3.unresolved_or_deferred_connections) {
      const targetBook = booksBySlug.get(held.target_slug);
      if (targetBook) {
        addAmb(held.target_slug, {
          fromProviderId: targetBook.openlibrary_work_id,
          fromTitle: targetBook.title,
          otherProvider: "wikidata",
          otherExternalId: held.source_wikidata_qid,
          otherTitle: held.source_title,
          rawRelationType: `HELD_SERIES_${held.proposed_relation_type.toUpperCase()}`,
          reason: `${held.verdict}: ${held.rationale}`,
        });
      }
    }
  }

  return { relationsByBookSlug, ambiguousByBookSlug };
}

function loadLiveWikidataSlugMap(cwd = process.cwd()): Map<string, string> {
  const map = new Map<string, string>();
  const worksPath = path.join(cwd, "reports", "kroma-audit", "works.json");
  if (!fs.existsSync(worksPath)) return map;
  try {
    const works = JSON.parse(fs.readFileSync(worksPath, "utf8")) as Array<{
      slug: string;
      external_identifiers?: Array<{ provider: string; external_id: string }>;
    }>;
    for (const w of works) {
      const wd = w.external_identifiers?.find((x) => x.provider === "wikidata");
      if (wd?.external_id) map.set(w.slug, wd.external_id);
    }
  } catch {
    return map;
  }
  return map;
}

export async function fetchOpenLibraryCategoryBatch(
  options: OpenLibraryBatchOptions
): Promise<RawProviderPageResult> {
  const target = Math.max(1, Math.min(options.limit, 200));
  const excluded = new Set(
    (options.excludeExternalIds ?? []).map((x) => x.toUpperCase())
  );
  const pinnedIds = (options.includeExternalIds ?? []).map((x) =>
    x.trim().replace(/^\/(?:works|books)\//i, "").toUpperCase()
  );

  const manifestDir =
    options.manifestDir ??
    path.join(process.cwd(), "reports", "kroma-book-expansion");
  const finalManifestPath = path.join(manifestDir, "final-50-books.json");

  const candidates: NormalizedWorkCandidate[] = [];
  const client = createHttpClient(options.fetchFn);

  if (pinnedIds.length === 0 && fs.existsSync(finalManifestPath)) {
    // Curated Phase 2/3 50-book manifest mode, cross-verified against live Open Library works
    const manifest = JSON.parse(
      fs.readFileSync(finalManifestPath, "utf8")
    ) as { books: ManifestBookEntry[] };
    const booksBySlug = new Map(manifest.books.map((b) => [b.slug, b]));
    const liveSlugToQid = loadLiveWikidataSlugMap();
    const { relationsByBookSlug, ambiguousByBookSlug } =
      loadCuratedManifestRelations(manifestDir, booksBySlug, liveSlugToQid);

    const selected = manifest.books
      .filter((b) => !excluded.has(b.openlibrary_work_id.toUpperCase()))
      .slice(0, target);

    for (const entry of selected) {
      const olId = entry.openlibrary_work_id;
      const wRes = await client.getJson<OpenLibraryWorkPayload>(
        `${OPENLIBRARY_BASE_URL}/works/${olId}.json`
      );
      const liveWork: OpenLibraryWorkPayload =
        wRes.data && wRes.data.type?.key !== "/type/redirect"
          ? wRes.data
          : { title: entry.title, first_publish_date: String(entry.release_year ?? "") };

      const isbnExt = entry.external_identifiers.find((x) => x.provider === "isbn");
      const selectedEdition: VerifiedEditionSelection | null = isbnExt
        ? {
            isbn13: isbnExt.external_id,
            edition: { isbn_13: [isbnExt.external_id] },
            pages: entry.pages,
            publisher: null,
            languageIso: entry.original_language,
          }
        : null;

      const authors: NormalizedCreatorCredit[] = entry.creators.map((cr) => ({
        slug: cr.slug,
        name: cr.name,
        nativeName: null,
        country: null, // NEVER inherit work origin_country as creator country
        role: cr.role || "author",
        isPrimary: cr.is_primary,
        billingOrder: cr.billing_order,
        externalId: null,
      }));

      candidates.push(
        normalizeOpenLibraryWork({
          canonicalWorkId: olId,
          work: liveWork,
          selectedEdition,
          wikidataQid: entry.wikidata_qid,
          override: {
            slug: entry.slug,
            title: entry.title,
            originalTitle: entry.original_title,
            sortTitle: entry.sort_title,
            releaseYear: entry.release_year,
            originCountry: entry.origin_country,
            originalLanguage: entry.original_language,
            status: entry.status,
            pages: entry.pages,
            synopsis: entry.synopsis,
            genres: entry.genres,
            creators: authors,
            coverUrl: entry.artwork?.public_url,
            coverCredit: entry.artwork?.credit_line,
            coverSourceName: entry.artwork?.source_name,
            coverSourceUrl: entry.artwork?.source_url,
            coverAltText: entry.artwork?.alt_text,
            coverWidthPx: entry.artwork?.width_px,
            coverHeightPx: entry.artwork?.height_px,
            relations: relationsByBookSlug.get(entry.slug) ?? [],
            ambiguousRelations: ambiguousByBookSlug.get(entry.slug) ?? [],
          },
        })
      );
    }
  } else {
    // General pinned Open Library ID mode (no local manifest required)
    const ids = pinnedIds.filter((id) => !excluded.has(id)).slice(0, target);
    const authorCache = new Map<string, string>();
    for (const rawId of ids) {
      const resolved = await resolveCanonicalOpenLibraryWork(rawId, {
        fetchFn: options.fetchFn,
      });
      const edListRes = await client.getJson<OpenLibraryEditionsListPayload>(
        `${OPENLIBRARY_BASE_URL}/works/${resolved.canonicalWorkId}/editions.json?limit=50`
      );
      const selectedEdition = await selectCanonicalIsbn13(
        resolved.canonicalWorkId,
        edListRes.data?.entries ?? [],
        { expectedLanguageIso: "en", fetchFn: options.fetchFn }
      );
      const authors: Array<{ key: string; name: string }> = [];
      for (const ref of (resolved.work.authors ?? []).slice(0, 3)) {
        const key = ref.author?.key ?? ref.key;
        if (!key) continue;
        let name = authorCache.get(key);
        if (!name) {
          const aRes = await client.getJson<OpenLibraryAuthorPayload>(
            `${OPENLIBRARY_BASE_URL}${key}.json`
          );
          name = aRes.data?.name ?? aRes.data?.personal_name ?? undefined;
          if (name) authorCache.set(key, name);
        }
        if (name) authors.push({ key, name });
      }
      candidates.push(
        normalizeOpenLibraryWork({
          canonicalWorkId: resolved.canonicalWorkId,
          work: resolved.work,
          authors,
          selectedEdition,
        })
      );
    }
  }

  return {
    provider: "openlibrary",
    category: options.category,
    candidates,
    deferredSequels: [],
    selectionPolicy: {
      sort: options.sort,
      includeSequels: options.includeSequels,
      minScore: options.minScore,
    },
    pagesFetched: 1,
    startPage: options.startPage,
    lastPage: options.startPage,
    nextPage: options.startPage + 1,
    hasNextPage: false,
    rateLimitRemaining: null,
  };
}
