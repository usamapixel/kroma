#!/usr/bin/env npx tsx
/**
 * KROMA Universal Artwork Verifier v2 (All 9 Expansion Packs)
 *
 * Verifies cover artwork in memory (HTTP 200, magic bytes, real width_px/height_px,
 * byte_size, SHA-256 uniqueness) without committing 1,000+ images into the repo.
 *
 * Supported --batch values:
 *   movies | tv-series | video-games | manga | anime | comics | audiobooks | books | podcasts
 *
 * Usage:
 *   npx tsx scripts/ingest/universal_artwork_verifier.ts \
 *     --batch movies \
 *     --input staging/gemini-handoff/04_movies_1000/movies-1000.json \
 *     --out reports/movies-artwork-verification.json
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

type BatchKind =
  | "movies"
  | "tv-series"
  | "video-games"
  | "manga"
  | "anime"
  | "comics"
  | "audiobooks"
  | "books"
  | "podcasts";

type AllowedLicenseCode =
  | "OFFICIAL COVER"
  | "official-promo"
  | "provider-api"
  | "editorial-unverified";

interface VerifiedCover {
  research_id: string;
  proposed_slug: string;
  title: string;
  status: "passed" | "failed";
  public_url: string | null;
  url: string | null;
  host: string | null;
  byte_size: number;
  bytes: number;
  width_px: number | null;
  height_px: number | null;
  sha256_hash: string | null;
  mime_type: string | null;
  source_name: string | null;
  source_url: string | null;
  license_code: AllowedLicenseCode;
  error?: string;
}

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const UA = "Mozilla/5.0 (compatible; KROMA-Artwork-Verifier/2.0)";

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const batch = get("--batch") as BatchKind | undefined;
  const input = get("--input");
  const out = get("--out");
  const concurrency = Number(get("--concurrency") ?? "12");
  if (!batch || !input || !out) {
    console.error(
      "Usage: --batch <movies|tv-series|video-games|manga|anime|comics|audiobooks|books|podcasts> --input <json> --out <json> [--concurrency 12]"
    );
    process.exit(1);
  }
  return { batch, input, out, concurrency };
}

function detectImageMime(buf: Buffer): string | null {
  if (buf.length < 16) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return null;
}

function parseImageDimensions(buf: Buffer, mime: string): { width_px: number | null; height_px: number | null } {
  try {
    if (mime === "image/png" && buf.length >= 24) {
      return { width_px: buf.readUInt32BE(16), height_px: buf.readUInt32BE(20) };
    }
    if (mime === "image/jpeg") {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) break;
        const marker = buf[i + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return { height_px: buf.readUInt16BE(i + 5), width_px: buf.readUInt16BE(i + 7) };
        }
        const segLen = buf.readUInt16BE(i + 2);
        if (segLen < 2) break;
        i += 2 + segLen;
      }
    }
    if (mime === "image/webp" && buf.length >= 30) {
      const chunk = buf.subarray(12, 16).toString("ascii");
      if (chunk === "VP8X") {
        const w = 1 + buf.readUIntLE(24, 3);
        const h = 1 + buf.readUIntLE(27, 3);
        return { width_px: w, height_px: h };
      }
      if (chunk === "VP8 " && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
        return { width_px: buf.readUInt16LE(26) & 0x3fff, height_px: buf.readUInt16LE(28) & 0x3fff };
      }
    }
  } catch {
    // Fallback to null dimensions if header is unusual
  }
  return { width_px: null, height_px: null };
}

function inferSourceMeta(url: string): { source_name: string; license_code: AllowedLicenseCode } {
  const host = new URL(url).hostname.toLowerCase();
  if (host.includes("tmdb.org")) return { source_name: "TMDB", license_code: "provider-api" };
  if (host.includes("steamstatic.com")) return { source_name: "Steam Storefront", license_code: "OFFICIAL COVER" };
  if (host.includes("mzstatic.com")) return { source_name: "Apple Media CDN", license_code: "editorial-unverified" };
  if (host.includes("anilist.co")) return { source_name: "AniList", license_code: "provider-api" };
  if (host.includes("openlibrary.org")) return { source_name: "Open Library", license_code: "editorial-unverified" };
  return { source_name: host, license_code: "editorial-unverified" };
}

async function resolveAniListCovers(malIds: number[], mediaType: "MANGA" | "ANIME"): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  const query = `
    query ($ids: [Int], $type: MediaType) {
      Page(page: 1, perPage: 50) {
        media(idMal_in: $ids, type: $type) {
          idMal
          coverImage { extraLarge large }
        }
      }
    }
  `;
  for (let i = 0; i < malIds.length; i += 50) {
    const chunk = malIds.slice(i, i + 50);
    const res = await fetch(ANILIST_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": UA },
      body: JSON.stringify({ query, variables: { ids: chunk, type: mediaType } }),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { Page?: { media?: Array<{ idMal?: number; coverImage?: { extraLarge?: string; large?: string } }> } };
      };
      for (const m of json?.data?.Page?.media ?? []) {
        const url = m?.coverImage?.extraLarge || m?.coverImage?.large;
        if (m?.idMal && url) map.set(Number(m.idMal), url);
      }
    }
    await new Promise((r) => setTimeout(r, 750));
  }
  return map;
}

async function resolveTmdbPoster(
  kind: "movie" | "tv",
  tmdbId: string,
  auth: { apiKey?: string; bearer?: string }
): Promise<string | null> {
  try {
    const url = auth.bearer
      ? `https://api.themoviedb.org/3/${kind}/${tmdbId}`
      : `https://api.themoviedb.org/3/${kind}/${tmdbId}?api_key=${auth.apiKey}`;
    const headers: Record<string, string> = { "User-Agent": UA };
    if (auth.bearer) headers.Authorization = `Bearer ${auth.bearer}`;
    const res = await fetch(url, { headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { poster_path?: string | null };
    return data?.poster_path ? `https://image.tmdb.org/t/p/w780${data.poster_path}` : null;
  } catch {
    return null;
  }
}

function loadEnvLocalKey(key: string): string {
  if (process.env[key]) return process.env[key]!;
  try {
    const txt = fs.readFileSync(path.join(process.cwd(), ".env.local"), "utf-8");
    const m = txt.match(new RegExp(`^${key}=(.*)$`, "m"));
    return m ? m[1].trim().replace(/^['"]|['"]$/g, "") : "";
  } catch {
    return "";
  }
}

async function resolveOpenLibraryWorkCovers(olid: string): Promise<string[]> {
  const urls: string[] = [];
  const seen = new Set<string>();
  const pushCoverId = (id: unknown) => {
    const n = Number(id);
    if (Number.isFinite(n) && n > 0) {
      const u = `https://covers.openlibrary.org/b/id/${Math.trunc(n)}-L.jpg?default=false`;
      if (!seen.has(u)) {
        seen.add(u);
        urls.push(u);
      }
    }
  };
  const pushIsbn = (raw: unknown) => {
    const clean = String(raw ?? "").replace(/[^0-9Xx]/g, "");
    if (clean.length === 10 || clean.length === 13) {
      const u = `https://covers.openlibrary.org/b/isbn/${clean}-L.jpg?default=false`;
      if (!seen.has(u)) {
        seen.add(u);
        urls.push(u);
      }
    }
  };

  try {
    const workRes = await fetch(`https://openlibrary.org/works/${olid}.json`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(8000),
    });
    if (workRes.ok) {
      const data = (await workRes.json()) as { covers?: unknown[] };
      for (const c of Array.isArray(data?.covers) ? data.covers : []) {
        pushCoverId(c);
        if (urls.length >= 3) break;
      }
    }
    if (urls.length === 0) {
      const edRes = await fetch(`https://openlibrary.org/works/${olid}/editions.json?limit=8`, {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(8000),
      });
      if (edRes.ok) {
        const edData = (await edRes.json()) as {
          entries?: Array<{ covers?: unknown[]; isbn_13?: unknown[] }>;
        };
        const isbns: unknown[] = [];
        for (const entry of Array.isArray(edData?.entries) ? edData.entries : []) {
          for (const c of Array.isArray(entry?.covers) ? entry.covers : []) {
            pushCoverId(c);
            if (urls.length >= 3) break;
          }
          if (urls.length >= 3) break;
          for (const isbn of Array.isArray(entry?.isbn_13) ? entry.isbn_13 : []) {
            if (isbns.length < 2) isbns.push(isbn);
          }
        }
        if (urls.length === 0) {
          for (const isbn of isbns) pushIsbn(isbn);
        }
      }
    }
  } catch {
    // Clean fallback to empty candidate list on timeout or HTTP error
  }
  return urls;
}

async function fetchAndVerifyImage(url: string): Promise<{
  bytes: number;
  sha256: string;
  mime: string;
  width_px: number | null;
  height_px: number | null;
} | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const mime = detectImageMime(buf);
    if (!mime || buf.length < 1500) return null;
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    const { width_px, height_px } = parseImageDimensions(buf, mime);
    return { bytes: buf.length, sha256, mime, width_px, height_px };
  } catch {
    return null;
  }
}

interface InputRecord {
  research_id?: string;
  proposed_slug: string;
  title?: string;
  album_title?: string;
  identifiers?: Record<string, string | number | null | undefined>;
  artwork?: {
    primary_artwork_url?: string;
    fallback_artwork_url?: string;
    high_res_candidate_url?: string;
    verified_apple_books_cover_url?: string;
  };
  sources?: unknown[];
}

async function main() {
  const { batch, input, out, concurrency } = parseArgs();
  const raw = JSON.parse(fs.readFileSync(input, "utf-8")) as InputRecord[] | { records?: InputRecord[] };
  const records: InputRecord[] = Array.isArray(raw) ? raw : (raw.records ?? []);
  const tmdbKey = loadEnvLocalKey("TMDB_API_KEY");
  const tmdbBearer = loadEnvLocalKey("TMDB_READ_ACCESS_TOKEN");

  let anilistMap = new Map<number, string>();
  if (batch === "manga" || batch === "anime") {
    const idKey = batch === "manga" ? "mal_manga_id" : "mal_anime_id";
    const malIds = records
      .map((r) => Number(r?.identifiers?.[idKey]))
      .filter((n) => Number.isFinite(n) && n > 0);
    console.log(`[${batch}] Resolving ${malIds.length} MAL IDs via batched AniList GraphQL (50/req)...`);
    anilistMap = await resolveAniListCovers(malIds, batch === "manga" ? "MANGA" : "ANIME");
    console.log(`[${batch}] AniList resolved ${anilistMap.size}/${malIds.length} cover URLs.`);
  }

  const results: VerifiedCover[] = [];
  const seenSha = new Set<string>();
  let idx = 0;

  async function worker() {
    while (idx < records.length) {
      const r = records[idx++];
      const candidates: string[] = [];

      if (batch === "manga" || batch === "anime") {
        const idKey = batch === "manga" ? "mal_manga_id" : "mal_anime_id";
        const malId = Number(r?.identifiers?.[idKey]);
        if (anilistMap.has(malId)) candidates.push(anilistMap.get(malId)!);
        if (r?.artwork?.primary_artwork_url) candidates.push(r.artwork.primary_artwork_url);
        if (r?.artwork?.fallback_artwork_url) candidates.push(r.artwork.fallback_artwork_url);
      } else if (batch === "movies" || batch === "tv-series") {
        if (r?.artwork?.primary_artwork_url) candidates.push(r.artwork.primary_artwork_url);
        const tid = batch === "movies" ? r?.identifiers?.tmdb_movie_id : r?.identifiers?.tmdb_tv_id;
        if (tid && (tmdbBearer || tmdbKey)) {
          const tmdbUrl = await resolveTmdbPoster(batch === "movies" ? "movie" : "tv", String(tid), {
            apiKey: tmdbKey,
            bearer: tmdbBearer,
          });
          if (tmdbUrl) candidates.push(tmdbUrl);
        }
      } else if (batch === "video-games") {
        if (r?.artwork?.primary_artwork_url) candidates.push(r.artwork.primary_artwork_url);
        const sid = r?.identifiers?.steam_app_id;
        if (sid) {
          candidates.push(`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${sid}/library_600x900.jpg`);
          candidates.push(`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${sid}/header.jpg`);
        }
        if (r?.artwork?.fallback_artwork_url) candidates.push(r.artwork.fallback_artwork_url);
      } else if (batch === "audiobooks" || batch === "podcasts") {
        if (r?.artwork?.primary_artwork_url) candidates.push(r.artwork.primary_artwork_url);
        if (r?.artwork?.high_res_candidate_url) candidates.push(r.artwork.high_res_candidate_url);
      } else if (batch === "books" || batch === "comics") {
        if (r?.artwork?.verified_apple_books_cover_url) candidates.push(r.artwork.verified_apple_books_cover_url);
        if (r?.artwork?.primary_artwork_url) candidates.push(r.artwork.primary_artwork_url);
        const olid = String(r?.identifiers?.openlibrary_work_id ?? r?.identifiers?.openlibrary_id ?? "").trim();
        if (/^OL\d+W$/i.test(olid)) {
          const workCoverUrls = await resolveOpenLibraryWorkCovers(olid);
          candidates.push(...workCoverUrls);
        }
        if (olid) candidates.push(`https://covers.openlibrary.org/b/olid/${olid}-L.jpg?default=false`);
        const isbn = String(r?.identifiers?.isbn13 ?? r?.identifiers?.isbn_13 ?? "").replace(/[^0-9Xx]/g, "");
        if (isbn.length === 10 || isbn.length === 13) {
          candidates.push(`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`);
        }
      }

      const uniqueCandidates = Array.from(new Set(candidates.filter(Boolean)));
      const sourcePageUrl = Array.isArray(r?.sources) && r.sources.length > 0 ? String(r.sources[0]) : null;

      let verified: VerifiedCover = {
        research_id: r.research_id ?? "",
        proposed_slug: r.proposed_slug,
        title: r.title ?? r.album_title ?? "",
        status: "failed",
        public_url: null,
        url: null,
        host: null,
        byte_size: 0,
        bytes: 0,
        width_px: null,
        height_px: null,
        sha256_hash: null,
        mime_type: null,
        source_name: null,
        source_url: sourcePageUrl,
        license_code: "editorial-unverified",
        error: "no_valid_cover_resolved",
      };

      for (const url of uniqueCandidates) {
        const check = await fetchAndVerifyImage(url);
        if (check && !seenSha.has(check.sha256)) {
          seenSha.add(check.sha256);
          const meta = inferSourceMeta(url);
          verified = {
            research_id: r.research_id ?? "",
            proposed_slug: r.proposed_slug,
            title: r.title ?? r.album_title ?? "",
            status: "passed",
            public_url: url,
            url,
            host: new URL(url).hostname,
            byte_size: check.bytes,
            bytes: check.bytes,
            width_px: check.width_px,
            height_px: check.height_px,
            sha256_hash: check.sha256,
            mime_type: check.mime,
            source_name: meta.source_name,
            source_url: sourcePageUrl ?? url,
            license_code: meta.license_code,
          };
          break;
        }
      }
      results.push(verified);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const passed = results.filter((x) => x.status === "passed");
  const hosts: Record<string, number> = {};
  for (const p of passed) hosts[p.host ?? "unknown"] = (hosts[p.host ?? "unknown"] ?? 0) + 1;

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(
    out,
    JSON.stringify(
      {
        batch,
        verified_at: new Date().toISOString(),
        total_checked: results.length,
        passed: passed.length,
        failed: results.length - passed.length,
        unique_sha256: seenSha.size,
        host_split: hosts,
        results,
      },
      null,
      2
    )
  );
  console.log(`[${batch}] DONE: ${passed.length}/${results.length} passed (${seenSha.size} unique SHA-256). Hosts:`, hosts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
