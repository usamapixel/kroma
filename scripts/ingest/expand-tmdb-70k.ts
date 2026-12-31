#!/usr/bin/env npx tsx
/**
 * KROMA Wave A — TMDB High-Throughput Verified Expander (Movies & TV Series)
 *
 * Uses TMDB_READ_ACCESS_TOKEN from .env.local (never logged).
 * Fetches acclaimed, non-adult Movies and TV Series across multi-decade slices
 * and popularity/vote-count pages, enriches credits + IMDb ID + genres + runtime,
 * verifies every w780 poster in memory (HTTP 200, magic bytes, >=1500 B, unique SHA-256),
 * checks pg_database_size (HARD STOP at 440 MB), and commits/publishes in clean chunks.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/expand-tmdb-70k.ts --kind movie --target 6000 --chunk-size 250
 *   npx.cmd tsx scripts/ingest/expand-tmdb-70k.ts --kind tv    --target 5800 --chunk-size 250
 */
import {
  allocateUniqueSlug,
  cleanSynopsis,
  fetchAndVerifyImage,
  insertAndPublishBatch,
  loadEnvKey,
  loadLiveCatalogState,
  runWithConcurrency,
  type ExpansionWorkInput,
} from "./expand-70k-common";

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string, fallback: string) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const kind = get("--kind", "movie") as "movie" | "tv";
  if (kind !== "movie" && kind !== "tv") throw new Error("--kind must be movie or tv");
  return {
    kind,
    target: Number(get("--target", kind === "movie" ? "6000" : "5800")),
    chunkSize: Number(get("--chunk-size", "250")),
    concurrency: Number(get("--concurrency", "10")),
    startSlice: get("--start-slice", ""),
    dryRun: args.includes("--dry-run"),
  };
}

interface DiscoverSlice {
  label: string;
  params: Record<string, string>;
  maxPages: number;
}

function buildSlices(kind: "movie" | "tv"): DiscoverSlice[] {
  const dateGte = kind === "movie" ? "primary_release_date.gte" : "first_air_date.gte";
  const dateLte = kind === "movie" ? "primary_release_date.lte" : "first_air_date.lte";
  const minVotes = kind === "movie" ? "40" : "20";
  return [
    { label: "top-votes-all", params: { sort_by: "vote_count.desc", "vote_count.gte": minVotes }, maxPages: 250 },
    { label: "popular-all", params: { sort_by: "popularity.desc", "vote_count.gte": minVotes }, maxPages: 200 },
    { label: "top-rated-all", params: { sort_by: "vote_average.desc", "vote_count.gte": kind === "movie" ? "150" : "60" }, maxPages: 200 },
    { label: "classic-pre-1980", params: { sort_by: "vote_count.desc", [dateLte]: "1979-12-31", "vote_count.gte": "20" }, maxPages: 120 },
    { label: "1980s-1990s", params: { sort_by: "vote_count.desc", [dateGte]: "1980-01-01", [dateLte]: "1999-12-31", "vote_count.gte": "25" }, maxPages: 150 },
    { label: "2000s", params: { sort_by: "vote_count.desc", [dateGte]: "2000-01-01", [dateLte]: "2009-12-31", "vote_count.gte": "30" }, maxPages: 150 },
    { label: "2010s", params: { sort_by: "vote_count.desc", [dateGte]: "2010-01-01", [dateLte]: "2019-12-31", "vote_count.gte": "30" }, maxPages: 150 },
    { label: "2020s", params: { sort_by: "vote_count.desc", [dateGte]: "2020-01-01", [dateLte]: "2026-12-31", "vote_count.gte": "20" }, maxPages: 150 },
    // Non-English cinema & prestige global TV
    { label: "intl-ja", params: { sort_by: "vote_count.desc", with_original_language: "ja", "vote_count.gte": "15" }, maxPages: 80 },
    { label: "intl-ko", params: { sort_by: "vote_count.desc", with_original_language: "ko", "vote_count.gte": "15" }, maxPages: 80 },
    { label: "intl-fr", params: { sort_by: "vote_count.desc", with_original_language: "fr", "vote_count.gte": "15" }, maxPages: 80 },
    { label: "intl-es", params: { sort_by: "vote_count.desc", with_original_language: "es", "vote_count.gte": "15" }, maxPages: 80 },
    { label: "intl-de-it-hi", params: { sort_by: "vote_count.desc", with_original_language: "de|it|hi|zh|pt|sv|da", "vote_count.gte": "15" }, maxPages: 100 },
  ];
}

async function tmdbGet<T>(url: string, bearer: string, retries = 3): Promise<T | null> {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${bearer}`, Accept: "application/json" },
        signal: AbortSignal.timeout(12000),
      });
      if (res.status === 429) {
        const wait = Number(res.headers.get("retry-after") ?? "2") * 1000 + 300;
        await new Promise((r) => setTimeout(r, Math.min(wait, 10000)));
        continue;
      }
      if (res.status === 404) return null;
      if (!res.ok) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      return (await res.json()) as T;
    } catch {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return null;
}

interface TmdbDiscoverResp {
  page: number;
  total_pages: number;
  results?: Array<{
    id: number;
    adult?: boolean;
    poster_path?: string | null;
    overview?: string | null;
    title?: string;
    name?: string;
  }>;
}

interface TmdbDetailResp {
  id: number;
  adult?: boolean;
  title?: string;
  original_title?: string;
  name?: string;
  original_name?: string;
  overview?: string | null;
  tagline?: string | null;
  poster_path?: string | null;
  release_date?: string | null;
  first_air_date?: string | null;
  last_air_date?: string | null;
  runtime?: number | null;
  episode_run_time?: number[];
  number_of_episodes?: number | null;
  number_of_seasons?: number | null;
  status?: string | null;
  vote_average?: number | null;
  vote_count?: number | null;
  popularity?: number | null;
  original_language?: string | null;
  origin_country?: string[];
  production_countries?: Array<{ iso_3166_1?: string }>;
  genres?: Array<{ name: string }>;
  production_companies?: Array<{ name: string; origin_country?: string }>;
  networks?: Array<{ name: string }>;
  created_by?: Array<{ name: string }>;
  credits?: {
    crew?: Array<{ name: string; job?: string }>;
  };
  external_ids?: {
    imdb_id?: string | null;
  };
  imdb_id?: string | null;
}

function mapStatus(rawStatus: string | null | undefined, year: number | null, kind: "movie" | "tv"): ExpansionWorkInput["status"] {
  if (kind === "tv") {
    const s = (rawStatus ?? "").toLowerCase();
    if (s.includes("returning") || s.includes("in production")) return "ongoing";
    if (s.includes("canceled") || s.includes("cancelled")) return "cancelled";
    if (year && year < 1995) return "classic";
    if (year && year >= 2025) return "new_release";
    return "completed";
  }
  if (year && year < 1990) return "classic";
  if (year && year >= 2025) return "new_release";
  return "completed";
}

function formatDuration(d: TmdbDetailResp, kind: "movie" | "tv"): string | null {
  if (kind === "movie") {
    return d.runtime && d.runtime > 0 ? `${d.runtime} min` : null;
  }
  const seasons = d.number_of_seasons ?? 0;
  const eps = d.number_of_episodes ?? 0;
  if (seasons > 0 && eps > 0) return `${seasons}S · ${eps} ep`;
  if (eps > 0) return `${eps} ep`;
  return null;
}

async function main() {
  const args = parseArgs();
  const bearer = loadEnvKey("TMDB_READ_ACCESS_TOKEN");
  if (!bearer) throw new Error("TMDB_READ_ACCESS_TOKEN missing in .env.local");

  const categorySlug = args.kind === "movie" ? "movies" : "tv-series";
  const prefix = args.kind === "movie" ? "movie-" : "tv-";

  const state = await loadLiveCatalogState();
  const seenTmdbIds = new Set<number>();
  const pendingIds: number[] = [];
  let totalInserted = 0;
  let totalPublished = 0;
  let chunkIndex = 0;

  console.log(
    `[TMDB-${args.kind.toUpperCase()}] Starting expansion target=${args.target} (existing slugs=${state.slugs.size}, existing tmdb ids=${[...state.extIds].filter((k) => k.startsWith(`tmdb:${prefix}`)).length})`
  );

  const buffer: ExpansionWorkInput[] = [];
  const allSlices = buildSlices(args.kind);
  const startIdx = args.startSlice ? allSlices.findIndex((s) => s.label === args.startSlice) : 0;
  const slices = startIdx >= 0 ? allSlices.slice(startIdx) : allSlices;
  if (args.startSlice) console.log(`[TMDB-${args.kind.toUpperCase()}] Resuming from slice "${slices[0]?.label}"`);

  const flushBuffer = async (force = false) => {
    while (buffer.length >= args.chunkSize || (force && buffer.length > 0)) {
      const batch = buffer.splice(0, Math.min(args.chunkSize, buffer.length));
      chunkIndex++;
      if (args.dryRun) {
        console.log(`[DRY-RUN] chunk #${chunkIndex}: would insert ${batch.length} items`);
        totalInserted += batch.length;
      } else {
        const res = await insertAndPublishBatch(categorySlug, batch, state, {
          publish: true,
          chunkLabel: `tmdb-${args.kind}-c${String(chunkIndex).padStart(2, "0")}`,
        });
        totalInserted += res.inserted;
        totalPublished += res.published;
      }
      if (totalInserted >= args.target) return;
    }
  };

    const processIds = async (ids: number[]) => {
      if (ids.length === 0 || totalInserted >= args.target) return;
      const results = await runWithConcurrency(ids, args.concurrency, async (tmdbId) => {
        const detailUrl =
          args.kind === "movie"
            ? `https://api.themoviedb.org/3/movie/${tmdbId}?language=en-US&append_to_response=credits`
            : `https://api.themoviedb.org/3/tv/${tmdbId}?language=en-US&append_to_response=credits,external_ids`;
        const d = await tmdbGet<TmdbDetailResp>(detailUrl, bearer);
        if (!d || d.adult) return null;
        const title = (args.kind === "movie" ? d.title : d.name)?.trim();
        const synopsis = cleanSynopsis(d.overview);
        if (!title || synopsis.length < 40 || !d.poster_path) return null;

        const dateRaw = (args.kind === "movie" ? d.release_date : d.first_air_date)?.trim() || null;
        const releaseDate = dateRaw && /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : null;
        const releaseYear = releaseDate ? Number(releaseDate.slice(0, 4)) : null;
        if (!releaseYear || releaseYear < 1900 || releaseYear > 2027) return null;

        const endRaw = args.kind === "tv" ? d.last_air_date?.trim() : null;
        const endYear = endRaw && /^\d{4}/.test(endRaw) ? Number(endRaw.slice(0, 4)) : null;
        const validEndYear = endYear && endYear >= releaseYear ? endYear : null;

        const posterUrl = `https://image.tmdb.org/t/p/w780${d.poster_path}`;
        const image = await fetchAndVerifyImage(posterUrl, {
          sourceName: "TMDB",
          sourceUrl: `https://www.themoviedb.org/${args.kind}/${tmdbId}`,
          licenseCode: "provider-api",
          attributionRequired: true,
          creditLine: "Poster via The Movie Database (TMDB)",
          minWidthPx: 200,
          minHeightPx: 300,
        });
        if (!image || state.sha256s.has(image.sha256Hash)) return null;

        const creators: ExpansionWorkInput["creators"] = [];
        if (args.kind === "movie") {
          for (const crew of d.credits?.crew ?? []) {
            if (crew.job === "Director" && crew.name) {
              creators.push({ name: crew.name, role: "Director", isPrimary: creators.length === 0 });
              if (creators.length >= 2) break;
            }
          }
        } else {
          for (const cb of d.created_by ?? []) {
            if (cb.name) {
              creators.push({ name: cb.name, role: "Creator", isPrimary: creators.length === 0 });
              if (creators.length >= 2) break;
            }
          }
        }

        const organizations: ExpansionWorkInput["organizations"] = [];
        if (args.kind === "tv" && (d.networks?.length ?? 0) > 0) {
          organizations.push({
            name: d.networks![0].name,
            orgType: "network",
            role: "Network",
            isPrimary: true,
          });
        }
        if ((d.production_companies?.length ?? 0) > 0) {
          organizations.push({
            name: d.production_companies![0].name,
            orgType: "studio",
            role: "Production",
            isPrimary: organizations.length === 0,
          });
        }

        const imdbId = (args.kind === "movie" ? d.imdb_id : d.external_ids?.imdb_id)?.trim() || null;
        const externalIds: ExpansionWorkInput["externalIds"] = [
          {
            provider: "tmdb",
            externalId: `${prefix}${tmdbId}`,
            externalUrl: `https://www.themoviedb.org/${args.kind}/${tmdbId}`,
          },
        ];
        if (imdbId && /^tt\d+$/.test(imdbId)) {
          externalIds.push({
            provider: "imdb",
            externalId: imdbId,
            externalUrl: `https://www.imdb.com/title/${imdbId}/`,
          });
        }

        const originCountry =
          d.origin_country?.[0] ?? d.production_countries?.[0]?.iso_3166_1 ?? null;
        const originalTitle = (args.kind === "movie" ? d.original_title : d.original_name)?.trim();
        const work: ExpansionWorkInput = {
          slug: allocateUniqueSlug(title, releaseYear, state),
          title,
          originalTitle: originalTitle && originalTitle !== title ? originalTitle : null,
          releaseYear,
          releaseDate,
          endYear: validEndYear,
          originCountry,
          originalLanguage: d.original_language ?? null,
          status: mapStatus(d.status, releaseYear, args.kind),
          durationOrLength: formatDuration(d, args.kind),
          ratingScore: d.vote_average && d.vote_average > 0 ? d.vote_average : null,
          tagline: d.tagline ? cleanSynopsis(d.tagline).slice(0, 220) : null,
          synopsis,
          attributes: {
            source: "tmdb_discover_70k",
            tmdb_id: tmdbId,
            vote_count: d.vote_count ?? 0,
          },
          genres: (d.genres ?? []).map((g) => g.name).filter(Boolean),
          creators,
          organizations,
          externalIds,
          image,
        };
        return work;
      });

      const localSlugs = new Set<string>();
      const localShas = new Set<string>();
      for (const w of results) {
        if (!w) continue;
        // Re-allocate slug in case two titles in same batch collided
        let s = w.slug;
        if (localSlugs.has(s) || state.slugs.has(s)) {
          s = `${s}-${w.externalIds?.[0]?.externalId ?? Math.floor(Math.random() * 9999)}`;
          w.slug = s;
        }
        if (localShas.has(w.image.sha256Hash) || state.sha256s.has(w.image.sha256Hash)) continue;
        localSlugs.add(s);
        localShas.add(w.image.sha256Hash);
        buffer.push(w);
      }

      await flushBuffer(false);
    };

    for (const slice of slices) {
      if (totalInserted >= args.target) break;
      console.log(`[TMDB-${args.kind.toUpperCase()}] Scanning slice "${slice.label}" (maxPages=${slice.maxPages})...`);
      for (let page = 1; page <= slice.maxPages; page++) {
        if (totalInserted + buffer.length >= args.target + 40) break;
        const qs = new URLSearchParams({
          include_adult: "false",
          language: "en-US",
          page: String(page),
          ...slice.params,
        });
        const resp = await tmdbGet<TmdbDiscoverResp>(
          `https://api.themoviedb.org/3/discover/${args.kind}?${qs.toString()}`,
          bearer
        );
        if (!resp?.results?.length) break;
        for (const r of resp.results) {
          if (r.adult || !r.poster_path || !r.overview || r.overview.trim().length < 40) continue;
          if (seenTmdbIds.has(r.id)) continue;
          if (state.extIds.has(`tmdb:${prefix}${r.id}`)) continue;
          seenTmdbIds.add(r.id);
          pendingIds.push(r.id);
        }
        if (pendingIds.length >= 120) {
          const take = pendingIds.splice(0, pendingIds.length);
          await processIds(take);
        }
        if (page >= Math.min(resp.total_pages || 1, 500)) break;
      }
      if (pendingIds.length > 0 && totalInserted < args.target) {
        const take = pendingIds.splice(0, pendingIds.length);
        await processIds(take);
      }
    }

    if (totalInserted < args.target && buffer.length > 0) {
      await flushBuffer(true);
    }

    console.log(
      `[TMDB-${args.kind.toUpperCase()}] COMPLETE inserted=${totalInserted} published=${totalPublished}`
    );
}

main().catch((err) => {
  console.error("[TMDB-ERROR]", err);
  process.exit(1);
});
