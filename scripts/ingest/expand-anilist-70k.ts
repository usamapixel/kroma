#!/usr/bin/env npx tsx
/**
 * KROMA Wave B — AniList High-Throughput Verified Expander (Anime & Manga)
 *
 * Pages through AniList public GraphQL (isAdult: false, sort: POPULARITY_DESC),
 * deduplicates against live `slugs`, `sha256_hash`, AND existing `anilist`/`mal`
 * URLs (namespaces new IDs as `anime-<id>` / `manga-<id>` to satisfy uq_ext_id_work
 * across anime & manga!).
 *
 * Automatically verifies cover images (s4.anilist.co, HTTP 200, magic bytes, >=1500 B,
 * unique SHA-256), checks pg_database_size (HARD STOP at 440 MB), inserts + publishes
 * in clean chunks, AND links official AniList `relations` into public.verified_connections!
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/expand-anilist-70k.ts --type ANIME --target 6000 --chunk-size 200
 *   npx.cmd tsx scripts/ingest/expand-anilist-70k.ts --type MANGA --target 6000 --chunk-size 200
 */
import {
  allocateUniqueSlug,
  cleanSynopsis,
  fetchAndVerifyImage,
  insertAndPublishBatch,
  loadLiveCatalogState,
  runWithConcurrency,
  withFreshDbClient,
  type ExpansionWorkInput,
} from "./expand-70k-common";

const ANILIST_URL = "https://graphql.anilist.co";

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string, fallback: string) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const type = get("--type", "ANIME").toUpperCase() as "ANIME" | "MANGA";
  if (type !== "ANIME" && type !== "MANGA") throw new Error("--type must be ANIME or MANGA");
  return {
    type,
    target: Number(get("--target", "6000")),
    chunkSize: Number(get("--chunk-size", "200")),
    startPage: Number(get("--start-page", "1")),
    maxPages: Number(get("--max-pages", "350")),
    startSortIdx: Number(get("--start-sort-idx", "0")),
    dryRun: args.includes("--dry-run"),
  };
}

interface AniListMedia {
  id: number;
  idMal?: number | null;
  type: "ANIME" | "MANGA";
  format?: string | null;
  title: { romaji?: string | null; english?: string | null; native?: string | null };
  description?: string | null;
  status?: string | null;
  episodes?: number | null;
  chapters?: number | null;
  volumes?: number | null;
  startDate?: { year?: number | null; month?: number | null; day?: number | null };
  endDate?: { year?: number | null };
  averageScore?: number | null;
  popularity?: number | null;
  countryOfOrigin?: string | null;
  genres?: string[];
  coverImage?: { extraLarge?: string | null; large?: string | null };
  studios?: { nodes?: Array<{ name: string; isAnimationStudio?: boolean }> };
  staff?: { edges?: Array<{ role?: string; node?: { name?: { full?: string; native?: string } } }> };
  relations?: {
    edges?: Array<{
      relationType?: string;
      node?: { id?: number; type?: "ANIME" | "MANGA" };
    }>;
  };
}

const QUERY = `
query ($page: Int, $perPage: Int, $type: MediaType, $sort: [MediaSort]) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { hasNextPage currentPage }
    media(type: $type, sort: $sort, isAdult: false) {
      id
      idMal
      type
      format
      title { romaji english native }
      description(asHtml: false)
      status
      episodes
      chapters
      volumes
      startDate { year month day }
      endDate { year }
      averageScore
      popularity
      countryOfOrigin
      genres
      coverImage { extraLarge large }
      studios(isMain: true) { nodes { name isAnimationStudio } }
      staff(perPage: 4, sort: RELEVANCE) { edges { role node { name { full native } } } }
      relations {
        edges {
          relationType
          node { id type }
        }
      }
    }
  }
}`;

function mapAniStatus(raw: string | null | undefined, year: number | null): ExpansionWorkInput["status"] {
  switch (raw) {
    case "RELEASING":
      return "ongoing";
    case "HIATUS":
      return "hiatus";
    case "CANCELLED":
      return "cancelled";
    default:
      if (year && year < 1995) return "classic";
      if (year && year >= 2025) return "new_release";
      return "completed";
  }
}

function mapAniRelation(raw: string | undefined): { relationType: string; isBidirectional: boolean } | null {
  switch (raw) {
    case "ADAPTATION":
      return { relationType: "adaptation_of", isBidirectional: false };
    case "SEQUEL":
      return { relationType: "prequel_to", isBidirectional: false };
    case "PREQUEL":
      return { relationType: "sequel_to", isBidirectional: false };
    case "SPIN_OFF":
      return { relationType: "spinoff_of", isBidirectional: false };
    case "SIDE_STORY":
      return { relationType: "companion_work", isBidirectional: true };
    case "ALTERNATIVE":
      return { relationType: "remake_of", isBidirectional: false };
    case "PARENT":
      return { relationType: "spinoff_of", isBidirectional: false };
    default:
      return null;
  }
}

function pad2(n: number | null | undefined): string {
  return String(n ?? 1).padStart(2, "0");
}

async function fetchAniListPage(type: "ANIME" | "MANGA", page: number, sort: string): Promise<{ media: AniListMedia[]; hasNextPage: boolean } | null> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(ANILIST_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          query: QUERY,
          variables: { page, perPage: 50, type, sort: [sort] },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 429) {
        const retry = Number(res.headers.get("retry-after") ?? "20") * 1000 + 1000;
        console.log(`[ANILIST] 429 rate limited; waiting ${Math.round(retry / 1000)}s...`);
        await new Promise((r) => setTimeout(r, Math.min(retry, 65000)));
        continue;
      }
      if (!res.ok) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      const json = (await res.json()) as {
        data?: { Page?: { pageInfo?: { hasNextPage?: boolean }; media?: AniListMedia[] } };
      };
      const pageData = json?.data?.Page;
      if (!pageData?.media) return null;
      return { media: pageData.media, hasNextPage: Boolean(pageData.pageInfo?.hasNextPage) };
    } catch {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  return null;
}

async function main() {
  const args = parseArgs();
  const categorySlug = args.type === "ANIME" ? "anime" : "manga";
  const prefix = args.type === "ANIME" ? "anime" : "manga";

  const state = await loadLiveCatalogState();
  // Load existing AniList & MAL URLs specifically scoped by /anime/ or /manga/
  const existingUrlsRows = await withFreshDbClient(async (client) => {
    const r = await client.query<{ provider: string; external_url: string; work_id: string }>(`
      SELECT provider, external_url, work_id
      FROM public.external_identifiers
      WHERE work_id IS NOT NULL AND provider IN ('anilist', 'mal') AND external_url IS NOT NULL
    `);
    return r.rows;
  });
  const existingAnilistIds = new Set<string>(); // `anime:123` or `manga:123`
  const existingMalIds = new Set<string>();
  const anilistToWorkId = new Map<string, string>();
  for (const r of existingUrlsRows) {
      const m = r.external_url.match(/\/(anime|manga)\/(\d+)/i);
      if (!m) continue;
      const key = `${m[1].toLowerCase()}:${m[2]}`;
      if (r.provider === "anilist") {
        existingAnilistIds.add(key);
        anilistToWorkId.set(key, r.work_id);
      } else if (r.provider === "mal") {
        existingMalIds.add(key);
      }
    }

    console.log(
      `[ANILIST-${args.type}] Starting target=${args.target} (existing anilist=${existingAnilistIds.size}, mal=${existingMalIds.size})`
    );

    const seenIds = new Set<number>();
    const pendingRelations: Array<{ srcKey: string; tgtKey: string; relationType: string; isBidirectional: boolean }> = [];
    const buffer: ExpansionWorkInput[] = [];
    let totalInserted = 0;
    let totalPublished = 0;
    let chunkIndex = 0;

    const flushBuffer = async (force = false) => {
      while (buffer.length >= args.chunkSize || (force && buffer.length > 0)) {
        const batch = buffer.splice(0, Math.min(args.chunkSize, buffer.length));
        chunkIndex++;
        if (args.dryRun) {
          console.log(`[DRY-RUN] chunk #${chunkIndex}: would insert ${batch.length}`);
          totalInserted += batch.length;
        } else {
          const res = await insertAndPublishBatch(categorySlug, batch, state, {
            publish: true,
            chunkLabel: `anilist-${prefix}-c${String(chunkIndex).padStart(2, "0")}`,
          });
          totalInserted += res.inserted;
          totalPublished += res.published;
        }
        if (totalInserted >= args.target) return;
      }
    };

    const sortModes = ["POPULARITY_DESC", "SCORE_DESC", "FAVOURITES_DESC", "START_DATE_DESC"];
    for (let si = args.startSortIdx; si < sortModes.length; si++) {
      const sort = sortModes[si];
      if (totalInserted >= args.target) break;
      const firstPage = si === args.startSortIdx ? args.startPage : 1;
      for (let page = firstPage; page <= args.maxPages; page++) {
        if (totalInserted + buffer.length >= args.target + 40) break;
        const result = await fetchAniListPage(args.type, page, sort);
        if (!result || result.media.length === 0) break;

        const candidates: AniListMedia[] = [];
        for (const m of result.media) {
          if (seenIds.has(m.id)) continue;
          seenIds.add(m.id);
          const aKey = `${prefix}:${m.id}`;
          const mKey = m.idMal ? `${prefix}:${m.idMal}` : null;
          // Capture relations even for skipped existing rows
          for (const edge of m.relations?.edges ?? []) {
            if (!edge.node?.id || !edge.node?.type) continue;
            const mapped = mapAniRelation(edge.relationType);
            if (!mapped) continue;
            const tgtPrefix = edge.node.type === "ANIME" ? "anime" : "manga";
            pendingRelations.push({
              srcKey: aKey,
              tgtKey: `${tgtPrefix}:${edge.node.id}`,
              relationType: mapped.relationType,
              isBidirectional: mapped.isBidirectional,
            });
          }
          if (existingAnilistIds.has(aKey)) continue;
          if (mKey && existingMalIds.has(mKey)) continue;
          if (!m.coverImage?.extraLarge && !m.coverImage?.large) continue;
          const syn = cleanSynopsis(m.description);
          if (syn.length < 40) continue;
          const yr = m.startDate?.year ?? null;
          if (!yr || yr < 1917 || yr > 2027) continue;
          candidates.push(m);
        }

        const verified = await runWithConcurrency(candidates, 10, async (m) => {
          const title = (m.title.english || m.title.romaji || m.title.native || "").trim();
          const syn = cleanSynopsis(m.description);
          const coverUrl = m.coverImage?.extraLarge || m.coverImage?.large || "";
          if (!title || !coverUrl) return null;

          const image = await fetchAndVerifyImage(coverUrl, {
            sourceName: "AniList",
            sourceUrl: `https://anilist.co/${prefix}/${m.id}`,
            licenseCode: "provider-api",
            attributionRequired: true,
            creditLine: "Cover via AniList",
            minWidthPx: 180,
            minHeightPx: 250,
          });
          if (!image || state.sha256s.has(image.sha256Hash)) return null;

          const yr = m.startDate!.year!;
          const releaseDate =
            m.startDate?.month && m.startDate?.day
              ? `${yr}-${pad2(m.startDate.month)}-${pad2(m.startDate.day)}`
              : null;
          const endYear = m.endDate?.year && m.endDate.year >= yr ? m.endDate.year : null;
          const durationOrLength =
            args.type === "ANIME"
              ? m.episodes && m.episodes > 0
                ? `${m.episodes} ep`
                : m.format || null
              : m.volumes && m.volumes > 0
                ? `${m.volumes} vol`
                : m.chapters && m.chapters > 0
                  ? `${m.chapters} ch`
                  : m.format || null;

          const creators: ExpansionWorkInput["creators"] = [];
          for (const se of m.staff?.edges ?? []) {
            const name = se.node?.name?.full?.trim();
            if (!name) continue;
            creators.push({
              name,
              nativeName: se.node?.name?.native ?? null,
              role: se.role ? se.role.slice(0, 50) : args.type === "ANIME" ? "Staff" : "Author",
              isPrimary: creators.length === 0,
            });
            if (creators.length >= 2) break;
          }

          const organizations: ExpansionWorkInput["organizations"] = [];
          for (const st of m.studios?.nodes ?? []) {
            if (!st.name) continue;
            organizations.push({
              name: st.name,
              orgType: "studio",
              role: st.isAnimationStudio ? "Animation Studio" : "Producer",
              isPrimary: organizations.length === 0,
            });
            if (organizations.length >= 1) break;
          }

          const externalIds: ExpansionWorkInput["externalIds"] = [
            {
              provider: "anilist",
              externalId: `${prefix}-${m.id}`,
              externalUrl: `https://anilist.co/${prefix}/${m.id}`,
            },
          ];
          if (m.idMal) {
            externalIds.push({
              provider: "mal",
              externalId: `${prefix}-${m.idMal}`,
              externalUrl: `https://myanimelist.net/${prefix}/${m.idMal}`,
            });
          }

          const work: ExpansionWorkInput = {
            slug: allocateUniqueSlug(title, yr, state),
            title,
            originalTitle: m.title.native && m.title.native !== title ? m.title.native : null,
            releaseYear: yr,
            releaseDate,
            endYear,
            originCountry: m.countryOfOrigin ?? "JP",
            originalLanguage:
              m.countryOfOrigin === "KR" ? "ko" : m.countryOfOrigin === "CN" ? "zh" : "ja",
            status: mapAniStatus(m.status, yr),
            durationOrLength,
            ratingScore: m.averageScore && m.averageScore > 0 ? m.averageScore / 10 : null,
            synopsis: syn,
            attributes: {
              source: "anilist_70k",
              anilist_id: m.id,
              mal_id: m.idMal ?? null,
              format: m.format ?? null,
              popularity: m.popularity ?? 0,
            },
            genres: (m.genres ?? []).slice(0, 5),
            creators,
            organizations,
            externalIds,
            image,
          };
          return work;
        });

        const localSlugs = new Set<string>();
        const localShas = new Set<string>();
        for (const w of verified) {
          if (!w) continue;
          if (localSlugs.has(w.slug) || state.slugs.has(w.slug)) {
            w.slug = `${w.slug}-${w.externalIds?.[0]?.externalId ?? Math.floor(Math.random() * 9999)}`;
          }
          if (localShas.has(w.image.sha256Hash) || state.sha256s.has(w.image.sha256Hash)) continue;
          localSlugs.add(w.slug);
          localShas.add(w.image.sha256Hash);
          buffer.push(w);
        }

        await flushBuffer(false);
        if (!result.hasNextPage) break;
        // Polite delay for AniList (90 req/min limit)
        await new Promise((r) => setTimeout(r, 950));
      }
    }

    if (totalInserted < args.target && buffer.length > 0) {
      await flushBuffer(true);
    }

    // Link official AniList relations into public.verified_connections
    if (!args.dryRun && pendingRelations.length > 0) {
      const linked = await withFreshDbClient(async (client) => {
        const mapRes = await client.query<{ external_url: string; work_id: string }>(`
          SELECT external_url, work_id
          FROM public.external_identifiers
          WHERE work_id IS NOT NULL AND provider = 'anilist' AND external_url IS NOT NULL
        `);
        anilistToWorkId.clear();
        for (const r of mapRes.rows) {
          const m = r.external_url.match(/\/(anime|manga)\/(\d+)/i);
          if (m) anilistToWorkId.set(`${m[1].toLowerCase()}:${m[2]}`, r.work_id);
        }

        const relPayload: Array<{
          src: string;
          tgt: string;
          rel: string;
          bi: boolean;
          expl: string;
          url: string;
        }> = [];
        for (const rel of pendingRelations) {
          const srcId = anilistToWorkId.get(rel.srcKey);
          const tgtId = anilistToWorkId.get(rel.tgtKey);
          if (!srcId || !tgtId || srcId === tgtId) continue;
          relPayload.push({
            src: srcId,
            tgt: tgtId,
            rel: rel.relationType,
            bi: rel.isBidirectional,
            expl: `Official AniList ${rel.relationType.replace(/_/g, " ")} relationship.`,
            url: `https://anilist.co/${rel.srcKey.replace(":", "/")}`,
          });
        }
        if (relPayload.length === 0) return 0;
        let total = 0;
        for (let i = 0; i < relPayload.length; i += 500) {
          const slice = relPayload.slice(i, i + 500);
          const r = await client.query(
            `INSERT INTO public.verified_connections (
               source_work_id, target_work_id, relation_type, is_bidirectional,
               explanation, evidence_type, evidence_source, evidence_url
             )
             SELECT r.src, r.tgt, r.rel, r.bi, r.expl, 'api_relation', 'AniList GraphQL', r.url
             FROM jsonb_to_recordset($1::jsonb) AS r(
               src uuid, tgt uuid, rel text, bi boolean, expl text, url text
             )
             ON CONFLICT DO NOTHING`,
            [JSON.stringify(slice)]
          );
          total += r.rowCount ?? 0;
        }
        return total;
      });
      console.log(`[ANILIST-${args.type}] Linked ${linked} new verified_connections!`);
    }

    console.log(
      `[ANILIST-${args.type}] COMPLETE inserted=${totalInserted} published=${totalPublished}`
    );
}

main().catch((err) => {
  console.error("[ANILIST-ERROR]", err);
  process.exit(1);
});
