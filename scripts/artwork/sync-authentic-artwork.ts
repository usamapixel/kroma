import crypto from "node:crypto";
import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import {
  isAllowedAuthenticArtworkUrl,
  validateArtworkMetadata,
} from "../../src/lib/artwork-validation";

dns.setDefaultResultOrder("ipv4first");

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "scripts", "artwork", "output");
const CHUNKS_DIR = path.join(OUT_DIR, "chunks");
const USER_AGENT = "KROMA-Catalogue/1.0 (https://github.com/usamapixel/kroma)";

function loadEnv(): Record<string, string> {
  const envPath = path.join(ROOT, ".env.local");
  const text = fs.readFileSync(envPath, "utf8");
  const env: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) {
      env[m[1]] = m[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
  return env;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  attempts = 3,
  timeoutMs = 20000
): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers = new Headers(init.headers);
      if (!headers.has("User-Agent")) {
        headers.set("User-Agent", USER_AGENT);
      }
      const res = await fetch(url, {
        ...init,
        headers,
        signal: controller.signal,
        redirect: "follow",
      });
      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("retry-after") || "2");
        await sleep(Math.min(Math.max(retryAfter, 1), 15) * 1000);
        lastErr = new Error(`HTTP 429 for ${url}`);
        continue;
      }
      if (res.status >= 500 && i < attempts - 1) {
        await sleep(1000 * (i + 1));
        lastErr = new Error(`HTTP ${res.status} for ${url}`);
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) {
        await sleep(800 * (i + 1));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr ?? new Error(`Failed to fetch ${url}`);
}

interface ExtIdRow {
  provider: string;
  external_id: string;
  external_url: string | null;
}

interface WorkRow {
  id: string;
  slug: string;
  title: string;
  original_title: string | null;
  release_year: number | null;
  media_categories: { slug: string } | null;
  external_identifiers: ExtIdRow[];
  work_creators: Array<{
    role: string;
    is_primary: boolean;
    creators: { name: string } | null;
  }>;
  work_media_assets: Array<{
    asset_role: string;
    is_primary: boolean;
    media_assets: {
      id: string;
      storage_provider: string;
      public_url: string;
      source_name: string;
      license_code: string;
      alt_text: string;
    } | null;
  }>;
}

interface CandidateAsset {
  workId: string;
  slug: string;
  category: string;
  title: string;
  url: string;
  sourceName: string;
  sourceUrl: string;
  licenseCode: string;
  creditLine: string;
  altText: string;
  objectPosition: string;
  mimeType: string;
  byteSize: number;
  sha256Hash: string;
  widthPx: number | null;
  heightPx: number | null;
  httpStatus: number;
  matchedBy: string;
}

interface MissingWork {
  workId: string;
  slug: string;
  category: string;
  title: string;
  releaseYear: number | null;
  extIds: string[];
  reason: string;
}

function normalizeTitle(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function titlesReasonablyMatch(a: string, b: string): boolean {
  const na = normalizeTitle(a);
  const nb = normalizeTitle(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const wordsA = new Set(na.split(" ").filter((w) => w.length > 1));
  const wordsB = new Set(nb.split(" ").filter((w) => w.length > 1));
  if (wordsA.size === 0 || wordsB.size === 0) return false;
  let common = 0;
  for (const w of wordsA) if (wordsB.has(w)) common++;
  const ratio = common / Math.min(wordsA.size, wordsB.size);
  return ratio >= 0.6;
}

function getImageDimensions(buf: Buffer, mime: string): { width: number | null; height: number | null } {
  try {
    if (mime.includes("png") && buf.length >= 24) {
      return {
        width: buf.readUInt32BE(16),
        height: buf.readUInt32BE(20),
      };
    }
    if (mime.includes("jpeg") || mime.includes("jpg")) {
      let i = 2;
      while (i < buf.length - 9) {
        if (buf[i] !== 0xff) {
          i++;
          continue;
        }
        const marker = buf[i + 1];
        if (
          (marker >= 0xc0 && marker <= 0xc3) ||
          (marker >= 0xc5 && marker <= 0xc7) ||
          (marker >= 0xc9 && marker <= 0xcb) ||
          (marker >= 0xcd && marker <= 0xcf)
        ) {
          return {
            height: buf.readUInt16BE(i + 5),
            width: buf.readUInt16BE(i + 7),
          };
        }
        const len = buf.readUInt16BE(i + 2);
        if (len < 2) break;
        i += 2 + len;
      }
    }
    if (mime.includes("webp") && buf.length >= 30) {
      const chunk = buf.toString("ascii", 12, 16);
      if (chunk === "VP8X") {
        const w = 1 + buf.readUIntLE(24, 3);
        const h = 1 + buf.readUIntLE(27, 3);
        return { width: w, height: h };
      }
      if (chunk === "VP8 " && buf.length >= 30) {
        return {
          width: buf.readUInt16LE(26) & 0x3fff,
          height: buf.readUInt16LE(28) & 0x3fff,
        };
      }
      if (chunk === "VP8L" && buf.length >= 25) {
        const bits = buf.readUInt32LE(21);
        return {
          width: (bits & 0x3fff) + 1,
          height: ((bits >> 14) & 0x3fff) + 1,
        };
      }
    }
  } catch {
    // ignore malformed headers
  }
  return { width: null, height: null };
}

function getExt(work: WorkRow, provider: string): string | undefined {
  return work.external_identifiers.find((e) => e.provider === provider)?.external_id;
}

function getPrimaryCreatorName(work: WorkRow): string | undefined {
  const sorted = [...(work.work_creators ?? [])]
    .filter((wc) => wc.creators?.name)
    .sort((a, b) => (a.is_primary === b.is_primary ? 0 : a.is_primary ? -1 : 1));
  return sorted[0]?.creators?.name;
}

function sqlStr(val: string | null | undefined): string {
  if (val === null || val === undefined) return "NULL";
  return `'${val.replace(/'/g, "''")}'`;
}

async function fetchAllPublishedWorks(supabaseUrl: string, anonKey: string): Promise<WorkRow[]> {
  const select = [
    "id",
    "slug",
    "title",
    "original_title",
    "release_year",
    "media_categories!inner(slug)",
    "external_identifiers(provider, external_id, external_url)",
    "work_creators(role, is_primary, creators(name))",
    "work_media_assets(asset_role, is_primary, media_assets(id, storage_provider, public_url, source_name, license_code, alt_text))",
  ].join(",");

  const out: WorkRow[] = [];
  const pageSize = 200;
  let offset = 0;

  while (true) {
    const res = await fetchWithRetry(
      `${supabaseUrl}/rest/v1/works?select=${encodeURIComponent(select)}&is_published=eq.true&order=slug.asc`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          Range: `${offset}-${offset + pageSize - 1}`,
          "Range-Unit": "items",
        },
      }
    );
    if (!res.ok && res.status !== 206) {
      throw new Error(`Supabase fetch failed: HTTP ${res.status}`);
    }
    const rows = (await res.json()) as WorkRow[];
    out.push(...rows);
    if (rows.length < pageSize) break;
    offset += pageSize;
  }

  return out;
}

function getWikidataClaimString(entity: Record<string, unknown>, prop: string): string[] {
  const claims = entity.claims as Record<string, Array<{ mainsnak?: { datavalue?: { value?: unknown } } }>> | undefined;
  const list = claims?.[prop] ?? [];
  const vals: string[] = [];
  for (const item of list) {
    const v = item.mainsnak?.datavalue?.value;
    if (typeof v === "string" && v.trim()) vals.push(v.trim());
  }
  return vals;
}

async function fetchWikidataEntity(qid: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetchWithRetry(
      `https://www.wikidata.org/wiki/Special:EntityData/${encodeURIComponent(qid)}.json`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { entities?: Record<string, Record<string, unknown>> };
    return data.entities?.[qid] ?? null;
  } catch {
    return null;
  }
}

async function verifyAndDownloadImage(
  url: string,
  meta: {
    workId: string;
    slug: string;
    category: string;
    title: string;
    sourceName: string;
    sourceUrl: string;
    licenseCode: string;
    creditLine: string;
    altText: string;
    objectPosition: string;
    matchedBy: string;
  }
): Promise<{ ok: true; asset: CandidateAsset } | { ok: false; reason: string }> {
  const normalizedUrl = url.trim().replace(/^http:\/\//i, "https://");
  const validation = validateArtworkMetadata({
    url: normalizedUrl,
    altText: meta.altText,
    sourceName: meta.sourceName,
    creditLine: meta.creditLine,
  });
  if (!validation.valid) {
    return { ok: false, reason: validation.reason ?? "validation failed" };
  }

  try {
    const res = await fetchWithRetry(normalizedUrl, {
      headers: { Accept: "image/*,*/*;q=0.8" },
    }, 3, 25000);
    if (!res.ok) {
      return { ok: false, reason: `HTTP ${res.status} for ${normalizedUrl}` };
    }
    const contentType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("image/")) {
      return { ok: false, reason: `Non-image content-type "${contentType}" for ${normalizedUrl}` };
    }
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    if (buf.length < 3000) {
      return { ok: false, reason: `Image too small (${buf.length} bytes) for ${normalizedUrl}` };
    }
    const dims = getImageDimensions(buf, contentType);
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    return {
      ok: true,
      asset: {
        ...meta,
        url: normalizedUrl,
        mimeType: contentType,
        byteSize: buf.length,
        sha256Hash: sha256,
        widthPx: dims.width,
        heightPx: dims.height,
        httpStatus: res.status,
      },
    };
  } catch (err) {
    return { ok: false, reason: `Fetch error: ${(err as Error).message}` };
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, idx: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;
  async function run() {
    while (true) {
      const i = nextIdx++;
      if (i >= items.length) return;
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

async function resolveTmdbWork(
  work: WorkRow,
  tmdbToken: string
): Promise<{ ok: true; asset: CandidateAsset } | { ok: false; reason: string }> {
  const category = work.media_categories?.slug ?? "";
  const isMovie = category === "movies";
  const endpointType = isMovie ? "movie" : "tv";
  const tmdbHeaders = {
    Authorization: `Bearer ${tmdbToken}`,
    Accept: "application/json",
  };

  let numericId: string | undefined;
  let matchedBy = "external_id:tmdb";

  const rawTmdb = getExt(work, "tmdb");
  if (rawTmdb) {
    const m = rawTmdb.match(/^(?:movie-|tv-)?(\d+)$/);
    if (m) numericId = m[1];
  }

  let verifyTitleMatch = false;
  if (!numericId) {
    const qid = getExt(work, "wikidata");
    if (!qid) return { ok: false, reason: "No TMDB or Wikidata ID" };
    const entity = await fetchWikidataEntity(qid);
    if (!entity) return { ok: false, reason: `Wikidata fetch failed for ${qid}` };

    const prop = isMovie ? "P4947" : "P4983";
    const tmdbFromWd = getWikidataClaimString(entity, prop)[0];
    if (tmdbFromWd && /^\d+$/.test(tmdbFromWd)) {
      numericId = tmdbFromWd;
      matchedBy = `wikidata:${prop}`;
      verifyTitleMatch = true;
    } else {
      const imdbId = getWikidataClaimString(entity, "P345")[0];
      if (imdbId) {
        const findRes = await fetchWithRetry(
          `https://api.themoviedb.org/3/find/${encodeURIComponent(imdbId)}?external_source=imdb_id`,
          { headers: tmdbHeaders }
        );
        if (findRes.ok) {
          const findJson = (await findRes.json()) as {
            movie_results?: Array<{ id: number; title?: string; release_date?: string; poster_path?: string | null }>;
            tv_results?: Array<{ id: number; name?: string; first_air_date?: string; poster_path?: string | null }>;
          };
          const hit = isMovie ? findJson.movie_results?.[0] : findJson.tv_results?.[0];
          if (hit?.id) {
            numericId = String(hit.id);
            matchedBy = `wikidata:P345->tmdb_find`;
            verifyTitleMatch = true;
          }
        }
      }
    }
  }

  if (!numericId) {
    return { ok: false, reason: "Could not resolve TMDB numeric ID" };
  }

  const res = await fetchWithRetry(
    `https://api.themoviedb.org/3/${endpointType}/${numericId}`,
    { headers: tmdbHeaders }
  );
  if (!res.ok) {
    return { ok: false, reason: `TMDB /${endpointType}/${numericId} HTTP ${res.status}` };
  }
  const data = (await res.json()) as {
    title?: string;
    name?: string;
    original_title?: string;
    original_name?: string;
    release_date?: string;
    first_air_date?: string;
    poster_path?: string | null;
  };

  if (verifyTitleMatch) {
    const tmdbTitle = (isMovie ? data.title : data.name) ?? "";
    const tmdbOrig = (isMovie ? data.original_title : data.original_name) ?? "";
    const titleOk =
      titlesReasonablyMatch(work.title, tmdbTitle) ||
      titlesReasonablyMatch(work.title, tmdbOrig) ||
      (work.original_title ? titlesReasonablyMatch(work.original_title, tmdbOrig) : false);
    const dateStr = (isMovie ? data.release_date : data.first_air_date) ?? "";
    const tmdbYear = dateStr ? Number(dateStr.slice(0, 4)) : null;
    const yearOk = !work.release_year || !tmdbYear || Math.abs(work.release_year - tmdbYear) <= 1;
    if (!titleOk || !yearOk) {
      return {
        ok: false,
        reason: `TMDB mismatch for ${work.slug}: got "${tmdbTitle}" (${tmdbYear}) vs "${work.title}" (${work.release_year})`,
      };
    }
  }

  if (!data.poster_path) {
    return { ok: false, reason: `TMDB /${endpointType}/${numericId} has null poster_path` };
  }

  const posterUrl = `https://image.tmdb.org/t/p/w780${data.poster_path}`;
  return verifyAndDownloadImage(posterUrl, {
    workId: work.id,
    slug: work.slug,
    category,
    title: work.title,
    sourceName: "TMDB",
    sourceUrl: `https://www.themoviedb.org/${endpointType}/${numericId}`,
    licenseCode: "OFFICIAL PROMO",
    creditLine: "Official poster via TMDB",
    altText: `${work.title} official ${isMovie ? "theatrical poster" : "series poster"}`,
    objectPosition: "center 20%",
    matchedBy,
  });
}

async function resolveAniListBatch(
  works: WorkRow[],
  mediaType: "ANIME" | "MANGA"
): Promise<Map<string, { ok: true; asset: CandidateAsset } | { ok: false; reason: string }>> {
  const results = new Map<string, { ok: true; asset: CandidateAsset } | { ok: false; reason: string }>();
  const idToWork = new Map<number, WorkRow>();
  const allIds: number[] = [];

  for (const work of works) {
    const raw = getExt(work, "anilist");
    if (!raw) {
      results.set(work.id, { ok: false, reason: "Missing anilist external ID" });
      continue;
    }
    const m = raw.match(/^(?:anime-|manga-)?(\d+)$/);
    if (!m) {
      results.set(work.id, { ok: false, reason: `Unrecognized anilist ID format: ${raw}` });
      continue;
    }
    const id = Number(m[1]);
    idToWork.set(id, work);
    allIds.push(id);
  }

  const query = `
    query ($ids: [Int], $type: MediaType) {
      Page(page: 1, perPage: 50) {
        media(id_in: $ids, type: $type) {
          id
          type
          siteUrl
          title { romaji english }
          coverImage { extraLarge large }
        }
      }
    }
  `;

  const mediaById = new Map<
    number,
    { id: number; siteUrl: string; title: { romaji?: string; english?: string }; coverImage: { extraLarge?: string; large?: string } }
  >();

  for (let i = 0; i < allIds.length; i += 25) {
    const slice = allIds.slice(i, i + 25);
    const res = await fetchWithRetry("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ query, variables: { ids: slice, type: mediaType } }),
    });
    if (!res.ok) {
      throw new Error(`AniList GraphQL HTTP ${res.status} for ${mediaType} batch`);
    }
    const json = (await res.json()) as {
      data?: {
        Page?: {
          media?: Array<{
            id: number;
            siteUrl: string;
            title: { romaji?: string; english?: string };
            coverImage: { extraLarge?: string; large?: string };
          }>;
        };
      };
    };
    for (const m of json.data?.Page?.media ?? []) {
      mediaById.set(m.id, m);
    }
    await sleep(600);
  }

  await mapWithConcurrency(allIds, 6, async (id) => {
    const work = idToWork.get(id)!;
    const hit = mediaById.get(id);
    if (!hit) {
      results.set(work.id, { ok: false, reason: `AniList ID ${id} not returned` });
      return;
    }
    const coverUrl = hit.coverImage?.extraLarge || hit.coverImage?.large;
    if (!coverUrl) {
      results.set(work.id, { ok: false, reason: `AniList ID ${id} has no coverImage` });
      return;
    }
    const verified = await verifyAndDownloadImage(coverUrl, {
      workId: work.id,
      slug: work.slug,
      category: work.media_categories?.slug ?? mediaType.toLowerCase(),
      title: work.title,
      sourceName: "AniList",
      sourceUrl: hit.siteUrl || `https://anilist.co/${mediaType.toLowerCase()}/${id}`,
      licenseCode: "OFFICIAL COVER",
      creditLine: "Official artwork via AniList",
      altText: `${work.title} official ${mediaType === "ANIME" ? "key visual" : "manga cover"}`,
      objectPosition: "center 20%",
      matchedBy: "external_id:anilist",
    });
    results.set(work.id, verified);
  });

  return results;
}

async function resolveBookWork(
  work: WorkRow
): Promise<{ ok: true; asset: CandidateAsset } | { ok: false; reason: string }> {
  const qid = getExt(work, "wikidata");
  const author = getPrimaryCreatorName(work);
  const candidateUrls: Array<{ url: string; sourceUrl: string; matchedBy: string }> = [];

  if (qid) {
    const entity = await fetchWikidataEntity(qid);
    if (entity) {
      const olids = getWikidataClaimString(entity, "P648");
      for (const olid of olids) {
        if (/^OL\d+W$/i.test(olid)) {
          const res = await fetchWithRetry(`https://openlibrary.org/works/${olid}.json`);
          if (res.ok) {
            const wJson = (await res.json()) as { covers?: number[] };
            const posCovers = (wJson.covers ?? []).filter((c) => typeof c === "number" && c > 0);
            for (const c of posCovers.slice(0, 3)) {
              candidateUrls.push({
                url: `https://covers.openlibrary.org/b/id/${c}-L.jpg?default=false`,
                sourceUrl: `https://openlibrary.org/works/${olid}`,
                matchedBy: `wikidata:P648:${olid}`,
              });
            }
          }
          // Prefer English editions as fallback if work-level cover is missing/bad
          const edRes = await fetchWithRetry(
            `https://openlibrary.org/works/${olid}/editions.json?limit=15`
          );
          if (edRes.ok) {
            const edJson = (await edRes.json()) as {
              entries?: Array<{
                covers?: number[];
                languages?: Array<{ key?: string }>;
                title?: string;
              }>;
            };
            const entries = edJson.entries ?? [];
            const engFirst = [...entries].sort((a, b) => {
              const ae = a.languages?.some((l) => l.key === "/languages/eng") ? 0 : 1;
              const be = b.languages?.some((l) => l.key === "/languages/eng") ? 0 : 1;
              return ae - be;
            });
            for (const ed of engFirst) {
              const c = (ed.covers ?? []).find((x) => typeof x === "number" && x > 0);
              if (c) {
                candidateUrls.push({
                  url: `https://covers.openlibrary.org/b/id/${c}-L.jpg?default=false`,
                  sourceUrl: `https://openlibrary.org/works/${olid}`,
                  matchedBy: `wikidata:P648:${olid}:edition`,
                });
                if (candidateUrls.length >= 6) break;
              }
            }
          }
        } else if (/^OL\d+M$/i.test(olid)) {
          candidateUrls.push({
            url: `https://covers.openlibrary.org/b/olid/${olid}-L.jpg?default=false`,
            sourceUrl: `https://openlibrary.org/books/${olid}`,
            matchedBy: `wikidata:P648:${olid}`,
          });
        }
      }

      const isbns = [
        ...getWikidataClaimString(entity, "P212"),
        ...getWikidataClaimString(entity, "P957"),
      ].map((x) => x.replace(/[^0-9Xx]/g, ""));
      for (const isbn of isbns.slice(0, 3)) {
        if (isbn.length === 10 || isbn.length === 13) {
          candidateUrls.push({
            url: `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`,
            sourceUrl: `https://openlibrary.org/isbn/${isbn}`,
            matchedBy: `wikidata:isbn:${isbn}`,
          });
        }
      }
    }
  }

  // Fallback: Open Library Search API strictly matching title + author last name
  const cleanTitle = work.title.replace(/\s*\(Novel\)\s*/i, "").trim();
  const params = new URLSearchParams({
    title: cleanTitle,
    limit: "8",
  });
  if (author) params.set("author", author);
  try {
    const sRes = await fetchWithRetry(`https://openlibrary.org/search.json?${params.toString()}`);
    if (sRes.ok) {
      const sJson = (await sRes.json()) as {
        docs?: Array<{
          key?: string;
          title?: string;
          author_name?: string[];
          cover_i?: number;
          first_publish_year?: number;
        }>;
      };
      const authorLast = author ? normalizeTitle(author).split(" ").pop() ?? "" : "";
      for (const doc of sJson.docs ?? []) {
        if (!doc.cover_i || !doc.title) continue;
        if (!titlesReasonablyMatch(cleanTitle, doc.title)) continue;
        if (authorLast) {
          const docAuthors = (doc.author_name ?? []).map(normalizeTitle).join(" ");
          if (!docAuthors.includes(authorLast)) continue;
        }
        candidateUrls.push({
          url: `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`,
          sourceUrl: doc.key ? `https://openlibrary.org${doc.key}` : `https://openlibrary.org/search`,
          matchedBy: `openlibrary:search:${doc.key ?? doc.cover_i}`,
        });
      }
    }
  } catch {
    // proceed to verify whatever candidates exist
  }

  const seen = new Set<string>();
  const reasons: string[] = [];
  for (const cand of candidateUrls) {
    if (seen.has(cand.url)) continue;
    seen.add(cand.url);
    const verified = await verifyAndDownloadImage(cand.url, {
      workId: work.id,
      slug: work.slug,
      category: "books",
      title: work.title,
      sourceName: "Open Library",
      sourceUrl: cand.sourceUrl,
      licenseCode: "OFFICIAL COVER",
      creditLine: "Published book cover via Open Library",
      altText: `${work.title} book cover`,
      objectPosition: "center",
      matchedBy: cand.matchedBy,
    });
    if (verified.ok) return verified;
    reasons.push(verified.reason);
  }

  return {
    ok: false,
    reason: reasons.length > 0 ? reasons[0] : "No Open Library cover found",
  };
}

async function resolveMusicWork(
  work: WorkRow
): Promise<{ ok: true; asset: CandidateAsset } | { ok: false; reason: string }> {
  const mbids: Array<{ id: string; matchedBy: string }> = [];
  const existingMb = getExt(work, "musicbrainz");
  if (existingMb) {
    mbids.push({ id: existingMb, matchedBy: "external_id:musicbrainz" });
  }

  const qid = getExt(work, "wikidata");
  if (qid && mbids.length === 0) {
    const entity = await fetchWikidataEntity(qid);
    if (entity) {
      for (const id of getWikidataClaimString(entity, "P436")) {
        mbids.push({ id, matchedBy: "wikidata:P436" });
      }
    }
  }

  if (mbids.length === 0) {
    await sleep(1150);
    const cleanTitle = work.title
      .replace(/\s*\(Original.*Soundtrack\)\s*/i, "")
      .trim();
    const q = `releasegroup:"${cleanTitle.replace(/"/g, "")}"`;
    const sRes = await fetchWithRetry(
      `https://musicbrainz.org/ws/2/release-group?query=${encodeURIComponent(q)}&fmt=json&limit=6`
    );
    if (sRes.ok) {
      const sJson = (await sRes.json()) as {
        "release-groups"?: Array<{
          id: string;
          title: string;
          "first-release-date"?: string;
        }>;
      };
      for (const rg of sJson["release-groups"] ?? []) {
        if (!titlesReasonablyMatch(cleanTitle, rg.title)) continue;
        const yr = rg["first-release-date"] ? Number(rg["first-release-date"].slice(0, 4)) : null;
        if (work.release_year && yr && Math.abs(work.release_year - yr) > 2) continue;
        mbids.push({ id: rg.id, matchedBy: "musicbrainz:search" });
      }
    }
  }

  const reasons: string[] = [];
  for (const { id: mbid, matchedBy } of mbids) {
    try {
      const caaRes = await fetchWithRetry(
        `https://coverartarchive.org/release-group/${encodeURIComponent(mbid)}`,
        { headers: { Accept: "application/json" } }
      );
      if (!caaRes.ok) {
        reasons.push(`CAA HTTP ${caaRes.status} for ${mbid}`);
        continue;
      }
      const caaJson = (await caaRes.json()) as {
        images?: Array<{
          front?: boolean;
          image?: string;
          thumbnails?: Record<string, string>;
        }>;
      };
      const imgs = caaJson.images ?? [];
      const chosen = imgs.find((img) => img.front === true) ?? imgs[0];
      if (!chosen) {
        reasons.push(`CAA returned no images for ${mbid}`);
        continue;
      }
      const url =
        chosen.thumbnails?.["500"] ||
        chosen.thumbnails?.large ||
        chosen.thumbnails?.["1200"] ||
        chosen.image;
      if (!url) {
        reasons.push(`CAA image missing URL for ${mbid}`);
        continue;
      }
      const verified = await verifyAndDownloadImage(url, {
        workId: work.id,
        slug: work.slug,
        category: "music",
        title: work.title,
        sourceName: "Cover Art Archive / MusicBrainz",
        sourceUrl: `https://musicbrainz.org/release-group/${mbid}`,
        licenseCode: "OFFICIAL COVER",
        creditLine: "Official album cover via Cover Art Archive",
        altText: `${work.title} official album cover`,
        objectPosition: "center",
        matchedBy,
      });
      if (verified.ok) return verified;
      reasons.push(verified.reason);
    } catch (err) {
      reasons.push(`CAA error for ${mbid}: ${(err as Error).message}`);
    }
  }

  return {
    ok: false,
    reason: reasons.length > 0 ? reasons[0] : "No MusicBrainz / Cover Art Archive match found",
  };
}

async function resolveVideoGameWork(
  work: WorkRow
): Promise<{ ok: true; asset: CandidateAsset } | { ok: false; reason: string }> {
  const qid = getExt(work, "wikidata");
  let steamIds: string[] = [];

  if (qid) {
    const entity = await fetchWikidataEntity(qid);
    if (entity) {
      steamIds = getWikidataClaimString(entity, "P1733").filter((x) => /^\d+$/.test(x));
    }
  }

  const reasons: string[] = [];
  for (const appid of steamIds) {
    const urls = [
      `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/library_600x900_2x.jpg`,
      `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/library_600x900.jpg`,
      `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/library_600x900.jpg`,
      `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`,
    ];
    for (const url of urls) {
      const verified = await verifyAndDownloadImage(url, {
        workId: work.id,
        slug: work.slug,
        category: "video-games",
        title: work.title,
        sourceName: "Steam",
        sourceUrl: `https://store.steampowered.com/app/${appid}/`,
        licenseCode: "OFFICIAL COVER",
        creditLine: "Official game cover art via Steam",
        altText: `${work.title} official game cover`,
        objectPosition: "center",
        matchedBy: `wikidata:P1733:${appid}`,
      });
      if (verified.ok) return verified;
      reasons.push(verified.reason);
    }
  }

  return {
    ok: false,
    reason:
      steamIds.length === 0
        ? "No Steam App ID (P1733) on Wikidata — needs official console/publisher cover URL"
        : reasons[0] ?? "All Steam image candidates failed",
  };
}

function writeSqlChunks(
  prefix: string,
  statements: string[],
  maxBytes = 34000
): string[] {
  const files: string[] = [];
  let batch: string[] = [];
  let size = 16;
  let chunkIdx = 1;

  const flush = () => {
    if (batch.length === 0) return;
    const filename = `${prefix}-${String(chunkIdx).padStart(2, "0")}.sql`;
    const content = `BEGIN;\n${batch.join("\n")}\nCOMMIT;\n`;
    fs.writeFileSync(path.join(CHUNKS_DIR, filename), content, "utf8");
    files.push(filename);
    batch = [];
    size = 16;
    chunkIdx++;
  };

  for (const stmt of statements) {
    const stmtBytes = Buffer.byteLength(stmt, "utf8") + 1;
    if (batch.length > 0 && size + stmtBytes > maxBytes) {
      flush();
    }
    batch.push(stmt);
    size += stmtBytes;
  }
  flush();
  return files;
}

async function main() {
  const env = loadEnv();
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const tmdbToken = env.TMDB_READ_ACCESS_TOKEN;

  if (!supabaseUrl || !anonKey || !tmdbToken) {
    throw new Error("Missing required env vars (NEXT_PUBLIC_SUPABASE_URL, publishable key, or TMDB_READ_ACCESS_TOKEN)");
  }

  fs.mkdirSync(CHUNKS_DIR, { recursive: true });
  for (const f of fs.readdirSync(CHUNKS_DIR)) {
    if (f.endsWith(".sql")) fs.unlinkSync(path.join(CHUNKS_DIR, f));
  }

  console.log("Fetching all published works from Supabase (read-only)...");
  const works = await fetchAllPublishedWorks(supabaseUrl, anonKey);
  console.log(`Fetched ${works.length} published works.`);

  const beforeAudit = {
    generatedAt: new Date().toISOString(),
    totalPublishedWorks: works.length,
    byCategory: {} as Record<string, { total: number; legacyStandIn: number; authentic: number; missing: number }>,
    legacyAssets: [] as Array<{ slug: string; category: string; url: string; sourceName: string; altText: string }>,
  };

  for (const w of works) {
    const cat = w.media_categories?.slug ?? "unknown";
    if (!beforeAudit.byCategory[cat]) {
      beforeAudit.byCategory[cat] = { total: 0, legacyStandIn: 0, authentic: 0, missing: 0 };
    }
    beforeAudit.byCategory[cat].total++;
    const assets = w.work_media_assets ?? [];
    if (assets.length === 0) {
      beforeAudit.byCategory[cat].missing++;
    } else {
      let hasAuth = false;
      for (const a of assets) {
        const ma = a.media_assets;
        if (!ma) continue;
        if (ma.storage_provider === "local_public" || ma.public_url.startsWith("/artwork/")) {
          beforeAudit.byCategory[cat].legacyStandIn++;
          beforeAudit.legacyAssets.push({
            slug: w.slug,
            category: cat,
            url: ma.public_url,
            sourceName: ma.source_name,
            altText: ma.alt_text,
          });
        } else if (isAllowedAuthenticArtworkUrl(ma.public_url)) {
          hasAuth = true;
        }
      }
      if (hasAuth) beforeAudit.byCategory[cat].authentic++;
    }
  }
  fs.writeFileSync(
    path.join(OUT_DIR, "artwork-audit-before.json"),
    JSON.stringify(beforeAudit, null, 2),
    "utf8"
  );

  const byCat = {
    movies: works.filter((w) => w.media_categories?.slug === "movies"),
    tv: works.filter((w) => w.media_categories?.slug === "tv-series"),
    anime: works.filter((w) => w.media_categories?.slug === "anime"),
    manga: works.filter((w) => w.media_categories?.slug === "manga"),
    books: works.filter((w) => w.media_categories?.slug === "books"),
    music: works.filter((w) => w.media_categories?.slug === "music"),
    games: works.filter((w) => w.media_categories?.slug === "video-games"),
  };

  console.log(
    `Breakdown: movies=${byCat.movies.length}, tv=${byCat.tv.length}, anime=${byCat.anime.length}, manga=${byCat.manga.length}, books=${byCat.books.length}, music=${byCat.music.length}, games=${byCat.games.length}`
  );

  const verifiedAssets: CandidateAsset[] = [];
  const missingWorks: MissingWork[] = [];

  const recordOutcome = (
    w: WorkRow,
    outcome: { ok: true; asset: CandidateAsset } | { ok: false; reason: string }
  ) => {
    if (outcome.ok) {
      verifiedAssets.push(outcome.asset);
    } else {
      missingWorks.push({
        workId: w.id,
        slug: w.slug,
        category: w.media_categories?.slug ?? "unknown",
        title: w.title,
        releaseYear: w.release_year,
        extIds: w.external_identifiers.map((e) => `${e.provider}:${e.external_id}`),
        reason: outcome.reason,
      });
    }
  };

  console.log("Resolving Movies & TV via TMDB...");
  const movieTvWorks = [...byCat.movies, ...byCat.tv];
  let doneTmdb = 0;
  const tmdbOutcomes = await mapWithConcurrency(movieTvWorks, 8, async (w) => {
    const out = await resolveTmdbWork(w, tmdbToken);
    doneTmdb++;
    if (doneTmdb % 50 === 0 || doneTmdb === movieTvWorks.length) {
      console.log(`  TMDB progress: ${doneTmdb}/${movieTvWorks.length}`);
    }
    return out;
  });
  movieTvWorks.forEach((w, i) => recordOutcome(w, tmdbOutcomes[i]));

  console.log("Resolving Anime via AniList...");
  const animeMap = await resolveAniListBatch(byCat.anime, "ANIME");
  for (const w of byCat.anime) {
    recordOutcome(w, animeMap.get(w.id) ?? { ok: false, reason: "Missing from AniList map" });
  }
  console.log(`  AniList Anime done: ${byCat.anime.length}`);

  console.log("Resolving Manga via AniList...");
  const mangaMap = await resolveAniListBatch(byCat.manga, "MANGA");
  for (const w of byCat.manga) {
    recordOutcome(w, mangaMap.get(w.id) ?? { ok: false, reason: "Missing from AniList map" });
  }
  console.log(`  AniList Manga done: ${byCat.manga.length}`);

  console.log("Resolving Books via Wikidata + Open Library...");
  const bookOutcomes = await mapWithConcurrency(byCat.books, 3, async (w) => resolveBookWork(w));
  byCat.books.forEach((w, i) => recordOutcome(w, bookOutcomes[i]));
  console.log(`  Books done: ${byCat.books.length}`);

  console.log("Resolving Music via MusicBrainz + Cover Art Archive...");
  const musicOutcomes: Array<{ ok: true; asset: CandidateAsset } | { ok: false; reason: string }> = [];
  for (const w of byCat.music) {
    musicOutcomes.push(await resolveMusicWork(w));
  }
  byCat.music.forEach((w, i) => recordOutcome(w, musicOutcomes[i]));
  console.log(`  Music done: ${byCat.music.length}`);

  console.log("Resolving Video Games via Wikidata + Steam...");
  const gameOutcomes = await mapWithConcurrency(byCat.games, 3, async (w) => resolveVideoGameWork(w));
  byCat.games.forEach((w, i) => recordOutcome(w, gameOutcomes[i]));
  console.log(`  Video Games done: ${byCat.games.length}`);

  // Build deduplicated media_assets INSERTs (unique sha256_hash) + work_media_assets INSERTs
  const seenSha = new Set<string>();
  const mediaAssetStmts: string[] = [];
  const workAssetStmts: string[] = [];

  for (const a of verifiedAssets) {
    if (!seenSha.has(a.sha256Hash)) {
      seenSha.add(a.sha256Hash);
      mediaAssetStmts.push(
        `INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('external_cdn', NULL, NULL, ${sqlStr(a.url)}, ${sqlStr(a.mimeType)}, ${a.widthPx ?? "NULL"}, ${a.heightPx ?? "NULL"}, ${a.byteSize}, ${sqlStr(a.sha256Hash)}, ${sqlStr(a.altText)}, ${sqlStr(a.creditLine)}, ${sqlStr(a.sourceName)}, ${sqlStr(a.sourceUrl)}, ${sqlStr(a.licenseCode)}, NULL, FALSE, ${sqlStr(a.objectPosition)}) ON CONFLICT (sha256_hash) DO NOTHING;`
      );
    }
    workAssetStmts.push(
      `INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) SELECT w.id, ma.id, 'cover', TRUE, 0 FROM public.works w, public.media_assets ma WHERE w.slug = ${sqlStr(a.slug)} AND ma.sha256_hash = ${sqlStr(a.sha256Hash)} ON CONFLICT (work_id, asset_id, asset_role) DO NOTHING;`
    );
  }

  const assetFiles = writeSqlChunks("01-media-assets", mediaAssetStmts);
  const linkFiles = writeSqlChunks("02-work-media-assets", workAssetStmts);

  const cleanupSql = `BEGIN;
DO $$
DECLARE
  v_links_del INT;
  v_assets_del INT;
BEGIN
  DELETE FROM public.work_media_assets
  WHERE asset_id IN (
    SELECT id FROM public.media_assets
    WHERE storage_provider = 'local_public' AND public_url LIKE '/artwork/%'
  );
  GET DIAGNOSTICS v_links_del = ROW_COUNT;

  IF v_links_del > 28 THEN
    RAISE EXCEPTION 'Refusing to delete % legacy work_media_assets links (expected <= 28)', v_links_del;
  END IF;

  DELETE FROM public.media_assets
  WHERE storage_provider = 'local_public' AND public_url LIKE '/artwork/%';
  GET DIAGNOSTICS v_assets_del = ROW_COUNT;

  IF v_assets_del > 28 THEN
    RAISE EXCEPTION 'Refusing to delete % legacy media_assets rows (expected <= 28)', v_assets_del;
  END IF;
END $$;
COMMIT;
`;
  fs.writeFileSync(path.join(CHUNKS_DIR, "99-remove-legacy-standins.sql"), cleanupSql, "utf8");

  const providerBreakdown: Record<string, number> = {};
  const categoryBreakdown: Record<string, { total: number; verified: number; missing: number }> = {};
  for (const w of works) {
    const cat = w.media_categories?.slug ?? "unknown";
    if (!categoryBreakdown[cat]) categoryBreakdown[cat] = { total: 0, verified: 0, missing: 0 };
    categoryBreakdown[cat].total++;
  }
  for (const a of verifiedAssets) {
    providerBreakdown[a.sourceName] = (providerBreakdown[a.sourceName] ?? 0) + 1;
    categoryBreakdown[a.category].verified++;
  }
  for (const m of missingWorks) {
    categoryBreakdown[m.category].missing++;
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    totalWorks: works.length,
    verifiedCount: verifiedAssets.length,
    uniqueAssetCount: seenSha.size,
    missingCount: missingWorks.length,
    duplicateHashCount: verifiedAssets.length - seenSha.size,
    providerBreakdown,
    categoryBreakdown,
    sqlChunks: {
      mediaAssets: assetFiles,
      workMediaAssets: linkFiles,
      cleanup: "99-remove-legacy-standins.sql",
    },
    missingWorks,
    verifiedAssets,
  };
  fs.writeFileSync(
    path.join(OUT_DIR, "artwork-manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8"
  );

  console.log("\n=== SYNC SUMMARY ===");
  console.log(JSON.stringify({
    totalWorks: works.length,
    verifiedCount: verifiedAssets.length,
    uniqueAssetCount: seenSha.size,
    missingCount: missingWorks.length,
    providerBreakdown,
    categoryBreakdown,
    assetChunks: assetFiles.length,
    linkChunks: linkFiles.length,
  }, null, 2));

  if (missingWorks.length > 0) {
    console.log("\n=== MISSING ARTWORK ===");
    for (const m of missingWorks) {
      console.log(`- [${m.category}] ${m.slug} (${m.title}): ${m.reason}`);
    }
  }
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
