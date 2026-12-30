#!/usr/bin/env npx tsx
/**
 * KROMA Universal Batch SQL Builder v2 + Auto-Chunker (<1.4 MB per chunk for Supabase MCP)
 *
 * 100% aligned with KROMA's live Supabase schema:
 * - public.works: category_id resolved via public.media_categories(slug), synopsis, attributes JSONB,
 *   is_published = FALSE, is_featured = FALSE, is_trending = FALSE, ON CONFLICT (slug) DO NOTHING
 * - public.media_assets: public_url, byte_size, width_px, height_px, sha256_hash, alt_text,
 *   source_name, source_url, license_code, attribution_required, object_position
 * - public.work_media_assets: asset_id, asset_role = 'cover', is_primary = TRUE,
 *   display_order = 0, ON CONFLICT (work_id, asset_id, asset_role) DO NOTHING
 * - public.work_organizations: includes is_primary = TRUE
 * - public.external_identifiers: (work_id, provider, external_id, external_url) ON CONFLICT DO NOTHING
 *
 * Usage:
 *   npx tsx scripts/ingest/universal_batch_sql_builder.ts \
 *     --batch-name batch11-movies \
 *     --input staging/gemini-handoff/04_movies_1000/movies-1000.json \
 *     --artwork reports/movies-artwork-verification.json \
 *     --out-dir scripts/ingest/output/batch11-movies
 */
import fs from "node:fs";
import path from "node:path";

const MAX_CHUNK_BYTES = 1_400_000;

const LIVE_SHORT_CODES: Record<string, string> = {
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
};

function esc(val: unknown): string {
  if (val === null || val === undefined || val === "") return "NULL";
  return "'" + String(val).replace(/'/g, "''") + "'";
}

function escNum(val: unknown): string {
  if (val === null || val === undefined || val === "") return "NULL";
  const n = Number(val);
  return Number.isFinite(n) ? String(Math.trunc(n)) : "NULL";
}

function escPosInt(val: unknown): string {
  if (val === null || val === undefined || val === "") return "NULL";
  const n = Number(val);
  return Number.isFinite(n) && Math.trunc(n) > 0 ? String(Math.trunc(n)) : "NULL";
}

const COUNTRY_NAME_TO_ISO2: Record<string, string> = {
  "united states": "US",
  "united states of america": "US",
  "usa": "US",
  "u.s.": "US",
  "u.s.a.": "US",
  "united kingdom": "GB",
  "uk": "GB",
  "great britain": "GB",
  "england": "GB",
  "scotland": "GB",
  "wales": "GB",
  "northern ireland": "GB",
  "japan": "JP",
  "france": "FR",
  "germany": "DE",
  "west germany": "DE",
  "east germany": "DE",
  "weimar republic": "DE",
  "nazi germany": "DE",
  "italy": "IT",
  "spain": "ES",
  "canada": "CA",
  "australia": "AU",
  "new zealand": "NZ",
  "south korea": "KR",
  "korea": "KR",
  "republic of korea": "KR",
  "north korea": "KP",
  "china": "CN",
  "people's republic of china": "CN",
  "hong kong": "HK",
  "taiwan": "TW",
  "india": "IN",
  "russia": "RU",
  "russian federation": "RU",
  "russian empire": "RU",
  "soviet union": "SU",
  "ussr": "SU",
  "mexico": "MX",
  "brazil": "BR",
  "argentina": "AR",
  "sweden": "SE",
  "denmark": "DK",
  "norway": "NO",
  "finland": "FI",
  "netherlands": "NL",
  "kingdom of the netherlands": "NL",
  "belgium": "BE",
  "switzerland": "CH",
  "austria": "AT",
  "poland": "PL",
  "czech republic": "CZ",
  "czechia": "CZ",
  "czechoslovakia": "CS",
  "ireland": "IE",
  "portugal": "PT",
  "greece": "GR",
  "turkey": "TR",
  "iran": "IR",
  "israel": "IL",
  "egypt": "EG",
  "south africa": "ZA",
  "thailand": "TH",
  "indonesia": "ID",
  "philippines": "PH",
  "vietnam": "VN",
  "singapore": "SG",
  "malaysia": "MY",
  "colombia": "CO",
  "chile": "CL",
  "peru": "PE",
  "hungary": "HU",
  "romania": "RO",
  "ukraine": "UA",
  "iceland": "IS",
  "lebanon": "LB",
  "morocco": "MA",
  "nigeria": "NG",
  "pakistan": "PK",
  "yugoslavia": "YU",
  "serbia": "RS",
  "croatia": "HR",
  "bosnia and herzegovina": "BA",
  "slovenia": "SI",
  "slovakia": "SK",
  "bulgaria": "BG",
  "estonia": "EE",
  "latvia": "LV",
  "lithuania": "LT",
  "georgia": "GE",
  "armenia": "AM",
  "kazakhstan": "KZ",
  "cuba": "CU",
  "uruguay": "UY",
  "venezuela": "VE",
  "ecuador": "EC",
  "panama": "PA",
  "dominican republic": "DO",
  "puerto rico": "PR",
  "kenya": "KE",
  "ghana": "GH",
  "senegal": "SN",
  "tunisia": "TN",
  "algeria": "DZ",
  "saudi arabia": "SA",
  "united arab emirates": "AE",
  "qatar": "QA",
  "jordan": "JO",
  "iraq": "IQ",
  "syria": "SY",
  "palestine": "PS",
  "luxembourg": "LU",
  "malta": "MT",
  "cyprus": "CY",
  "monaco": "MC",
  "liechtenstein": "LI",
  "bangladesh": "BD",
  "sri lanka": "LK",
  "nepal": "NP",
  "cambodia": "KH",
  "myanmar": "MM",
  "mongolia": "MN",
  "bhutan": "BT",
};

function normalizeCountryCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
  const first = trimmed.split(/[,/]/)[0]?.trim().toLowerCase() ?? "";
  if (!first) return null;
  if (/^[a-z]{2}$/.test(first)) return first.toUpperCase();
  return COUNTRY_NAME_TO_ISO2[first] ?? null;
}

function escJsonb(obj: Record<string, unknown>): string {
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && v !== undefined && v !== "") cleaned[k] = v;
  }
  return "'" + JSON.stringify(cleaned).replace(/'/g, "''") + "'::jsonb";
}

function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function makeSortTitle(title: string): string {
  return title.replace(/^(the|a|an)\s+/i, "").trim() || title;
}

function normalizeEditionCode(rawCode: string | undefined, categorySlug: string): string | null {
  if (!rawCode) return null;
  const targetPrefix = LIVE_SHORT_CODES[categorySlug];
  if (!targetPrefix) return rawCode;
  return rawCode.replace(/^[A-Z]{2,4}(\s*·\s*)/, `${targetPrefix}$1`);
}

interface NormalizedExtId {
  provider: string;
  externalId: string;
  externalUrl: string | null;
}

function normalizeExternalIdentifier(rawProvider: string, rawVal: string): NormalizedExtId | null {
  const v = rawVal.trim();
  if (!v) return null;
  switch (rawProvider) {
    case "wikidata_qid":
    case "wikidata":
      return {
        provider: "wikidata",
        externalId: v,
        externalUrl: `https://www.wikidata.org/wiki/${v}`,
      };
    case "tmdb_movie_id": {
      const bare = v.replace(/^movie-/, "");
      return {
        provider: "tmdb",
        externalId: `movie-${bare}`,
        externalUrl: `https://www.themoviedb.org/movie/${bare}`,
      };
    }
    case "tmdb_tv_id": {
      const bare = v.replace(/^tv-/, "");
      return {
        provider: "tmdb",
        externalId: `tv-${bare}`,
        externalUrl: `https://www.themoviedb.org/tv/${bare}`,
      };
    }
    case "imdb_id":
    case "imdb":
      return {
        provider: "imdb",
        externalId: v,
        externalUrl: `https://www.imdb.com/title/${v}/`,
      };
    case "igdb_slug":
    case "igdb_id":
    case "igdb":
      return {
        provider: "igdb",
        externalId: v,
        externalUrl: `https://www.igdb.com/games/${v}`,
      };
    case "mal_anime_id": {
      const bare = v.replace(/^anime-/, "");
      return {
        provider: "mal",
        externalId: `anime-${bare}`,
        externalUrl: `https://myanimelist.net/anime/${bare}`,
      };
    }
    case "mal_manga_id": {
      const bare = v.replace(/^manga-/, "");
      return {
        provider: "mal",
        externalId: `manga-${bare}`,
        externalUrl: `https://myanimelist.net/manga/${bare}`,
      };
    }
    case "mal_id":
    case "mal":
      return {
        provider: "mal",
        externalId: v,
        externalUrl: null,
      };
    case "anilist_id":
    case "anilist":
      return {
        provider: "anilist",
        externalId: v,
        externalUrl: null,
      };
    case "openlibrary_work_id":
    case "openlibrary_id":
    case "openlibrary":
      return {
        provider: "openlibrary",
        externalId: v,
        externalUrl: `https://openlibrary.org/works/${v}`,
      };
    case "isbn":
    case "isbn13":
    case "isbn10":
      return {
        provider: "isbn",
        externalId: v,
        externalUrl: `https://openlibrary.org/isbn/${v}`,
      };
    case "musicbrainz_release_group_id":
    case "musicbrainz":
      return {
        provider: "musicbrainz",
        externalId: v,
        externalUrl: `https://musicbrainz.org/release-group/${v}`,
      };
    case "vndb_id":
    case "vndb":
      return {
        provider: "vndb",
        externalId: v,
        externalUrl: `https://vndb.org/${v}`,
      };
    default:
      return null;
  }
}

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const batchName = get("--batch-name");
  const input = get("--input");
  const artwork = get("--artwork");
  const outDir = get("--out-dir");
  const excludeRaw = get("--exclude-slugs") ?? "";
  const excludeSlugs = new Set(
    excludeRaw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  if (!batchName || !input || !artwork || !outDir) {
    console.error("Usage: --batch-name <name> --input <json> --artwork <json> --out-dir <dir> [--exclude-slugs a,b]");
    process.exit(1);
  }
  return { batchName, input, artwork, outDir, excludeSlugs };
}

interface BuilderRecord {
  research_id?: string;
  proposed_slug: string;
  title?: string;
  album_title?: string;
  category?: string;
  tentative_edition_code?: string;
  synopsis?: string;
  short_description?: string;
  genres?: string[];
  author?: string;
  primary_author?: string;
  director?: string;
  creator?: string;
  artist?: string;
  primary_artist?: string;
  host_or_network?: string;
  developer?: string;
  illustrator?: string;
  studio?: string;
  network_or_studio?: string;
  publisher?: string;
  record_label?: string;
  subtype?: string | null;
  audio_preview_url?: string | null;
  preview_url?: string | null;
  rss_feed_url?: string | null;
  episode_count?: number | string | null;
  magazine?: string | null;
  edition_format?: string | null;
  edition_title?: string | null;
  topic_bucket?: string | null;
  scene_bucket?: string | null;
  content_advisory?: string | null;
  primary_genre?: string | null;
  platforms?: string[];
  latest_release_date?: string | null;
  release_date?: string | null;
  first_air_date?: string | null;
  release_year?: number | string | null;
  end_year?: number | string | null;
  origin_country?: string | null;
  original_country?: string | null;
  original_language?: string | null;
  identifiers?: Record<string, string | number | null | undefined>;
  artwork?: { primary_artwork_source?: string };
  sources?: string[];
}

interface ArtworkEntry {
  research_id?: string;
  proposed_slug: string;
  status?: string;
  public_url?: string;
  url?: string;
  byte_size?: number;
  bytes?: number;
  width_px?: number | null;
  height_px?: number | null;
  sha256_hash?: string;
  mime_type?: string | null;
  source_name?: string | null;
  source_url?: string | null;
  host?: string | null;
  license_code?: string;
  attribution_required?: boolean;
}

function main() {
  const { batchName, input, artwork, outDir, excludeSlugs } = parseArgs();
  const dataset = JSON.parse(fs.readFileSync(input, "utf-8")) as
    | BuilderRecord[]
    | { category?: string; records?: BuilderRecord[] };
  const artReport = JSON.parse(fs.readFileSync(artwork, "utf-8")) as
    | ArtworkEntry[]
    | { results?: ArtworkEntry[] };
  const records: BuilderRecord[] = Array.isArray(dataset) ? dataset : (dataset.records ?? []);
  const datasetCategory = Array.isArray(dataset) ? undefined : dataset.category;

  const artBySlug = new Map<string, ArtworkEntry & { public_url: string; byte_size: number; license_code: string }>();
  const artByResearchId = new Map<string, ArtworkEntry & { public_url: string; byte_size: number; license_code: string }>();
  const artList = Array.isArray(artReport) ? artReport : (artReport.results ?? []);
  for (const a of artList) {
    const publicUrl = a.public_url ?? a.url;
    if (a.status === "passed" && publicUrl && a.sha256_hash) {
      const normalized = {
        ...a,
        public_url: publicUrl,
        byte_size: Number(a.byte_size ?? a.bytes ?? 0),
        license_code: a.license_code ?? "editorial-unverified",
      };
      artBySlug.set(a.proposed_slug, normalized);
      if (a.research_id) artByResearchId.set(a.research_id, normalized);
    }
  }

  const resolvedEntries: Array<{
    record: BuilderRecord;
    slug: string;
    art: ArtworkEntry & { public_url: string; byte_size: number; license_code: string };
  }> = [];
  const seenResolvedSlugs = new Set<string>();
  const seenResolvedSha256 = new Set<string>();
  for (const r of records) {
    const byId = r.research_id ? artByResearchId.get(r.research_id) : undefined;
    const bySlug = artBySlug.get(r.proposed_slug);
    const art = byId ?? bySlug;
    if (!art) continue;
    const slug = art.proposed_slug || r.proposed_slug;
    if (excludeSlugs.has(slug.toLowerCase()) || excludeSlugs.has(r.proposed_slug.toLowerCase())) continue;
    const sha = art.sha256_hash;
    if (seenResolvedSlugs.has(slug)) continue;
    if (sha && seenResolvedSha256.has(sha)) continue;
    seenResolvedSlugs.add(slug);
    if (sha) seenResolvedSha256.add(sha);
    resolvedEntries.push({ record: r, slug, art });
  }
  const validRecords = resolvedEntries.map((e) => e.record);

  const genreStmts: string[] = [];
  const creatorStmts: string[] = [];
  const orgStmts: string[] = [];
  const workStmts: string[] = [];
  const workGenreStmts: string[] = [];
  const workCreatorStmts: string[] = [];
  const workOrgStmts: string[] = [];
  const extIdStmts: string[] = [];
  const mediaStmts: string[] = [];
  const workMediaStmts: string[] = [];

  const seenGenres = new Set<string>();
  const seenCreators = new Set<string>();
  const seenOrgs = new Set<string>();

  for (const { record: r, slug, art } of resolvedEntries) {
    const title: string = r.title ?? r.album_title ?? slug;
    const catSlug: string = String(r.category ?? datasetCategory ?? "").toLowerCase();
    const edCode = normalizeEditionCode(r.tentative_edition_code, catSlug);
    const synopsis: string | null = r.synopsis ?? r.short_description ?? null;

    // 1. Genres
    for (const g of r.genres ?? []) {
      const gs = slugify(String(g));
      if (gs && !seenGenres.has(gs)) {
        seenGenres.add(gs);
        genreStmts.push(`INSERT INTO public.genres (slug, name) VALUES (${esc(gs)}, ${esc(g)}) ON CONFLICT DO NOTHING;`);
      }
      if (gs) {
        workGenreStmts.push(
          `INSERT INTO public.work_genres (work_id, genre_id) SELECT w.id, g.id FROM public.works w, public.genres g WHERE w.slug = ${esc(slug)} AND g.slug = ${esc(gs)} ON CONFLICT DO NOTHING;`
        );
      }
    }

    // 2. Creators (author / primary_author / director / creator / artist / primary_artist / host_or_network / developer + optional illustrator)
    const creatorCandidates: Array<{ name: string; role: string }> = [];
    const primaryName =
      r.author ||
      r.primary_author ||
      r.director ||
      r.creator ||
      r.artist ||
      r.primary_artist ||
      r.host_or_network ||
      r.developer;

    if (primaryName && String(primaryName).toLowerCase() !== "various artists") {
      const primaryRole = r.director
        ? "director"
        : r.author || r.primary_author
          ? "author"
          : r.host_or_network
            ? "host"
            : r.developer
              ? "developer"
              : r.artist || r.primary_artist
                ? "artist"
                : "creator";
      creatorCandidates.push({ name: String(primaryName), role: primaryRole });
    }
    if (
      r.illustrator &&
      String(r.illustrator).trim() &&
      String(r.illustrator).toLowerCase() !== String(primaryName ?? "").toLowerCase()
    ) {
      creatorCandidates.push({ name: String(r.illustrator), role: "illustrator" });
    }

    for (const c of creatorCandidates) {
      const cs = slugify(c.name);
      if (cs && !seenCreators.has(cs)) {
        seenCreators.add(cs);
        creatorStmts.push(`INSERT INTO public.creators (slug, name) VALUES (${esc(cs)}, ${esc(c.name)}) ON CONFLICT DO NOTHING;`);
      }
      if (cs) {
        workCreatorStmts.push(
          `INSERT INTO public.work_creators (work_id, creator_id, role) SELECT w.id, c.id, ${esc(c.role)} FROM public.works w, public.creators c WHERE w.slug = ${esc(slug)} AND c.slug = ${esc(cs)} ON CONFLICT DO NOTHING;`
        );
      }
    }

    // 3. Primary Organization (studio / network_or_studio / publisher / record_label)
    const orgName = r.studio || r.network_or_studio || r.publisher || r.record_label;
    if (orgName) {
      const osSlug = slugify(String(orgName));
      const orgType = r.studio || r.network_or_studio ? "studio" : r.record_label ? "record_label" : "publisher";
      if (osSlug && !seenOrgs.has(osSlug)) {
        seenOrgs.add(osSlug);
        orgStmts.push(
          `INSERT INTO public.organizations (slug, name, org_type) VALUES (${esc(osSlug)}, ${esc(orgName)}, ${esc(orgType)}) ON CONFLICT DO NOTHING;`
        );
      }
      if (osSlug) {
        workOrgStmts.push(
          `INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) SELECT w.id, o.id, ${esc(orgType)}, TRUE FROM public.works w, public.organizations o WHERE w.slug = ${esc(slug)} AND o.slug = ${esc(osSlug)} ON CONFLICT DO NOTHING;`
        );
      }
    }

    // 4. Work (exact live public.works columns, strictly unpublished)
    const rawCountry = r.origin_country ?? r.original_country ?? null;
    const isoCountry = normalizeCountryCode(rawCountry);
    const rawReleaseYear = r.release_year !== null && r.release_year !== undefined && r.release_year !== "" ? Number(r.release_year) : NaN;
    const rawEndYear = r.end_year !== null && r.end_year !== undefined && r.end_year !== "" ? Number(r.end_year) : NaN;
    const safeEndYear =
      Number.isFinite(rawEndYear) && (!Number.isFinite(rawReleaseYear) || Math.trunc(rawEndYear) >= Math.trunc(rawReleaseYear))
        ? rawEndYear
        : null;

    // 5. External Identifiers (separate live CHECK-allowed providers from extra JSONB identifiers)
    const ids = r.identifiers ?? {};
    const extraIdentifiers: Record<string, string> = {};
    const workExtIdStmts: string[] = [];
    for (const [provider, val] of Object.entries(ids)) {
      if (!val) continue;
      const extId = String(val).trim();
      if (!extId) continue;
      const normalized = normalizeExternalIdentifier(provider, extId);
      if (normalized) {
        workExtIdStmts.push(
          `INSERT INTO public.external_identifiers (work_id, provider, external_id, external_url) SELECT w.id, ${esc(normalized.provider)}, ${esc(normalized.externalId)}, ${esc(normalized.externalUrl)} FROM public.works w WHERE w.slug = ${esc(slug)} ON CONFLICT DO NOTHING;`
        );
      } else {
        extraIdentifiers[provider] = extId;
      }
    }

    const attributes: Record<string, unknown> = {
      subtype: r.subtype ?? null,
      audio_preview_url: r.audio_preview_url ?? r.preview_url ?? null,
      rss_feed_url: r.identifiers?.rss_feed_url ?? r.rss_feed_url ?? null,
      episode_count: r.episode_count ?? null,
      magazine: r.magazine ?? null,
      edition_format: r.edition_format ?? null,
      edition_title: r.edition_title ?? null,
      topic_bucket: r.topic_bucket ?? r.scene_bucket ?? null,
      content_advisory: r.content_advisory ?? null,
      primary_genre: r.primary_genre ?? null,
      platforms: Array.isArray(r.platforms) && r.platforms.length > 0 ? r.platforms : null,
      latest_release_date: r.latest_release_date ?? null,
      origin_country_name: !isoCountry && rawCountry ? rawCountry : null,
      extra_identifiers: Object.keys(extraIdentifiers).length > 0 ? extraIdentifiers : null,
    };

    const releaseDate = r.release_date ?? r.first_air_date ?? null;
    const validIsoDate = typeof releaseDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ? releaseDate : null;

    workStmts.push(
      `INSERT INTO public.works (slug, category_id, title, sort_title, edition_code, release_year, release_date, end_year, origin_country, original_language, synopsis, attributes, is_published, is_featured, is_trending) VALUES (${esc(slug)}, (SELECT id FROM public.media_categories WHERE slug = ${esc(catSlug)}), ${esc(title)}, ${esc(makeSortTitle(title))}, ${esc(edCode)}, ${escNum(r.release_year)}, ${esc(validIsoDate)}, ${escNum(safeEndYear)}, ${esc(isoCountry)}, ${esc(r.original_language)}, ${esc(synopsis)}, ${escJsonb(attributes)}, FALSE, FALSE, FALSE) ON CONFLICT (slug) DO NOTHING;`
    );

    extIdStmts.push(...workExtIdStmts);

    // 6. Media Assets + Work Media Assets (exact live columns: public_url, byte_size, width_px, height_px, asset_id, credit_line)
    const sourceName = art.source_name ?? r.artwork?.primary_artwork_source ?? art.host ?? "external_cdn";
    const sourceUrl = art.source_url ?? (Array.isArray(r.sources) ? r.sources[0] : null) ?? art.public_url;
    const attributionRequired = art.attribution_required === true ? "TRUE" : "FALSE";
    const creditLine = `Artwork via ${sourceName} (editorial reference; rights not cleared)`;

    mediaStmts.push(
      `INSERT INTO public.media_assets (storage_provider, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, attribution_required, object_position) VALUES ('external_cdn', ${esc(art.public_url)}, ${esc(art.mime_type)}, ${escPosInt(art.width_px)}, ${escPosInt(art.height_px)}, ${escPosInt(art.byte_size)}, ${esc(art.sha256_hash)}, ${esc(title)}, ${esc(creditLine)}, ${esc(sourceName)}, ${esc(sourceUrl)}, ${esc(art.license_code)}, ${attributionRequired}, 'center') ON CONFLICT DO NOTHING;`
    );
    workMediaStmts.push(
      `INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) SELECT w.id, m.id, 'cover', TRUE, 0 FROM public.works w, public.media_assets m WHERE w.slug = ${esc(slug)} AND m.public_url = ${esc(art.public_url)} ON CONFLICT (work_id, asset_id, asset_role) DO NOTHING;`
    );
  }

  // Strict FK order
  const allInserts = [
    ...genreStmts,
    ...creatorStmts,
    ...orgStmts,
    ...workStmts,
    ...workGenreStmts,
    ...workCreatorStmts,
    ...workOrgStmts,
    ...extIdStmts,
    ...mediaStmts,
    ...workMediaStmts,
  ];

  fs.mkdirSync(outDir, { recursive: true });
  const masterSqlPath = path.join(outDir, `${batchName}-staged.sql`);
  fs.writeFileSync(masterSqlPath, ["BEGIN;", ...allInserts, "COMMIT;", ""].join("\n"));

  // Auto-split into clean <1.4 MB statement-boundary chunks for Supabase MCP
  const chunks: string[][] = [];
  let cur: string[] = [];
  let curBytes = 0;
  for (const stmt of allInserts) {
    const b = Buffer.byteLength(stmt, "utf-8") + 1;
    if (cur.length > 0 && curBytes + b > MAX_CHUNK_BYTES) {
      chunks.push(cur);
      cur = [];
      curBytes = 0;
    }
    cur.push(stmt);
    curBytes += b;
  }
  if (cur.length > 0) chunks.push(cur);

  const chunkFiles: string[] = [];
  chunks.forEach((stmts, i) => {
    const fn = `${batchName}-chunk-${String(i + 1).padStart(2, "0")}.sql`;
    fs.writeFileSync(path.join(outDir, fn), ["BEGIN;", ...stmts, "COMMIT;", ""].join("\n"));
    chunkFiles.push(fn);
  });

  const report = {
    batch_name: batchName,
    schema_version: "kroma-live-v2",
    generated_at: new Date().toISOString(),
    works_staged: validRecords.length,
    works_skipped_no_artwork: records.length - validRecords.length,
    total_inserts: allInserts.length,
    table_counts: {
      genres: genreStmts.length,
      creators: creatorStmts.length,
      organizations: orgStmts.length,
      works: workStmts.length,
      work_genres: workGenreStmts.length,
      work_creators: workCreatorStmts.length,
      work_organizations: workOrgStmts.length,
      external_identifiers: extIdStmts.length,
      media_assets: mediaStmts.length,
      work_media_assets: workMediaStmts.length,
      ai_connections: 0,
    },
    master_sql: masterSqlPath,
    mcp_chunks: chunkFiles,
  };
  fs.writeFileSync(path.join(outDir, `${batchName}-staging-report.json`), JSON.stringify(report, null, 2));
  console.log(`[${batchName}] Staged ${validRecords.length} works (${allInserts.length} INSERTs) -> ${chunkFiles.length} MCP-ready chunks in ${outDir}`);
}

main();
