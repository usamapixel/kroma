/**
 * Shared safety, deduplication, artwork verification, and transactional
 * insertion helpers for KROMA's 70,000-work catalogue expansion waves.
 *
 * Hard invariants:
 * - Never prints or leaks secrets (DATABASE_URL, tokens, API keys).
 * - Checks pg_database_size(current_database()) before & after every batch;
 *   HARD STOPS before inserting if DB exceeds 440 MB (60 MB below Supabase Free 500 MB).
 * - Verifies every cover image: ALLOWED_ARTWORK_HOSTS, HTTP 200, magic bytes,
 *   >= 1,500 bytes, valid dimensions, unique sha256_hash against live media_assets.
 * - Stages works unpublished (is_published = FALSE), then caller audits & publishes
 *   with exact rowCount assertions.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

export const DB_HARD_STOP_BYTES = 440 * 1024 * 1024; // 440 MB
export const MIN_IMAGE_BYTES = 1500;
export const UA = "Mozilla/5.0 (compatible; KROMA-Catalog-Expander/1.0)";

export const ALLOWED_ARTWORK_HOSTS = new Set([
  "image.tmdb.org",
  "s4.anilist.co",
  "covers.openlibrary.org",
  "coverartarchive.org",
  "is1-ssl.mzstatic.com",
  "shared.fastly.steamstatic.com",
  "cdn.cloudflare.steamstatic.com",
  "image.api.playstation.com",
  "cdn1.epicgames.com",
  "images.igdb.com",
  "upload.wikimedia.org",
]);

export const CATEGORY_SHORT_CODES: Record<string, string> = {
  anime: "ANM",
  manga: "MNG",
  movies: "FLM",
  "tv-series": "TVS",
  "video-games": "GME",
  books: "BOK",
  music: "MUS",
  comics: "CMX",
  audiobooks: "AUD",
  podcasts: "POD",
  documentaries: "DOC",
  "graphic-novels": "GRN",
  "light-novels": "LNV",
  manhua: "MHU",
  manhwa: "MHW",
  "visual-novels": "VNV",
  "web-novels": "WNV",
};

export interface VerifiedImage {
  publicUrl: string;
  mimeType: string;
  widthPx: number | null;
  heightPx: number | null;
  byteSize: number;
  sha256Hash: string;
  sourceName: string;
  sourceUrl: string | null;
  licenseCode: string;
  attributionRequired: boolean;
  creditLine: string;
  objectPosition?: string;
}

export interface ExpansionWorkInput {
  slug: string;
  title: string;
  originalTitle?: string | null;
  releaseYear?: number | null;
  releaseDate?: string | null; // YYYY-MM-DD
  endYear?: number | null;
  originCountry?: string | null; // 2-char ISO
  originalLanguage?: string | null;
  status: "completed" | "ongoing" | "classic" | "new_release" | "hiatus" | "cancelled";
  durationOrLength?: string | null;
  ratingScore?: number | null; // 0..10
  popularityRank?: number | null;
  tagline?: string | null;
  synopsis: string;
  editorialNote?: string | null;
  attributes?: Record<string, unknown>;
  genres?: string[];
  creators?: Array<{ name: string; nativeName?: string | null; role: string; isPrimary?: boolean }>;
  organizations?: Array<{
    name: string;
    nativeName?: string | null;
    orgType: "studio" | "publisher" | "developer" | "record_label" | "network" | "imprint" | "other";
    role: string;
    isPrimary?: boolean;
  }>;
  externalIds?: Array<{
    provider:
      | "anilist"
      | "tmdb"
      | "igdb"
      | "openlibrary"
      | "musicbrainz"
      | "wikidata"
      | "vndb"
      | "isbn"
      | "imdb"
      | "mal";
    externalId: string;
    externalUrl?: string | null;
  }>;
  image: VerifiedImage;
}

export interface LiveCatalogState {
  categoryIds: Map<string, number>;
  slugs: Set<string>;
  sha256s: Set<string>;
  extIds: Set<string>; // `${provider}:${external_id}`
  genresBySlug: Map<string, number>;
  creatorsBySlug: Map<string, string>;
  orgsBySlug: Map<string, string>;
  maxEditionByCategory: Map<string, number>;
}

export function loadEnvKey(key: string): string {
  const fromEnv = process.env[key]?.trim();
  if (fromEnv) return fromEnv;
  const envLocalPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envLocalPath)) return "";
  const content = fs.readFileSync(envLocalPath, "utf-8");
  const match = content.match(new RegExp(`^${key}=(.*)$`, "m"));
  if (!match) return "";
  return match[1].trim().replace(/^(['"])(.*)\1$/, "$2").trim();
}

export function createDbClient(): Client {
  const connectionString = loadEnvKey("DATABASE_URL");
  if (!connectionString) {
    throw new Error("DATABASE_URL missing from environment and .env.local");
  }
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });
  // Prevent unhandled 'error' events when idle sockets reset
  client.on("error", () => {});
  return client;
}

function isTransientDbError(err: unknown): boolean {
  const e = err as { code?: string; message?: string };
  const code = e?.code ?? "";
  const msg = e?.message ?? "";
  return (
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "ENOTFOUND" ||
    code === "EPIPE" ||
    code === "57P01" ||
    code === "57P02" ||
    code === "57P03" ||
    code === "40P01" ||
    code === "40001" ||
    /Connection terminated unexpectedly|server closed the connection|socket hang up|read ECONNRESET/i.test(
      msg
    )
  );
}

export async function withFreshDbClient<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const MAX_ATTEMPTS = 3;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const client = createDbClient();
    try {
      await client.connect();
      return await fn(client);
    } catch (err) {
      lastErr = err;
      if (isTransientDbError(err) && attempt < MAX_ATTEMPTS) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[DB] transient error (${msg}), retrying ${attempt}/${MAX_ATTEMPTS}...`);
        await new Promise((r) => setTimeout(r, 2000 * attempt));
        continue;
      }
      throw err;
    } finally {
      await client.end().catch(() => {});
    }
  }
  throw lastErr;
}

export function slugify(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96)
    .replace(/-+$/, "");
}

export function makeSortTitle(title: string): string {
  return title.replace(/^(the|a|an)\s+/i, "").trim() || title;
}

export function cleanSynopsis(raw: string | null | undefined): string {
  if (!raw) return "";
  let s = raw
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\(Source:[^)]*\)/gi, "")
    .replace(/\[Written by[^\]]*\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > 600) {
    const cut = s.slice(0, 597);
    const lastSpace = cut.lastIndexOf(" ");
    s = (lastSpace > 360 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\s]+$/, "") + "...";
  }
  return s;
}

export function normalizeIso2(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const t = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(t) ? t : null;
}

export function detectImageMime(buf: Buffer): string | null {
  if (buf.length < 16) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function parseImageDimensions(
  buf: Buffer,
  mime: string
): { widthPx: number | null; heightPx: number | null } {
  try {
    if (mime === "image/png" && buf.length >= 24) {
      return { widthPx: buf.readUInt32BE(16), heightPx: buf.readUInt32BE(20) };
    }
    if (mime === "image/jpeg") {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) break;
        const marker = buf[i + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return { heightPx: buf.readUInt16BE(i + 5), widthPx: buf.readUInt16BE(i + 7) };
        }
        const segLen = buf.readUInt16BE(i + 2);
        if (segLen < 2) break;
        i += 2 + segLen;
      }
    }
    if (mime === "image/webp" && buf.length >= 30) {
      const chunk = buf.subarray(12, 16).toString("ascii");
      if (chunk === "VP8X") {
        return {
          widthPx: 1 + buf.readUIntLE(24, 3),
          heightPx: 1 + buf.readUIntLE(27, 3),
        };
      }
      if (chunk === "VP8 " && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
        return {
          widthPx: buf.readUInt16LE(26) & 0x3fff,
          heightPx: buf.readUInt16LE(28) & 0x3fff,
        };
      }
    }
  } catch {
    // non-fatal
  }
  return { widthPx: null, heightPx: null };
}

export function isAllowedArtworkUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_ARTWORK_HOSTS.has(host) || host.endsWith(".archive.org");
  } catch {
    return false;
  }
}

export async function fetchAndVerifyImage(
  url: string,
  meta: {
    sourceName: string;
    sourceUrl?: string | null;
    licenseCode: string;
    attributionRequired?: boolean;
    creditLine: string;
    objectPosition?: string;
    timeoutMs?: number;
    minWidthPx?: number;
    minHeightPx?: number;
  }
): Promise<VerifiedImage | null> {
  if (!isAllowedArtworkUrl(url)) return null;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "image/avif,image/webp,image/jpeg,image/png,*/*" },
      signal: AbortSignal.timeout(meta.timeoutMs ?? 12000),
    });
    if (!res.ok) return null;
    const ab = await res.arrayBuffer();
    const buf = Buffer.from(ab);
    if (buf.length < MIN_IMAGE_BYTES) return null;
    const mimeType = detectImageMime(buf);
    if (!mimeType) return null;
    const { widthPx, heightPx } = parseImageDimensions(buf, mimeType);
    if (widthPx !== null && meta.minWidthPx && widthPx < meta.minWidthPx) return null;
    if (heightPx !== null && meta.minHeightPx && heightPx < meta.minHeightPx) return null;
    const sha256Hash = crypto.createHash("sha256").update(buf).digest("hex");
    return {
      publicUrl: url,
      mimeType,
      widthPx,
      heightPx,
      byteSize: buf.length,
      sha256Hash,
      sourceName: meta.sourceName,
      sourceUrl: meta.sourceUrl ?? null,
      licenseCode: meta.licenseCode,
      attributionRequired: meta.attributionRequired ?? false,
      creditLine: meta.creditLine,
      objectPosition: meta.objectPosition ?? "center center",
    };
  } catch {
    return null;
  }
}

export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, idx: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (true) {
      const idx = next++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

export async function checkDbSizeGuard(label: string): Promise<number> {
  return withFreshDbClient(async (client) => {
    const res = await client.query<{ bytes: string; pretty: string }>(
      `SELECT pg_database_size(current_database())::text AS bytes, pg_size_pretty(pg_database_size(current_database())) AS pretty`
    );
    const bytes = Number(res.rows[0]?.bytes ?? 0);
    const mb = (bytes / (1024 * 1024)).toFixed(1);
    console.log(`[DB-SIZE] ${label}: ${res.rows[0]?.pretty} (${mb} MB / 440 MB hard stop)`);
    if (bytes >= DB_HARD_STOP_BYTES) {
      throw new Error(
        `DB_HARD_STOP: live database is ${mb} MB (>= 440 MB ceiling). Stopping immediately before further inserts.`
      );
    }
    return bytes;
  });
}

export async function loadLiveCatalogState(): Promise<LiveCatalogState> {
  return withFreshDbClient(async (client) => {
    const cats = await client.query<{ id: number; slug: string }>(`SELECT id, slug FROM public.media_categories`);
    const slugs = await client.query<{ slug: string }>(`SELECT slug FROM public.works`);
    const shas = await client.query<{ sha256_hash: string }>(
      `SELECT sha256_hash FROM public.media_assets WHERE sha256_hash IS NOT NULL`
    );
    const exts = await client.query<{ provider: string; external_id: string }>(
      `SELECT provider, external_id FROM public.external_identifiers WHERE work_id IS NOT NULL`
    );
    const genres = await client.query<{ id: number; slug: string }>(`SELECT id, slug FROM public.genres`);
    const creators = await client.query<{ id: string; slug: string }>(`SELECT id, slug FROM public.creators`);
    const orgs = await client.query<{ id: string; slug: string }>(`SELECT id, slug FROM public.organizations`);
    const eds = await client.query<{ slug: string; max_num: number | null }>(`
      SELECT mc.slug,
             MAX(NULLIF(substring(w.edition_code FROM '[0-9]+$'), '')::int) AS max_num
      FROM public.media_categories mc
      LEFT JOIN public.works w ON w.category_id = mc.id
      GROUP BY mc.slug
    `);

    const categoryIds = new Map<string, number>();
    for (const r of cats.rows) categoryIds.set(r.slug, Number(r.id));

    const genresBySlug = new Map<string, number>();
    for (const r of genres.rows) genresBySlug.set(r.slug, Number(r.id));

    const creatorsBySlug = new Map<string, string>();
    for (const r of creators.rows) creatorsBySlug.set(r.slug, r.id);

    const orgsBySlug = new Map<string, string>();
    for (const r of orgs.rows) orgsBySlug.set(r.slug, r.id);

    const maxEditionByCategory = new Map<string, number>();
    for (const r of eds.rows) maxEditionByCategory.set(r.slug, Number(r.max_num ?? 0));

    return {
      categoryIds,
      slugs: new Set(slugs.rows.map((r) => r.slug)),
      sha256s: new Set(shas.rows.map((r) => r.sha256_hash)),
      extIds: new Set(exts.rows.map((r) => `${r.provider}:${r.external_id}`)),
      genresBySlug,
      creatorsBySlug,
      orgsBySlug,
      maxEditionByCategory,
    };
  });
}

export function allocateUniqueSlug(
  baseTitle: string,
  releaseYear: number | null | undefined,
  state: LiveCatalogState
): string {
  const base = slugify(baseTitle) || "work";
  if (!state.slugs.has(base)) return base;
  if (releaseYear && releaseYear > 1800) {
    const withYear = `${base}-${releaseYear}`;
    if (!state.slugs.has(withYear)) return withYear;
  }
  for (let i = 2; i < 200; i++) {
    const cand = `${base}-${i}`;
    if (!state.slugs.has(cand)) return cand;
  }
  return `${base}-${crypto.randomBytes(3).toString("hex")}`;
}

export async function insertAndPublishBatch(
  categorySlug: string,
  works: ExpansionWorkInput[],
  state: LiveCatalogState,
  opts: { publish?: boolean; chunkLabel: string }
): Promise<{ inserted: number; published: number }> {
  if (works.length === 0) return { inserted: 0, published: 0 };
  const categoryId = state.categoryIds.get(categorySlug);
  const shortCode = CATEGORY_SHORT_CODES[categorySlug];
  if (!categoryId || !shortCode) {
    throw new Error(`Unknown categorySlug=${categorySlug}`);
  }

  await checkDbSizeGuard(`pre-${opts.chunkLabel}`);

  // Deduplicate inside batch itself
  const cleanBatch: ExpansionWorkInput[] = [];
  const batchSlugs = new Set<string>();
  const batchShas = new Set<string>();
  const batchExts = new Set<string>();
  for (const w of works) {
    if (!w.synopsis || w.synopsis.trim().length < 25) continue;
    if (state.slugs.has(w.slug) || batchSlugs.has(w.slug)) continue;
    if (state.sha256s.has(w.image.sha256Hash) || batchShas.has(w.image.sha256Hash)) continue;
    const extConflict = (w.externalIds ?? []).some(
      (e) =>
        state.extIds.has(`${e.provider}:${e.externalId}`) ||
        batchExts.has(`${e.provider}:${e.externalId}`)
    );
    if (extConflict) continue;
    batchSlugs.add(w.slug);
    batchShas.add(w.image.sha256Hash);
    for (const e of w.externalIds ?? []) batchExts.add(`${e.provider}:${e.externalId}`);
    cleanBatch.push(w);
  }
  if (cleanBatch.length === 0) {
    console.log(`[BATCH] ${opts.chunkLabel}: 0 new unique items after live dedup.`);
    return { inserted: 0, published: 0 };
  }

  let nextEd = (state.maxEditionByCategory.get(categorySlug) ?? 0) + 1;
  const edBySlug = new Map<string, string>();
  for (const w of cleanBatch) {
    edBySlug.set(w.slug, `${shortCode} · ${String(nextEd++).padStart(3, "0")}`);
  }

  const MAX_RETRIES = 3;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const client = createDbClient();
    try {
      await client.connect();
      await client.query("BEGIN");

      // 1. Bulk insert works (unpublished initially)
      const worksPayload = cleanBatch.map((w) => {
        const rating =
          w.ratingScore !== null && w.ratingScore !== undefined && Number.isFinite(w.ratingScore)
            ? Math.max(0, Math.min(10, Number(w.ratingScore.toFixed(1))))
            : null;
        return {
          slug: w.slug,
          category_id: categoryId,
          title: w.title.slice(0, 240),
          original_title: w.originalTitle ? w.originalTitle.slice(0, 240) : null,
          sort_title: makeSortTitle(w.title).slice(0, 240),
          edition_code: edBySlug.get(w.slug)!,
          release_year: w.releaseYear ?? null,
          release_date: w.releaseDate ?? null,
          end_year: w.endYear ?? null,
          origin_country: normalizeIso2(w.originCountry),
          original_language: w.originalLanguage ? w.originalLanguage.slice(0, 12) : null,
          status: w.status,
          duration_or_length: w.durationOrLength ? w.durationOrLength.slice(0, 80) : null,
          rating_score: rating,
          popularity_rank: w.popularityRank ?? null,
          tagline: w.tagline ? w.tagline.slice(0, 240) : null,
          synopsis: w.synopsis.trim(),
          editorial_note: w.editorialNote ? w.editorialNote.slice(0, 500) : null,
          attributes: w.attributes ?? {},
        };
      });

      const wRes = await client.query<{ id: string; slug: string }>(
        `INSERT INTO public.works (
           slug, category_id, title, original_title, sort_title, edition_code,
           release_year, release_date, end_year, origin_country, original_language,
           status, duration_or_length, rating_score, popularity_rank,
           tagline, synopsis, editorial_note, attributes,
           is_featured, is_trending, is_published
         )
         SELECT
           r.slug, r.category_id, r.title, r.original_title, r.sort_title, r.edition_code,
           r.release_year, r.release_date, r.end_year, r.origin_country, r.original_language,
           r.status, r.duration_or_length, r.rating_score, r.popularity_rank,
           r.tagline, r.synopsis, r.editorial_note, COALESCE(r.attributes, '{}'::jsonb),
           FALSE, FALSE, FALSE
         FROM jsonb_to_recordset($1::jsonb) AS r(
           slug text, category_id smallint, title text, original_title text, sort_title text,
           edition_code text, release_year smallint, release_date date, end_year smallint,
           origin_country char(2), original_language text, status text, duration_or_length text,
           rating_score numeric, popularity_rank int, tagline text, synopsis text,
           editorial_note text, attributes jsonb
         )
         ON CONFLICT (slug) DO NOTHING
         RETURNING id, slug`,
        [JSON.stringify(worksPayload)]
      );

      const slugToWorkId = new Map<string, string>();
      for (const row of wRes.rows) slugToWorkId.set(row.slug, row.id);
      let insertedItems = cleanBatch
        .map((w) => ({ id: slugToWorkId.get(w.slug)!, work: w }))
        .filter((x) => Boolean(x.id));

      if (insertedItems.length === 0) {
        await client.query("COMMIT");
        return { inserted: 0, published: 0 };
      }

      // 2. Bulk insert media_assets; remove any newly inserted work whose sha256 collided concurrently
      const assetsPayload = insertedItems.map(({ work: w }) => ({
        public_url: w.image.publicUrl,
        mime_type: w.image.mimeType,
        width_px: w.image.widthPx,
        height_px: w.image.heightPx,
        byte_size: w.image.byteSize,
        sha256_hash: w.image.sha256Hash,
        alt_text: `${w.title} cover artwork`.slice(0, 240),
        credit_line: w.image.creditLine.slice(0, 240),
        source_name: w.image.sourceName.slice(0, 120),
        source_url: w.image.sourceUrl,
        license_code: w.image.licenseCode,
        attribution_required: w.image.attributionRequired,
        object_position: w.image.objectPosition ?? "center center",
      }));

      const aRes = await client.query<{ id: string; sha256_hash: string }>(
        `INSERT INTO public.media_assets (
           storage_provider, public_url, mime_type, width_px, height_px, byte_size,
           sha256_hash, alt_text, credit_line, source_name, source_url,
           license_code, attribution_required, object_position
         )
         SELECT
           'external_cdn', r.public_url, r.mime_type, r.width_px, r.height_px, r.byte_size,
           r.sha256_hash, r.alt_text, r.credit_line, r.source_name, r.source_url,
           r.license_code, r.attribution_required, r.object_position
         FROM jsonb_to_recordset($1::jsonb) AS r(
           public_url text, mime_type text, width_px int, height_px int, byte_size int,
           sha256_hash text, alt_text text, credit_line text, source_name text,
           source_url text, license_code text, attribution_required boolean, object_position text
         )
         ON CONFLICT (sha256_hash) DO NOTHING
         RETURNING id, sha256_hash`,
        [JSON.stringify(assetsPayload)]
      );

      const shaToAssetId = new Map<string, string>();
      for (const row of aRes.rows) shaToAssetId.set(row.sha256_hash, row.id);

      const collidedWorkIds: string[] = [];
      const surviving: Array<{ id: string; work: ExpansionWorkInput }> = [];
      for (const item of insertedItems) {
        if (shaToAssetId.has(item.work.image.sha256Hash)) {
          surviving.push(item);
        } else {
          collidedWorkIds.push(item.id);
        }
      }
      if (collidedWorkIds.length > 0) {
        await client.query(`DELETE FROM public.works WHERE id = ANY($1::uuid[])`, [collidedWorkIds]);
        console.log(
          `[BATCH] ${opts.chunkLabel}: dropped ${collidedWorkIds.length} work(s) due to concurrent sha256 collision`
        );
      }
      insertedItems = surviving;
      if (insertedItems.length === 0) {
        await client.query("COMMIT");
        return { inserted: 0, published: 0 };
      }

      // 3. Bulk link work_media_assets
      const wmaPayload = insertedItems.map(({ id, work: w }) => ({
        work_id: id,
        asset_id: shaToAssetId.get(w.image.sha256Hash)!,
      }));
      await client.query(
        `INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order)
         SELECT r.work_id, r.asset_id, 'cover', TRUE, 0
         FROM jsonb_to_recordset($1::jsonb) AS r(work_id uuid, asset_id uuid)
         ON CONFLICT (work_id, asset_id, asset_role) DO NOTHING`,
        [JSON.stringify(wmaPayload)]
      );

      // 4. Bulk insert external_identifiers
      const extPayload: Array<{
        work_id: string;
        provider: string;
        external_id: string;
        external_url: string | null;
      }> = [];
      for (const { id, work: w } of insertedItems) {
        for (const e of w.externalIds ?? []) {
          extPayload.push({
            work_id: id,
            provider: e.provider,
            external_id: e.externalId,
            external_url: e.externalUrl ?? null,
          });
        }
      }
      if (extPayload.length > 0) {
        await client.query(
          `INSERT INTO public.external_identifiers (work_id, provider, external_id, external_url)
           SELECT r.work_id, r.provider, r.external_id, r.external_url
           FROM jsonb_to_recordset($1::jsonb) AS r(
             work_id uuid, provider text, external_id text, external_url text
           )
           ON CONFLICT DO NOTHING`,
          [JSON.stringify(extPayload)]
        );
      }

      // 5. Sorted bulk upsert genres + work_genres
      const allGenreNames = new Map<string, string>();
      for (const { work: w } of insertedItems) {
        for (const rawG of (w.genres ?? []).slice(0, 5)) {
          const gName = rawG.trim();
          const gSlug = slugify(gName);
          if (gSlug && !allGenreNames.has(gSlug)) allGenreNames.set(gSlug, gName.slice(0, 80));
        }
      }
      const missingGenreSlugs = [...allGenreNames.keys()]
        .filter((s) => !state.genresBySlug.has(s))
        .sort();
      if (missingGenreSlugs.length > 0) {
        const gPayload = missingGenreSlugs.map((slug) => ({
          slug,
          name: allGenreNames.get(slug)!,
        }));
        await client.query(
          `INSERT INTO public.genres (slug, name)
           SELECT r.slug, r.name
           FROM jsonb_to_recordset($1::jsonb) AS r(slug text, name text)
           ON CONFLICT (slug) DO NOTHING`,
          [JSON.stringify(gPayload)]
        );
        const gRows = await client.query<{ id: number; slug: string }>(
          `SELECT id, slug FROM public.genres WHERE slug = ANY($1::text[])`,
          [missingGenreSlugs]
        );
        for (const row of gRows.rows) state.genresBySlug.set(row.slug, Number(row.id));
      }
      const wgPayload: Array<{ work_id: string; genre_id: number }> = [];
      for (const { id, work: w } of insertedItems) {
        const seen = new Set<string>();
        for (const rawG of (w.genres ?? []).slice(0, 5)) {
          const gSlug = slugify(rawG.trim());
          if (!gSlug || seen.has(gSlug)) continue;
          seen.add(gSlug);
          const gid = state.genresBySlug.get(gSlug);
          if (gid) wgPayload.push({ work_id: id, genre_id: gid });
        }
      }
      if (wgPayload.length > 0) {
        await client.query(
          `INSERT INTO public.work_genres (work_id, genre_id)
           SELECT r.work_id, r.genre_id
           FROM jsonb_to_recordset($1::jsonb) AS r(work_id uuid, genre_id smallint)
           ON CONFLICT DO NOTHING`,
          [JSON.stringify(wgPayload)]
        );
      }

      // 6. Sorted bulk upsert creators + work_creators
      const allCreators = new Map<string, { name: string; native_name: string | null }>();
      for (const { work: w } of insertedItems) {
        for (const c of (w.creators ?? []).slice(0, 2)) {
          const cName = c.name.trim();
          const cSlug = slugify(cName);
          if (cSlug && !allCreators.has(cSlug)) {
            allCreators.set(cSlug, {
              name: cName.slice(0, 160),
              native_name: c.nativeName ? c.nativeName.slice(0, 160) : null,
            });
          }
        }
      }
      const missingCreatorSlugs = [...allCreators.keys()]
        .filter((s) => !state.creatorsBySlug.has(s))
        .sort();
      if (missingCreatorSlugs.length > 0) {
        const cPayload = missingCreatorSlugs.map((slug) => ({
          slug,
          ...allCreators.get(slug)!,
        }));
        await client.query(
          `INSERT INTO public.creators (slug, name, native_name)
           SELECT r.slug, r.name, r.native_name
           FROM jsonb_to_recordset($1::jsonb) AS r(slug text, name text, native_name text)
           ON CONFLICT (slug) DO NOTHING`,
          [JSON.stringify(cPayload)]
        );
        const cRows = await client.query<{ id: string; slug: string }>(
          `SELECT id, slug FROM public.creators WHERE slug = ANY($1::text[])`,
          [missingCreatorSlugs]
        );
        for (const row of cRows.rows) state.creatorsBySlug.set(row.slug, row.id);
      }
      const wcPayload: Array<{
        work_id: string;
        creator_id: string;
        role: string;
        is_primary: boolean;
        billing_order: number;
      }> = [];
      for (const { id, work: w } of insertedItems) {
        const seen = new Set<string>();
        let order = 0;
        for (const c of (w.creators ?? []).slice(0, 2)) {
          const cSlug = slugify(c.name.trim());
          const key = `${cSlug}:${c.role}`;
          if (!cSlug || seen.has(key)) continue;
          seen.add(key);
          const cid = state.creatorsBySlug.get(cSlug);
          if (cid) {
            wcPayload.push({
              work_id: id,
              creator_id: cid,
              role: c.role.slice(0, 60),
              is_primary: c.isPrimary ?? order === 0,
              billing_order: order++,
            });
          }
        }
      }
      if (wcPayload.length > 0) {
        await client.query(
          `INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
           SELECT r.work_id, r.creator_id, r.role, r.is_primary, r.billing_order
           FROM jsonb_to_recordset($1::jsonb) AS r(
             work_id uuid, creator_id uuid, role text, is_primary boolean, billing_order smallint
           )
           ON CONFLICT DO NOTHING`,
          [JSON.stringify(wcPayload)]
        );
      }

      // 7. Sorted bulk upsert organizations + work_organizations
      const allOrgs = new Map<
        string,
        { name: string; native_name: string | null; org_type: string }
      >();
      for (const { work: w } of insertedItems) {
        for (const o of (w.organizations ?? []).slice(0, 2)) {
          const oName = o.name.trim();
          const oSlug = slugify(oName);
          if (oSlug && !allOrgs.has(oSlug)) {
            allOrgs.set(oSlug, {
              name: oName.slice(0, 160),
              native_name: o.nativeName ? o.nativeName.slice(0, 160) : null,
              org_type: o.orgType,
            });
          }
        }
      }
      const missingOrgSlugs = [...allOrgs.keys()]
        .filter((s) => !state.orgsBySlug.has(s))
        .sort();
      if (missingOrgSlugs.length > 0) {
        const oPayload = missingOrgSlugs.map((slug) => ({
          slug,
          ...allOrgs.get(slug)!,
        }));
        await client.query(
          `INSERT INTO public.organizations (slug, name, native_name, org_type)
           SELECT r.slug, r.name, r.native_name, r.org_type
           FROM jsonb_to_recordset($1::jsonb) AS r(
             slug text, name text, native_name text, org_type text
           )
           ON CONFLICT (slug) DO NOTHING`,
          [JSON.stringify(oPayload)]
        );
        const oRows = await client.query<{ id: string; slug: string }>(
          `SELECT id, slug FROM public.organizations WHERE slug = ANY($1::text[])`,
          [missingOrgSlugs]
        );
        for (const row of oRows.rows) state.orgsBySlug.set(row.slug, row.id);
      }
      const woPayload: Array<{
        work_id: string;
        organization_id: string;
        role: string;
        is_primary: boolean;
      }> = [];
      for (const { id, work: w } of insertedItems) {
        const seen = new Set<string>();
        for (const o of (w.organizations ?? []).slice(0, 2)) {
          const oSlug = slugify(o.name.trim());
          const key = `${oSlug}:${o.role}`;
          if (!oSlug || seen.has(key)) continue;
          seen.add(key);
          const oid = state.orgsBySlug.get(oSlug);
          if (oid) {
            woPayload.push({
              work_id: id,
              organization_id: oid,
              role: o.role.slice(0, 60),
              is_primary: o.isPrimary ?? true,
            });
          }
        }
      }
      if (woPayload.length > 0) {
        await client.query(
          `INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
           SELECT r.work_id, r.organization_id, r.role, r.is_primary
           FROM jsonb_to_recordset($1::jsonb) AS r(
             work_id uuid, organization_id uuid, role text, is_primary boolean
           )
           ON CONFLICT DO NOTHING`,
          [JSON.stringify(woPayload)]
        );
      }

      // 8. Pre-publish integrity assertion & guarded publish
      let published = 0;
      if (opts.publish !== false && insertedItems.length > 0) {
        const ids = insertedItems.map((x) => x.id);
        const checkRes = await client.query<{ valid_count: number }>(
          `SELECT COUNT(*)::int AS valid_count
           FROM public.works w
           JOIN public.work_media_assets wma ON wma.work_id = w.id AND wma.is_primary = TRUE
           JOIN public.media_assets ma ON ma.id = wma.asset_id
           WHERE w.id = ANY($1::uuid[])
             AND w.synopsis IS NOT NULL AND length(trim(w.synopsis)) >= 25
             AND ma.byte_size >= $2`,
          [ids, MIN_IMAGE_BYTES]
        );
        if (checkRes.rows[0].valid_count !== ids.length) {
          throw new Error(
            `Integrity gate failed for ${opts.chunkLabel}: valid=${checkRes.rows[0].valid_count} expected=${ids.length}`
          );
        }
        const pubRes = await client.query(
          `UPDATE public.works SET is_published = TRUE, updated_at = now()
           WHERE id = ANY($1::uuid[]) AND is_published = FALSE`,
          [ids]
        );
        if (pubRes.rowCount !== ids.length) {
          throw new Error(
            `Publish rowCount mismatch for ${opts.chunkLabel}: got=${pubRes.rowCount} expected=${ids.length}`
          );
        }
        published = pubRes.rowCount ?? 0;
      }

      await client.query("COMMIT");

      // Update in-memory state after commit
      state.maxEditionByCategory.set(categorySlug, nextEd - 1);
      for (const { work: w } of insertedItems) {
        state.slugs.add(w.slug);
        state.sha256s.add(w.image.sha256Hash);
        for (const e of w.externalIds ?? []) state.extIds.add(`${e.provider}:${e.externalId}`);
      }

      console.log(
        `[BATCH] ${opts.chunkLabel}: COMMITTED inserted=${insertedItems.length} published=${published}`
      );
      await client.end().catch(() => {});
      if (published > 0) {
        try {
          await refreshCatalogueStats();
        } catch (refreshErr) {
          console.warn(
            `[STATS] Non-fatal refresh warning after ${opts.chunkLabel}:`,
            refreshErr instanceof Error ? refreshErr.message : String(refreshErr)
          );
        }
      }
      await checkDbSizeGuard(`post-${opts.chunkLabel}`);
      return { inserted: insertedItems.length, published };
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      await client.end().catch(() => {});
      lastErr = err;
      if (isTransientDbError(err) && attempt < MAX_RETRIES) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(
          `[BATCH] ${opts.chunkLabel}: transient DB error (${msg}), retrying (${attempt}/${MAX_RETRIES})...`
        );
        await new Promise((r) => setTimeout(r, 2000 * attempt));
        continue;
      }
      console.error(`[BATCH] ${opts.chunkLabel}: ROLLED BACK —`, err);
      throw err;
    }
  }
  throw lastErr;
}

export async function refreshCatalogueStats(): Promise<void> {
  await withFreshDbClient(async (client) => {
    await client.query(`SELECT public.refresh_catalogue_stats()`);
    console.log(`[STATS] Refreshed category_stats & category_genre_stats`);
  });
}
