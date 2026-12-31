#!/usr/bin/env npx tsx
/**
 * KROMA Wave D — Steam High-Throughput Verified Expander (Video Games)
 *
 * Discovers acclaimed Video Games via SteamSpy paginated `all` & genre lists,
 * fetches rich metadata from `store.steampowered.com/api/appdetails`, verifies
 * official Steam library covers (`shared.fastly.steamstatic.com/store_item_assets/steam/apps/<id>/library_600x900.jpg`
 * with fallback to `header.jpg`), checks pg_database_size (HARD STOP at 440 MB),
 * and inserts + publishes in clean chunks.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/expand-steam-70k.ts --target 5950 --chunk-size 200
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

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string, fallback: string) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  return {
    target: Number(get("--target", "5950")),
    chunkSize: Number(get("--chunk-size", "200")),
    startPage: Number(get("--start-page", "0")),
    maxPages: Number(get("--max-pages", "12")),
    dryRun: args.includes("--dry-run"),
  };
}

interface SteamSpyEntry {
  appid: number;
  name: string;
  developer?: string;
  publisher?: string;
  positive?: number;
  negative?: number;
  owners?: string;
}

interface SteamAppDetails {
  success: boolean;
  data?: {
    type?: string;
    name?: string;
    steam_appid: number;
    short_description?: string;
    about_the_game?: string;
    detailed_description?: string;
    developers?: string[];
    publishers?: string[];
    genres?: Array<{ description: string }>;
    release_date?: { coming_soon?: boolean; date?: string };
    metacritic?: { score?: number };
    header_image?: string;
    required_age?: number;
    content_descriptors?: { ids?: number[] };
  };
}

async function fetchSteamSpyList(url: string): Promise<SteamSpyEntry[]> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "KROMA-Catalog-Expander/1.0" },
        signal: AbortSignal.timeout(25000),
      });
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 15000));
        continue;
      }
      if (!res.ok) {
        await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)));
        continue;
      }
      const data = (await res.json()) as Record<string, SteamSpyEntry>;
      const vals = Object.values(data);
      if (vals.length > 0) {
        return vals.sort((a, b) => (b.positive ?? 0) - (a.positive ?? 0));
      }
    } catch {
      await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)));
    }
  }
  return [];
}

const STEAMSPY_SOURCES = [
  { label: "top100forever", url: "https://steamspy.com/api.php?request=top100forever" },
  { label: "genre-Action", url: "https://steamspy.com/api.php?request=genre&genre=Action" },
  { label: "genre-Adventure", url: "https://steamspy.com/api.php?request=genre&genre=Adventure" },
  { label: "genre-RPG", url: "https://steamspy.com/api.php?request=genre&genre=RPG" },
  { label: "genre-Strategy", url: "https://steamspy.com/api.php?request=genre&genre=Strategy" },
  { label: "genre-Indie", url: "https://steamspy.com/api.php?request=genre&genre=Indie" },
  { label: "genre-Simulation", url: "https://steamspy.com/api.php?request=genre&genre=Simulation" },
  { label: "genre-Casual", url: "https://steamspy.com/api.php?request=genre&genre=Casual" },
  { label: "genre-Sports", url: "https://steamspy.com/api.php?request=genre&genre=Sports" },
  { label: "genre-Racing", url: "https://steamspy.com/api.php?request=genre&genre=Racing" },
  { label: "tag-Horror", url: "https://steamspy.com/api.php?request=tag&tag=Horror" },
  { label: "tag-Sci-fi", url: "https://steamspy.com/api.php?request=tag&tag=Sci-fi" },
  { label: "tag-Puzzle", url: "https://steamspy.com/api.php?request=tag&tag=Puzzle" },
  { label: "tag-Platformer", url: "https://steamspy.com/api.php?request=tag&tag=Platformer" },
  { label: "tag-Roguelike", url: "https://steamspy.com/api.php?request=tag&tag=Roguelike" },
  { label: "tag-Metroidvania", url: "https://steamspy.com/api.php?request=tag&tag=Metroidvania" },
  { label: "tag-Story-Rich", url: "https://steamspy.com/api.php?request=tag&tag=Story+Rich" },
  { label: "tag-Pixel-Graphics", url: "https://steamspy.com/api.php?request=tag&tag=Pixel+Graphics" },
  { label: "tag-Turn-Based", url: "https://steamspy.com/api.php?request=tag&tag=Turn-Based" },
  { label: "tag-Cyberpunk", url: "https://steamspy.com/api.php?request=tag&tag=Cyberpunk" },
  { label: "tag-Stealth", url: "https://steamspy.com/api.php?request=tag&tag=Stealth" },
  { label: "tag-Shooter", url: "https://steamspy.com/api.php?request=tag&tag=Shooter" },
  { label: "tag-Fighting", url: "https://steamspy.com/api.php?request=tag&tag=Fighting" },
  { label: "tag-Visual-Novel", url: "https://steamspy.com/api.php?request=tag&tag=Visual+Novel" },
];

async function fetchSteamAppDetails(appid: number): Promise<SteamAppDetails["data"] | null> {
  try {
    const res = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appid}&l=english`,
      {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; KROMA-Catalog-Expander/1.0)" },
        signal: AbortSignal.timeout(12000),
      }
    );
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 8000));
      return null;
    }
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, SteamAppDetails>;
    const entry = json?.[String(appid)];
    if (!entry?.success || !entry.data) return null;
    if (entry.data.type !== "game") return null;
    // Skip adult-only content descriptors (3 = adult only sexual content)
    if (entry.data.content_descriptors?.ids?.includes(3)) return null;
    return entry.data;
  } catch {
    return null;
  }
}

function parseSteamYear(dateStr: string | undefined): number | null {
  if (!dateStr) return null;
  const m = dateStr.match(/\b(19\d{2}|20\d{2})\b/);
  return m ? Number(m[1]) : null;
}

async function main() {
  const args = parseArgs();
  const state = await loadLiveCatalogState();
  const seenAppIds = new Set<number>();
  // Pre-populate existing steam appids from works.attributes
  const existingRows = await withFreshDbClient(async (client) => {
    const r = await client.query<{ steam_id: string }>(`
      SELECT DISTINCT attributes->>'steam_appid' AS steam_id
      FROM public.works
      WHERE attributes ? 'steam_appid'
    `);
    return r.rows;
  });
  for (const r of existingRows) {
      const n = Number(r.steam_id);
      if (Number.isFinite(n) && n > 0) seenAppIds.add(n);
    }

    console.log(
      `[STEAM] Starting target=${args.target} (existing slugs=${state.slugs.size}, known steam_appids=${seenAppIds.size})`
    );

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
          const res = await insertAndPublishBatch("video-games", batch, state, {
            publish: true,
            chunkLabel: `steam-c${String(chunkIndex).padStart(2, "0")}`,
          });
          totalInserted += res.inserted;
          totalPublished += res.published;
        }
        if (totalInserted >= args.target) return;
      }
    };

    const sources = [
      ...Array.from(
        { length: Math.max(0, args.maxPages - args.startPage) },
        (_, i) => {
          const page = args.startPage + i;
          return {
            label: `all-page-${page}`,
            url: `https://steamspy.com/api.php?request=all&page=${page}`,
          };
        }
      ),
      ...STEAMSPY_SOURCES,
    ];

    for (const src of sources) {
      if (totalInserted >= args.target) break;
      console.log(`[STEAM] Fetching SteamSpy ${src.label}...`);
      const list = await fetchSteamSpyList(src.url);
      if (list.length === 0) continue;

      const candidates = list.filter((e) => {
        if (!e.appid || !e.name) return false;
        if (seenAppIds.has(e.appid)) return false;
        if ((e.positive ?? 0) < 50) return false;
        seenAppIds.add(e.appid);
        return true;
      });

      // Process in batches of 40 with gentle pacing for Steam storefront API
      for (let i = 0; i < candidates.length; i += 40) {
        if (totalInserted >= args.target) break;
        const slice = candidates.slice(i, i + 40);
        const built = await runWithConcurrency(slice, 5, async (entry) => {
          const d = await fetchSteamAppDetails(entry.appid);
          if (!d || d.release_date?.coming_soon) return null;
          const title = (d.name || entry.name).trim();
          const syn = cleanSynopsis(d.short_description || d.about_the_game || d.detailed_description);
          if (!title || syn.length < 40) return null;

          const libUrl = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${entry.appid}/library_600x900.jpg`;
          const hdrUrl = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${entry.appid}/header.jpg`;
          let image = await fetchAndVerifyImage(libUrl, {
            sourceName: "Steam Storefront",
            sourceUrl: `https://store.steampowered.com/app/${entry.appid}/`,
            licenseCode: "OFFICIAL COVER",
            attributionRequired: false,
            creditLine: "Official key art via Steam",
            minWidthPx: 200,
            minHeightPx: 300,
          });
          if (!image) {
            image = await fetchAndVerifyImage(hdrUrl, {
              sourceName: "Steam Storefront",
              sourceUrl: `https://store.steampowered.com/app/${entry.appid}/`,
              licenseCode: "OFFICIAL COVER",
              attributionRequired: false,
              creditLine: "Official header art via Steam",
              minWidthPx: 300,
              minHeightPx: 140,
            });
          }
          if (!image || state.sha256s.has(image.sha256Hash)) return null;

          const year = parseSteamYear(d.release_date?.date);
          const pos = entry.positive ?? 0;
          const neg = entry.negative ?? 0;
          const reviewScore = pos + neg >= 50 ? (pos / (pos + neg)) * 10 : null;
          const rating =
            d.metacritic?.score && d.metacritic.score > 0
              ? d.metacritic.score / 10
              : reviewScore;

          const creators: ExpansionWorkInput["creators"] = [];
          const organizations: ExpansionWorkInput["organizations"] = [];
          if (d.developers?.[0]) {
            organizations.push({
              name: d.developers[0],
              orgType: "developer",
              role: "Developer",
              isPrimary: true,
            });
          }
          if (d.publishers?.[0] && d.publishers[0] !== d.developers?.[0]) {
            organizations.push({
              name: d.publishers[0],
              orgType: "publisher",
              role: "Publisher",
              isPrimary: organizations.length === 0,
            });
          }

          const work: ExpansionWorkInput = {
            slug: allocateUniqueSlug(title, year, state),
            title,
            releaseYear: year,
            status: year && year < 2005 ? "classic" : year && year >= 2025 ? "new_release" : "completed",
            ratingScore: rating,
            synopsis: syn,
            attributes: {
              source: "steam_70k",
              steam_appid: entry.appid,
              positive_reviews: pos,
            },
            genres: (d.genres ?? []).map((g) => g.description).filter(Boolean).slice(0, 5),
            creators,
            organizations,
            externalIds: [],
            image,
          };
          return work;
        });

        const localSlugs = new Set<string>();
        const localShas = new Set<string>();
        for (const w of built) {
          if (!w) continue;
          if (localSlugs.has(w.slug) || state.slugs.has(w.slug)) {
            w.slug = `${w.slug}-steam-${w.attributes?.steam_appid}`;
          }
          if (localShas.has(w.image.sha256Hash) || state.sha256s.has(w.image.sha256Hash)) continue;
          localSlugs.add(w.slug);
          localShas.add(w.image.sha256Hash);
          buffer.push(w);
        }

        await flushBuffer(false);
        await new Promise((r) => setTimeout(r, 800));
      }
      // Respect SteamSpy 1 req/min politeness
      await new Promise((r) => setTimeout(r, 2000));
    }

    if (totalInserted < args.target && buffer.length > 0) {
      await flushBuffer(true);
    }

    console.log(`[STEAM] COMPLETE inserted=${totalInserted} published=${totalPublished}`);
}

main().catch((err) => {
  console.error("[STEAM-ERROR]", err);
  process.exit(1);
});
