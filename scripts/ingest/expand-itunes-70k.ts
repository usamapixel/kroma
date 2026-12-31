#!/usr/bin/env npx tsx
/**
 * KROMA Wave C — Apple iTunes High-Throughput Verified Expander
 * Supports: audiobooks | podcasts | books | comics | music
 *
 * Uses Apple iTunes Search API (no auth key needed), upgrades artwork URLs to
 * high-res `is1-ssl.mzstatic.com` (verified via HTTP 200, magic bytes, >=1500 B,
 * unique SHA-256), preserves `audio_preview_url` & `rss_feed_url` in `attributes`,
 * enriches Music albums with Wikipedia REST API summaries (skipping stub/missing),
 * checks pg_database_size (HARD STOP at 440 MB), and commits/publishes in chunks.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/expand-itunes-70k.ts --category audiobooks --target 6000
 *   npx.cmd tsx scripts/ingest/expand-itunes-70k.ts --category podcasts   --target 6000
 *   npx.cmd tsx scripts/ingest/expand-itunes-70k.ts --category books      --target 5850
 *   npx.cmd tsx scripts/ingest/expand-itunes-70k.ts --category comics     --target 6400
 *   npx.cmd tsx scripts/ingest/expand-itunes-70k.ts --category music      --target 6000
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

type ItunesCategory = "audiobooks" | "podcasts" | "books" | "comics" | "music";

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string, fallback: string) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const category = get("--category", "audiobooks") as ItunesCategory;
  if (!["audiobooks", "podcasts", "books", "comics", "music"].includes(category)) {
    throw new Error("--category must be audiobooks|podcasts|books|comics|music");
  }
  return {
    category,
    target: Number(get("--target", "5000")),
    chunkSize: Number(get("--chunk-size", "250")),
    queriesPath: get("--queries", "reports/expansion-70k-queries.json"),
    startQuery: Number(get("--start-query", "0")),
    dryRun: args.includes("--dry-run"),
  };
}

const DEFAULT_QUERIES: Record<ItunesCategory, string[]> = {
  audiobooks: [
    "science fiction", "fantasy", "mystery", "thriller", "history", "biography", "memoir",
    "philosophy", "psychology", "economics", "physics", "astronomy", "horror", "classic literature",
    "world war", "ancient history", "business", "sociology", "neuroscience", "architecture",
    "design", "true crime", "adventure", "historical fiction", "romance", "political science",
    "mathematics", "biology", "ecology", "mythology", "poetry", "essays", "dystopian",
    "cyberpunk", "space opera", "noir", "detective", "espionage", "adventure classic",
    "modern fiction", "literary fiction", "award winner", "pulitzer", "booker prize",
    "hugo award", "nebula award", "stephen king", "agatha christie", "brandon sanderson",
    "ursula le guin", "isaac asimov", "arthur clarke", "octavia butler", "haruki murakami",
    "neil gaiman", "terry pratchett", "tolkien", "frank herbert", "george orwell",
    "aldous huxley", "fyodor dostoevsky", "leo tolstoy", "jane austen", "charles dickens",
    "mark twain", "herman melville", "ernest hemingway", "toni morrison", "gabriel garcia marquez",
    "walter isaacson", "malcolm gladwell", "yuval noah harari", "carl sagan", "richard feynman",
  ],
  podcasts: [
    "history", "science", "technology", "true crime", "investigative journalism", "philosophy",
    "design", "architecture", "cinema", "film", "literature", "books", "music history",
    "economics", "politics", "comedy", "interview", "storytelling", "documentary", "nature",
    "space", "astronomy", "biology", "psychology", "neuroscience", "health", "medicine",
    "cybersecurity", "artificial intelligence", "software engineering", "startups", "business",
    "finance", "sports", "football", "basketball", "baseball", "formula 1", "gaming",
    "video games", "anime", "comics", "world news", "geopolitics", "law", "ethics",
    "food", "cooking", "travel", "anthropology", "archaeology", "mythology", "folklore",
    "linguistics", "art history", "photography", "theater", "radio drama", "audio fiction",
    "sci fi drama", "horror fiction", "mystery fiction", "parenting", "education", "climate",
    "energy", "urbanism", "sociology", "culture", "media criticism", "pop culture", "jazz",
    "hip hop", "classical music", "indie music", "npr", "bbc", "guardian", "new yorker",
  ],
  books: [
    "novel", "literary fiction", "science fiction", "fantasy", "historical fiction", "mystery",
    "thriller", "horror", "biography", "autobiography", "memoir", "world history", "philosophy",
    "psychology", "sociology", "economics", "physics", "chemistry", "biology", "mathematics",
    "computer science", "architecture", "graphic design", "art history", "film theory",
    "music theory", "poetry", "drama", "essays", "short stories", "classic novel",
    "japanese literature", "french literature", "russian literature", "latin american",
    "african literature", "korean literature", "german literature", "italian literature",
    "nordic noir", "cyberpunk", "space opera", "gothic", "magical realism", "dystopia",
    "utopia", "mythology", "folklore", "archaeology", "anthropology", "linguistics",
    "cognitive science", "neuroscience", "evolution", "astronomy", "cosmology", "ecology",
    "climate science", "urban planning", "political theory", "diplomacy", "journalism",
    "true crime", "travel writing", "nature writing", "culinary history", "fashion history",
  ],
  comics: [
    "graphic novel", "batman", "spider-man", "x-men", "superman", "sandman", "watchmen",
    "saga", "hellboy", "daredevil", "wonder woman", "avengers", "justice league", "deadpool",
    "wolverine", "punisher", "green lantern", "flash", "aquaman", "spawn", "invincible",
    "walking dead", "preacher", "y the last man", "transmetropolitan", "fables", "descender",
    "monstress", "paper girls", "black science", "east of west", "lazarus", "criminal",
    "reckless", "gideon falls", "ice cream man", "department of truth", "something is killing",
    "image comics", "dark horse", "vertigo", "boom studios", "idw comics", "valiant comics",
    "marvel omnibus", "dc deluxe", "akira", "ghost in the shell", "nausicaa", "tintin",
    "asterix", "moebius", "corto maltese", "blacksad", "persepolis", "maus", "fun home",
    "scott pilgrim", "bone jeff smith", "sin city", "v for vendetta", "from hell", "league of extraordinary",
    "swamp thing", "animal man", "doom patrol", "hellblazer", "john constantine", "teen titans",
    "guardians of the galaxy", "moon knight", "silver surfer", "fantastic four", "thor", "iron man",
    "captain america", "doctor strange", "black panther", "hawkeye", "jessica jones", "ms marvel",
    "captain marvel", "miles morales", "venom", "carnage", "ghost rider", "blade", "star wars comic",
    "teenage mutant ninja turtles", "transformers comic", "usagi yojimbo", "locke and key",
  ],
  music: [
    "rock album", "jazz album", "hip hop album", "electronic album", "classical", "soul album",
    "funk album", "blues album", "folk album", "indie rock", "post punk", "shoegaze", "ambient",
    "synth pop", "new wave", "heavy metal", "thrash metal", "progressive rock", "psychedelic rock",
    "punk rock", "alternative rock", "grunge", "britpop", "art pop", "dream pop", "chamber pop",
    "r&b album", "neo soul", "rap album", "reggae", "dub", "bossa nova", "salsa", "afrobeat",
    "country album", "americana", "bluegrass", "gospel", "disco", "house music", "techno",
    "drum and bass", "trip hop", "idm", "minimalism", "film score", "soundtrack", "k-pop",
    "j-pop", "city pop", "latin pop", "flamenco", "tango", "opera", "symphony", "string quartet",
    "beatles", "pink floyd", "radiohead", "david bowie", "miles davis", "john coltrane",
    "bob dylan", "stevie wonder", "prince", "michael jackson", "marvin gaye", "aretha franklin",
    "nina simone", "kendrick lamar", "outkast", "nas", "jay-z", "mf doom", "daft punk",
    "aphex twin", "bjork", "kate bush", "talking heads", "joy division", "the cure", "smiths",
    "sonic youth", "velvet underground", "led zeppelin", "black sabbath", "fleetwood mac",
  ],
};

function loadQueries(category: ItunesCategory, customPath: string): string[] {
  const base = [...DEFAULT_QUERIES[category]];
  if (fs.existsSync(customPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(customPath, "utf-8")) as Record<string, string[]>;
      const extra = parsed?.[category];
      if (Array.isArray(extra)) {
        const seen = new Set(base.map((q) => q.toLowerCase()));
        for (const q of extra) {
          if (typeof q === "string" && q.trim() && !seen.has(q.trim().toLowerCase())) {
            seen.add(q.trim().toLowerCase());
            base.push(q.trim());
          }
        }
      }
    } catch {
      // fall back to defaults
    }
  }
  return base;
}

interface ItunesItem {
  wrapperType?: string;
  collectionId?: number;
  trackId?: number;
  collectionName?: string;
  trackName?: string;
  artistName?: string;
  primaryGenreName?: string;
  genres?: string[];
  releaseDate?: string;
  artworkUrl100?: string;
  artworkUrl600?: string;
  description?: string;
  longDescription?: string;
  shortDescription?: string;
  collectionViewUrl?: string;
  trackViewUrl?: string;
  previewUrl?: string;
  feedUrl?: string;
  trackCount?: number;
  copyright?: string;
  country?: string;
  contentAdvisoryRating?: string;
}

async function fetchItunesSearch(category: ItunesCategory, term: string): Promise<ItunesItem[]> {
  const params: Record<string, string> = { term, country: "US", limit: "200" };
  if (category === "audiobooks") {
    params.media = "audiobook";
    params.entity = "audiobook";
  } else if (category === "podcasts") {
    params.media = "podcast";
    params.entity = "podcast";
  } else if (category === "books" || category === "comics") {
    params.media = "ebook";
    params.entity = "ebook";
  } else {
    params.media = "music";
    params.entity = "album";
  }
  const url = `https://itunes.apple.com/search?${new URLSearchParams(params).toString()}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (res.status === 429 || res.status === 403) {
        await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
        continue;
      }
      if (!res.ok) return [];
      const json = (await res.json()) as { results?: ItunesItem[] };
      return Array.isArray(json.results) ? json.results : [];
    } catch {
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
  }
  return [];
}

function upgradeArtworkUrl(item: ItunesItem, category: ItunesCategory): string | null {
  const raw = item.artworkUrl600 || item.artworkUrl100;
  if (!raw) return null;
  if (!raw.includes("mzstatic.com")) return null;
  const targetSize = category === "books" || category === "comics" ? "800x1200bb.jpg" : "600x600bb.jpg";
  return raw.replace(/\d+x\d+bb\.(jpg|png|webp)$/i, targetSize);
}

const COMIC_GENRE_RE = /comic|graphic novel|manga|superhero/i;

async function fetchPodcastRssDescription(feedUrl: string | undefined): Promise<string | null> {
  if (!feedUrl || !/^https?:\/\//.test(feedUrl)) return null;
  try {
    const res = await fetch(feedUrl, {
      headers: {
        "User-Agent": "KROMA-Catalog-Expander/1.0",
        Range: "bytes=0-32767",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const xml = (await res.text()).slice(0, 32768);
    // Stop before first <item> so we grab channel-level description, not episode 1
    const itemIdx = xml.search(/<item[\s>]/i);
    const header = itemIdx > 0 ? xml.slice(0, itemIdx) : xml;
    const m =
      header.match(/<itunes:summary[^>]*>([\s\S]*?)<\/itunes:summary>/i) ??
      header.match(/<description[^>]*>([\s\S]*?)<\/description>/i);
    if (!m?.[1]) return null;
    const inner = m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1");
    const cleaned = cleanSynopsis(inner);
    return cleaned.length >= 40 ? cleaned : null;
  } catch {
    return null;
  }
}

async function fetchWikipediaAlbumSummary(title: string, artist: string): Promise<string | null> {
  const cleanTitle = title.replace(/\s*\((deluxe|remastered|expanded|bonus|anniversary|explicit|clean|edition|version)[^)]*\)/gi, "").trim();
  const candidates = [
    `${cleanTitle} (${artist} album)`,
    `${cleanTitle} (album)`,
    cleanTitle,
  ];
  for (const page of candidates) {
    try {
      const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.replace(/ /g, "_"))}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "KROMA-Catalog-Expander/1.0 (https://kroma-phi-six.vercel.app)" },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { type?: string; extract?: string; title?: string };
      if (data.type === "disambiguation" || !data.extract) continue;
      const ext = cleanSynopsis(data.extract);
      if (ext.length < 70) continue;
      // Sanity check: must mention album/soundtrack/EP/record/studio or artist last name
      const artistToken = artist.split(/\s+/).filter((t) => t.length > 2).pop()?.toLowerCase() ?? "";
      const lower = ext.toLowerCase();
      const looksLikeMusic = /album|soundtrack|extended play|\bep\b|studio record|compilation|mixtape|live record|discography|single/.test(lower);
      if (!looksLikeMusic) continue;
      if (artistToken && !lower.includes(artistToken) && page === cleanTitle) continue;
      return ext.length > 420 ? ext.slice(0, 417).replace(/\s+\S*$/, "") + "..." : ext;
    } catch {
      continue;
    }
  }
  return null;
}

async function main() {
  const args = parseArgs();
  const state = await loadLiveCatalogState();
  const queries = loadQueries(args.category, args.queriesPath);
  console.log(
    `[ITUNES-${args.category.toUpperCase()}] Starting target=${args.target} queries=${queries.length} startQuery=${args.startQuery} (existing slugs=${state.slugs.size})`
  );

  const seenKeys = new Set<string>();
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
        const res = await insertAndPublishBatch(args.category, batch, state, {
          publish: true,
          chunkLabel: `itunes-${args.category}-c${String(chunkIndex).padStart(2, "0")}`,
        });
        totalInserted += res.inserted;
        totalPublished += res.published;
      }
      if (totalInserted >= args.target) return;
    }
  };

  for (let qi = args.startQuery; qi < queries.length; qi++) {
      if (totalInserted >= args.target) break;
      const q = queries[qi];
      const items = await fetchItunesSearch(args.category, q);
      if (items.length === 0) continue;

      const filtered: ItunesItem[] = [];
      for (const it of items) {
        if ((it.contentAdvisoryRating ?? "").toLowerCase() === "explicit" && args.category === "books") continue;
        const title = (it.collectionName || it.trackName || "").trim();
        const artist = (it.artistName || "").trim();
        if (!title || title.length < 2) continue;
        const dedupKey = `${slugify(title)}::${slugify(artist)}`;
        if (seenKeys.has(dedupKey)) continue;
        // Skip already-existing exact title slug if author matches or slug already exists
        if (state.slugs.has(slugify(title)) && args.category !== "music") continue;

        if (args.category === "comics") {
          const gStr = [it.primaryGenreName ?? "", ...(it.genres ?? [])].join(" ");
          if (!COMIC_GENRE_RE.test(gStr) && !/comic|graphic novel|omnibus|vol\./i.test(title)) continue;
        }
        if (!upgradeArtworkUrl(it, args.category)) continue;
        seenKeys.add(dedupKey);
        filtered.push(it);
      }

      const concurrency = args.category === "music" ? 8 : 12;
      const built = await runWithConcurrency(filtered, concurrency, async (it) => {
        const title = (it.collectionName || it.trackName || "").trim();
        const artist = (it.artistName || "").trim();
        let syn = cleanSynopsis(it.description || it.longDescription || it.shortDescription);
        if (args.category === "podcasts" && syn.length < 40) {
          const rssSyn = await fetchPodcastRssDescription(it.feedUrl);
          if (rssSyn) syn = rssSyn;
        }
        if (args.category === "music" && syn.length < 60) {
          const wiki = await fetchWikipediaAlbumSummary(title, artist);
          if (!wiki) return null;
          syn = wiki;
        }
        if (syn.length < 40) return null;

        const artUrl = upgradeArtworkUrl(it, args.category);
        if (!artUrl) return null;
        let image = await fetchAndVerifyImage(artUrl, {
          sourceName: "Apple Media CDN",
          sourceUrl: it.collectionViewUrl || it.trackViewUrl || null,
          licenseCode: "editorial-unverified",
          attributionRequired: false,
          creditLine: "Cover via Apple iTunes",
          minWidthPx: 200,
          minHeightPx: 200,
        });
        // Fallback to 600x600bb if 800x1200bb didn't exist for ebooks
        if (!image && (args.category === "books" || args.category === "comics")) {
          const fb = artUrl.replace("800x1200bb.jpg", "600x600bb.jpg");
          image = await fetchAndVerifyImage(fb, {
            sourceName: "Apple Media CDN",
            sourceUrl: it.collectionViewUrl || it.trackViewUrl || null,
            licenseCode: "editorial-unverified",
            attributionRequired: false,
            creditLine: "Cover via Apple iTunes",
            minWidthPx: 200,
            minHeightPx: 200,
          });
        }
        if (!image || state.sha256s.has(image.sha256Hash)) return null;

        const releaseDate =
          it.releaseDate && /^\d{4}-\d{2}-\d{2}/.test(it.releaseDate)
            ? it.releaseDate.slice(0, 10)
            : null;
        const releaseYear = releaseDate ? Number(releaseDate.slice(0, 4)) : null;
        const validYear = releaseYear && releaseYear >= 1900 && releaseYear <= 2027 ? releaseYear : null;

        const genres = Array.from(
          new Set(
            [it.primaryGenreName, ...(it.genres ?? [])]
              .map((g) => (g ?? "").trim())
              .filter((g) => g && g.toLowerCase() !== "podcasts" && g.toLowerCase() !== "books")
          )
        ).slice(0, 4);
        if (genres.length === 0 && it.primaryGenreName) genres.push(it.primaryGenreName);

        const attributes: Record<string, unknown> = {
          source: "itunes_70k",
        };
        if (it.collectionId) attributes.itunes_id = it.collectionId;
        else if (it.trackId) attributes.itunes_id = it.trackId;
        if (it.previewUrl && it.previewUrl.startsWith("https://")) {
          attributes.audio_preview_url = it.previewUrl;
        }
        if (it.feedUrl && /^https?:\/\//.test(it.feedUrl)) {
          attributes.rss_feed_url = it.feedUrl;
        }

        const role =
          args.category === "podcasts"
            ? "Host"
            : args.category === "music"
              ? "Artist"
              : "Author";
        const orgs: ExpansionWorkInput["organizations"] = [];
        if (it.copyright && args.category === "music") {
          const label = it.copyright.replace(/^℗?\s*\d{4}\s*/i, "").replace(/^[©(c)]\s*\d{4}\s*/i, "").trim();
          if (label.length >= 2 && label.length <= 80) {
            orgs.push({ name: label, orgType: "record_label", role: "Label", isPrimary: true });
          }
        }

        const work: ExpansionWorkInput = {
          slug: allocateUniqueSlug(title, validYear, state),
          title,
          releaseYear: validYear,
          releaseDate,
          originCountry: it.country === "USA" ? "US" : null,
          originalLanguage: "en",
          status:
            args.category === "podcasts"
              ? "ongoing"
              : validYear && validYear < 1995
                ? "classic"
                : validYear && validYear >= 2025
                  ? "new_release"
                  : "completed",
          durationOrLength:
            args.category === "music" && it.trackCount ? `${it.trackCount} tracks` : null,
          synopsis: syn,
          attributes,
          genres,
          creators: artist ? [{ name: artist, role, isPrimary: true }] : [],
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
          w.slug = `${w.slug}-${Math.floor(1000 + Math.random() * 8999)}`;
        }
        if (localShas.has(w.image.sha256Hash) || state.sha256s.has(w.image.sha256Hash)) continue;
        localSlugs.add(w.slug);
        localShas.add(w.image.sha256Hash);
        buffer.push(w);
      }

      if ((qi + 1) % 5 === 0 || buffer.length >= args.chunkSize) {
        console.log(
          `[ITUNES-${args.category.toUpperCase()}] query ${qi + 1}/${queries.length} ("${q}") -> buf=${buffer.length} totalInserted=${totalInserted}`
        );
      }
      await flushBuffer(false);
      await new Promise((r) => setTimeout(r, 350));
    }

    if (totalInserted < args.target && buffer.length > 0) {
      await flushBuffer(true);
    }

    console.log(
      `[ITUNES-${args.category.toUpperCase()}] COMPLETE inserted=${totalInserted} published=${totalPublished}`
    );
}

main().catch((err) => {
  console.error("[ITUNES-ERROR]", err);
  process.exit(1);
});
