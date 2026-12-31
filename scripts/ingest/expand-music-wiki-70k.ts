#!/usr/bin/env npx tsx
/**
 * KROMA Ultra-Fast Music Expander (Apple iTunes + Batched Wikipedia MediaWiki Extracts)
 *
 * Uses Apple iTunes Search API for verified album metadata & 600x600bb cover artwork,
 * paired with batched Wikipedia MediaWiki API `prop=extracts` (20 titles per HTTP request)
 * for genuine, high-signal 2–3 sentence album synopses (~50x faster than 1-by-1 REST calls!).
 *
 * Hard invariants:
 * - Zero formulaic/stub synopses (every album requires a real >=70-char Wikipedia album extract).
 * - Deduplicates against live `slugs`, `sha256_hash`, and cleaned title+artist pairs.
 * - Uses short-lived `withFreshDbClient` + bulk `jsonb_to_recordset` + 440 MB DB hard stop.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/expand-music-wiki-70k.ts --target 6000 --chunk-size 250
 */
import fs from "node:fs";
import {
  allocateUniqueSlug,
  cleanSynopsis,
  fetchAndVerifyImage,
  insertAndPublishBatch,
  loadLiveCatalogState,
  runWithConcurrency,
  slugify,
  type ExpansionWorkInput,
} from "./expand-70k-common";

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string, fallback: string) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  return {
    target: Number(get("--target", "5800")),
    chunkSize: Number(get("--chunk-size", "250")),
    startArtist: Number(get("--start-artist", "0")),
    dryRun: args.includes("--dry-run"),
  };
}

interface ItunesAlbum {
  collectionId?: number;
  collectionName?: string;
  artistName?: string;
  primaryGenreName?: string;
  releaseDate?: string;
  artworkUrl100?: string;
  collectionViewUrl?: string;
  previewUrl?: string;
  trackCount?: number;
  copyright?: string;
  country?: string;
}

const MUSIC_EXTRACT_RE =
  /\b(album|studio album|debut album|live album|compilation|greatest hits|extended play|ep|soundtrack|mixtape|double album|concept album|box set|record|lp|release)\b/i;

const CLEAN_SUFFIX_RE =
  /\s*[\(\[](deluxe|remaster|expanded|bonus|explicit|clean|edition|version|anniversary|special|international|standard|collector|mono|stereo|reissue|super deluxe|legacy|platinum|gold|japan|uk|us|disc|vol\.?\s*\d+).*?[\)\]]/gi;

function stripEditionSuffix(title: string): string {
  return title
    .replace(CLEAN_SUFFIX_RE, "")
    .replace(/\s*[-–—]\s*(EP|Single|Remastered.*|Deluxe.*)$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function loadArtists(): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const addFile = (p: string) => {
    if (!fs.existsSync(p)) return;
    const json = JSON.parse(fs.readFileSync(p, "utf-8")) as { music?: string[] };
    for (const a of json.music ?? []) {
      const k = a.trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(a.trim());
      }
    }
  };
  addFile("reports/expansion-70k-music-extra.json");
  addFile("reports/expansion-70k-queries.json");
  return out;
}

async function fetchItunesAlbums(artist: string): Promise<ItunesAlbum[]> {
  const url = `https://itunes.apple.com/search?${new URLSearchParams({
    term: artist,
    media: "music",
    entity: "album",
    country: "US",
    limit: "100",
  }).toString()}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (res.status === 429 || res.status === 403) {
        await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)));
        continue;
      }
      if (!res.ok) return [];
      const data = (await res.json()) as { results?: ItunesAlbum[] };
      return Array.isArray(data.results) ? data.results : [];
    } catch {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  return [];
}

async function fetchWikiExtractsBatch(titles: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const unique = Array.from(new Set(titles.map((t) => t.trim()).filter(Boolean)));
  for (let i = 0; i < unique.length; i += 20) {
    const chunk = unique.slice(i, i + 20);
    const url = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({
      action: "query",
      prop: "extracts",
      exintro: "1",
      explaintext: "1",
      exchars: "460",
      redirects: "1",
      format: "json",
      titles: chunk.join("|"),
    }).toString()}`;
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "KROMA-Catalog-Expander/1.0 (https://kroma-phi-six.vercel.app)",
        },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        query?: {
          normalized?: Array<{ from: string; to: string }>;
          redirects?: Array<{ from: string; to: string }>;
          pages?: Record<string, { title?: string; extract?: string; missing?: string }>;
        };
      };
      const normMap = new Map<string, string>();
      for (const n of json.query?.normalized ?? []) normMap.set(n.from, n.to);
      const redirMap = new Map<string, string>();
      for (const r of json.query?.redirects ?? []) redirMap.set(r.from, r.to);

      const pageExtract = new Map<string, string>();
      for (const p of Object.values(json.query?.pages ?? {})) {
        if (p.missing !== undefined || !p.title || !p.extract) continue;
        const ext = cleanSynopsis(p.extract);
        if (ext.length >= 70 && MUSIC_EXTRACT_RE.test(ext)) {
          pageExtract.set(p.title, ext);
        }
      }
      for (const orig of chunk) {
        let cur = normMap.get(orig) ?? orig;
        for (let hop = 0; hop < 3; hop++) {
          const next = redirMap.get(cur);
          if (!next) break;
          cur = next;
        }
        const ext = pageExtract.get(cur);
        if (ext) result.set(orig, ext);
      }
    } catch {
      // skip failed wiki batch
    }
  }
  return result;
}

function isGoodExtract(ext: string, artist: string, isBareTitle: boolean): boolean {
  if (!ext || ext.length < 70) return false;
  if (/may refer to:/i.test(ext)) return false;
  const lower = ext.toLowerCase();
  if (!MUSIC_EXTRACT_RE.test(lower)) return false;
  if (isBareTitle) {
    const tokens = artist
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !["the", "and", "for", "with"].includes(t));
    if (tokens.length > 0 && !tokens.some((t) => lower.includes(t))) return false;
  }
  return true;
}

async function main() {
  const args = parseArgs();
  const artists = loadArtists();
  const state = await loadLiveCatalogState();
  console.log(
    `[MUSIC-WIKI] Starting target=${args.target} artists=${artists.length} startArtist=${args.startArtist} (existing slugs=${state.slugs.size})`
  );

  const seenPair = new Set<string>();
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
        const res = await insertAndPublishBatch("music", batch, state, {
          publish: true,
          chunkLabel: `music-wiki-c${String(chunkIndex).padStart(2, "0")}`,
        });
        totalInserted += res.inserted;
        totalPublished += res.published;
      }
      if (totalInserted >= args.target) return;
    }
  };

  // Process artists in groups of 4 to batch API calls cleanly without hitting rate limits
  for (let ai = args.startArtist; ai < artists.length; ai += 4) {
    if (totalInserted >= args.target) break;
    const artistGroup = artists.slice(ai, ai + 4);
    const groupAlbums = await runWithConcurrency(artistGroup, 4, (a) => fetchItunesAlbums(a));

    const candidates: Array<{ album: ItunesAlbum; cleanTitle: string; artist: string; c1: string; c2: string; c3: string }> = [];
    for (let j = 0; j < artistGroup.length; j++) {
      for (const album of groupAlbums[j]) {
        const rawTitle = (album.collectionName ?? "").trim();
        const artist = (album.artistName ?? "").trim();
        if (!rawTitle || !artist || !album.artworkUrl100) continue;
        if (!album.artworkUrl100.includes("mzstatic.com")) continue;
        if ((album.trackCount ?? 0) < 2) continue; // skip single tracks
        if (/ - Single$/i.test(rawTitle)) continue;

        const cleanTitle = stripEditionSuffix(rawTitle);
        if (cleanTitle.length < 2) continue;
        const pairKey = `${slugify(cleanTitle)}::${slugify(artist)}`;
        if (seenPair.has(pairKey)) continue;
        seenPair.add(pairKey);

        candidates.push({
          album,
          cleanTitle,
          artist,
          c1: `${cleanTitle} (${artist} album)`,
          c2: `${cleanTitle} (album)`,
          c3: cleanTitle,
        });
      }
    }

    if (candidates.length === 0) continue;

    // 1. Batched Wikipedia lookup for (artist album) + (album) first
    const wikiTitles1 = candidates.flatMap((c) => [c.c1, c.c2]);
    const extracts = await fetchWikiExtractsBatch(wikiTitles1);

    // 2. Fallback batched lookup on bare titles only for unresolved items
    const unresolvedBare = candidates
      .filter((c) => !extracts.has(c.c1) && !extracts.has(c.c2))
      .map((c) => c.c3);
    const bareExtracts =
      unresolvedBare.length > 0 ? await fetchWikiExtractsBatch(unresolvedBare) : new Map<string, string>();

    const matched: Array<{ album: ItunesAlbum; cleanTitle: string; artist: string; synopsis: string }> = [];
    for (const c of candidates) {
      let syn = "";
      if (extracts.has(c.c1) && isGoodExtract(extracts.get(c.c1)!, c.artist, false)) {
        syn = extracts.get(c.c1)!;
      } else if (extracts.has(c.c2) && isGoodExtract(extracts.get(c.c2)!, c.artist, false)) {
        syn = extracts.get(c.c2)!;
      } else if (bareExtracts.has(c.c3) && isGoodExtract(bareExtracts.get(c.c3)!, c.artist, true)) {
        syn = bareExtracts.get(c.c3)!;
      }
      if (!syn) continue;
      // Avoid bare slug duplicate with existing album in DB
      const rawSlug = slugify(c.cleanTitle);
      if (state.slugs.has(rawSlug) && !state.slugs.has(`${rawSlug}-album`)) {
        // still allow disambiguated slug via allocateUniqueSlug
      }
      matched.push({ album: c.album, cleanTitle: c.cleanTitle, artist: c.artist, synopsis: syn });
    }

    const built = await runWithConcurrency(matched, 14, async (m) => {
      const artUrl = m.album.artworkUrl100!.replace(/\d+x\d+bb\.(jpg|png|webp)$/i, "600x600bb.jpg");
      const image = await fetchAndVerifyImage(artUrl, {
        sourceName: "Apple Media CDN",
        sourceUrl: m.album.collectionViewUrl ?? null,
        licenseCode: "editorial-unverified",
        attributionRequired: false,
        creditLine: "Cover via Apple Music",
        minWidthPx: 200,
        minHeightPx: 200,
      });
      if (!image || state.sha256s.has(image.sha256Hash)) return null;

      const releaseDate =
        m.album.releaseDate && /^\d{4}-\d{2}-\d{2}/.test(m.album.releaseDate)
          ? m.album.releaseDate.slice(0, 10)
          : null;
      const yr = releaseDate ? Number(releaseDate.slice(0, 4)) : null;
      const validYear = yr && yr >= 1900 && yr <= 2027 ? yr : null;

      const attrs: Record<string, unknown> = { source: "itunes_wiki_music_70k" };
      if (m.album.collectionId) attrs.itunes_id = m.album.collectionId;
      if (m.album.previewUrl?.startsWith("https://")) attrs.audio_preview_url = m.album.previewUrl;

      const orgs: ExpansionWorkInput["organizations"] = [];
      if (m.album.copyright) {
        const label = m.album.copyright
          .replace(/^℗?\s*\d{4}\s*/i, "")
          .replace(/^[©(c)]\s*\d{4}\s*/i, "")
          .trim();
        if (label.length >= 2 && label.length <= 80) {
          orgs.push({ name: label, orgType: "record_label", role: "Label", isPrimary: true });
        }
      }

      const work: ExpansionWorkInput = {
        slug: allocateUniqueSlug(m.cleanTitle, validYear, state),
        title: m.cleanTitle,
        releaseYear: validYear,
        releaseDate,
        originCountry: m.album.country === "USA" ? "US" : null,
        originalLanguage: "en",
        status: validYear && validYear < 1995 ? "classic" : validYear && validYear >= 2025 ? "new_release" : "completed",
        durationOrLength: m.album.trackCount ? `${m.album.trackCount} tracks` : null,
        synopsis: m.synopsis,
        attributes: attrs,
        genres: m.album.primaryGenreName ? [m.album.primaryGenreName] : [],
        creators: [{ name: m.artist, role: "Artist", isPrimary: true }],
        organizations: orgs,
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
        w.slug = `${w.slug}-${w.attributes?.itunes_id ?? Math.floor(1000 + Math.random() * 8999)}`;
      }
      if (localShas.has(w.image.sha256Hash) || state.sha256s.has(w.image.sha256Hash)) continue;
      localSlugs.add(w.slug);
      localShas.add(w.image.sha256Hash);
      buffer.push(w);
    }

    console.log(
      `[MUSIC-WIKI] artists ${ai + 1}-${Math.min(ai + 4, artists.length)}/${artists.length} -> cand=${candidates.length} wikiHit=${matched.length} buf=${buffer.length} totalInserted=${totalInserted}`
    );
    await flushBuffer(false);
    await new Promise((r) => setTimeout(r, 200));
  }

  if (totalInserted < args.target && buffer.length > 0) {
    await flushBuffer(true);
  }

  console.log(`[MUSIC-WIKI] COMPLETE inserted=${totalInserted} published=${totalPublished}`);
}

main().catch((err) => {
  console.error("[MUSIC-WIKI-ERROR]", err);
  process.exit(1);
});
