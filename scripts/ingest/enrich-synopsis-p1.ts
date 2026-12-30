#!/usr/bin/env npx tsx
/**
 * KROMA Synopsis P1 Enrichment — Official APIs Only (Zero LLM Tokens)
 *
 * Enriches short/template synopses (<60 chars, year-template stubs <90 chars,
 * and the 10 deferred P0 repeated-role rows) strictly from official APIs:
 *   - movies      -> TMDB /3/movie/{id}?language=en-US (TMDB_READ_ACCESS_TOKEN)
 *   - tv-series   -> TMDB /3/tv/{id}?language=en-US (TMDB_READ_ACCESS_TOKEN)
 *   - anime       -> AniList GraphQL (50 MAL IDs/req)
 *   - manga       -> AniList GraphQL (50 MAL IDs/req)
 *   - video-games -> Steam Store /api/appdetails?appids={id}&l=english (disk-cached)
 *
 * Safeguards:
 * - Never logs credentials or URIs.
 * - Saves immutable before-snapshot to reports/synopsis-backups/p1-<cat>-before.json.
 * - Sanitizes HTML/Markdown/spoilers/entities and caps length cleanly at <= 750 chars.
 * - Never overwrites a rich synopsis or accepts text shorter than the existing stub
 *   (unless replacing a deferred P0 repeated-role row).
 * - Applies parameterized UPDATE ... WHERE slug = $2 AND synopsis = $3 inside a
 *   single BEGIN; ... COMMIT; transaction asserting rowCount === 1 per row.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/enrich-synopsis-p1.ts --category movies --dry-run
 *   npx.cmd tsx scripts/ingest/enrich-synopsis-p1.ts --category movies --apply
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

type P1Category = "movies" | "tv-series" | "anime" | "manga" | "video-games";

const VALID_CATEGORIES = new Set<P1Category>([
  "movies",
  "tv-series",
  "anime",
  "manga",
  "video-games",
]);

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const UA = "Mozilla/5.0 (compatible; KROMA-Synopsis-Enricher/1.0)";
const REPEATED_ROLE_RE =
  /(directed by|developed by|produced by|created by|published by)[^,;]{2,60}\1/i;
const PLACEHOLDER_RE = /^(tbd|n\/a|none|no description|coming soon|to be announced)\.?$/i;

interface TargetRow {
  slug: string;
  title: string;
  synopsis: string;
  tmdb_id: string | null;
  mal_id: string | null;
  steam_id: string | null;
}

interface PlannedUpdate {
  slug: string;
  title: string;
  source: string;
  old_synopsis: string;
  new_synopsis: string;
}

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const category = get("--category") as P1Category | undefined;
  const apply = args.includes("--apply");
  const dryRun = args.includes("--dry-run") || !apply;
  if (!category || !VALID_CATEGORIES.has(category)) {
    console.error("Usage: --category <movies|tv-series|anime|manga|video-games> [--dry-run | --apply]");
    process.exit(1);
  }
  return { category, apply, dryRun };
}

function loadEnvKey(key: string): string {
  const fromEnv = process.env[key]?.trim();
  if (fromEnv) return fromEnv;
  const envLocalPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envLocalPath)) return "";
  const content = fs.readFileSync(envLocalPath, "utf-8");
  const match = content.match(new RegExp(`^${key}=(.*)$`, "m"));
  if (!match) return "";
  return match[1].trim().replace(/^(['"])(.*)\1$/, "$2").trim();
}

function redactErrorMessage(err: unknown): string {
  const pgErr = err as { code?: string; message?: string };
  const code = pgErr?.code ? `[code=${pgErr.code}] ` : "";
  const rawMsg = typeof pgErr?.message === "string" ? pgErr.message : "Unknown error";
  return (
    code +
    rawMsg
      .replace(/postgres(?:ql)?:\/\/\S+/gi, "[REDACTED_URI]")
      .replace(/password\s*[=:]\s*\S+/gi, "password=[REDACTED]")
      .replace(/bearer\s+\S+/gi, "Bearer [REDACTED]")
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[REDACTED_IP]")
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeEntities(text: string): string {
  const named: Record<string, string> = {
    "&amp;": "&",
    "&quot;": '"',
    "&#039;": "'",
    "&#39;": "'",
    "&apos;": "'",
    "&lt;": "<",
    "&gt;": ">",
    "&nbsp;": " ",
    "&mdash;": "—",
    "&ndash;": "–",
    "&rsquo;": "’",
    "&lsquo;": "‘",
    "&rdquo;": "”",
    "&ldquo;": "“",
    "&hellip;": "…",
  };
  return text
    .replace(/&(?:amp|quot|#0?39|apos|lt|gt|nbsp|mdash|ndash|rsquo|lsquo|rdquo|ldquo|hellip);/gi, (m) => named[m.toLowerCase()] ?? m)
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    });
}

function sanitizeDescription(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  let s = raw;
  // Remove AniList spoilers
  s = s.replace(/~![\s\S]*?!~/g, " ");
  // Replace <br> / block tags with spaces before stripping remaining HTML
  s = s.replace(/<\s*(?:br|p|\/p|div|\/div|li|\/li)\b[^>]*>/gi, " ");
  s = s.replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  // Strip again if entities decoded into HTML tags (e.g. &lt;b&gt;)
  s = s.replace(/<\s*(?:br|i|b|em|strong|p|\/[a-z]+)\b[^>]*>/gi, " ");
  // Clean markdown emphasis / links common on AniList
  s = s.replace(/\[([^\]]+)\]\((?:https?:\/\/[^)]+)\)/g, "$1");
  s = s.replace(/_{2,}|\*{2,}/g, "");
  // Remove trailing attribution suffixes
  s = s.replace(/\s*\((?:Source|Note):[^)]*\)\s*$/gi, "");
  s = s.replace(/\s*\[Written by MAL Rewrite\]\s*$/gi, "");
  s = s.replace(/\s*\(From [^)]*\)\s*$/gi, "");
  s = s.replace(/\s+/g, " ").trim();

  if (s.length < 60) return null;
  if (PLACEHOLDER_RE.test(s)) return null;
  if (/<\/?(?:a|b|i|br|div|span|p|em|strong|img|h[1-6]|ul|ol|li)\b[^>]*>/i.test(s)) return null;
  // Reject non-English/mostly-non-Latin descriptions (rough sanity check)
  const latinChars = (s.match(/[A-Za-z]/g) ?? []).length;
  if (latinChars < s.length * 0.5) return null;

  if (s.length > 750) {
    const slice = s.slice(0, 750);
    const lastSent = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
    if (lastSent >= 350) {
      s = slice.slice(0, lastSent + 1).trim();
    } else {
      const lastPeriod = Math.max(slice.lastIndexOf("."), slice.lastIndexOf("!"), slice.lastIndexOf("?"));
      if (lastPeriod >= 350) {
        s = slice.slice(0, lastPeriod + 1).trim();
      } else {
        const lastSpace = slice.lastIndexOf(" ");
        s = (lastSpace > 200 ? slice.slice(0, lastSpace) : slice).trim().replace(/[,;:\s]+$/, "") + "…";
      }
    }
  }
  return s;
}

async function fetchTmdbOverview(
  kind: "movie" | "tv",
  numericId: string,
  bearer: string
): Promise<string | null> {
  const url = `https://api.themoviedb.org/3/${kind}/${numericId}?language=en-US`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${bearer}`, Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 429) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      if (!res.ok) return null;
      const data = (await res.json()) as { overview?: string | null };
      return sanitizeDescription(data?.overview);
    } catch {
      if (attempt < 2) await sleep(600 * (attempt + 1));
    }
  }
  return null;
}

async function fetchAniListDescriptions(
  malIds: number[],
  mediaType: "ANIME" | "MANGA"
): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  const uniqueIds = Array.from(new Set(malIds.filter((n) => Number.isFinite(n) && n > 0)));
  const query = `
    query ($ids: [Int], $type: MediaType) {
      Page(page: 1, perPage: 50) {
        media(idMal_in: $ids, type: $type) {
          idMal
          description(asHtml: false)
        }
      }
    }
  `;

  for (let i = 0; i < uniqueIds.length; i += 50) {
    const chunk = uniqueIds.slice(i, i + 50);
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const res = await fetch(ANILIST_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA },
          body: JSON.stringify({ query, variables: { ids: chunk, type: mediaType } }),
          signal: AbortSignal.timeout(15_000),
        });
        if (res.status === 429) {
          const retryAfter = Number(res.headers.get("retry-after") ?? "0");
          const waitMs = retryAfter > 0 ? retryAfter * 1000 : 2500 * (attempt + 1);
          await sleep(waitMs);
          continue;
        }
        if (!res.ok) break;
        const json = (await res.json()) as {
          data?: { Page?: { media?: Array<{ idMal?: number; description?: string | null }> } };
        };
        for (const m of json?.data?.Page?.media ?? []) {
          if (m.idMal && m.description) {
            const clean = sanitizeDescription(m.description);
            if (clean) out.set(m.idMal, clean);
          }
        }
        break;
      } catch {
        if (attempt < 3) await sleep(1500 * (attempt + 1));
      }
    }
    if ((i + 50) % 250 === 0 || i + 50 >= uniqueIds.length) {
      console.log(`[p1-${mediaType.toLowerCase()}] AniList fetched ${Math.min(i + 50, uniqueIds.length)}/${uniqueIds.length} (resolved=${out.size})`);
    }
    if (i + 50 < uniqueIds.length) await sleep(850);
  }
  return out;
}

async function fetchSteamDescriptions(steamIds: string[], cachePath: string): Promise<{
  map: Map<string, string>;
  rateLimited: number;
}> {
  let cache: Record<string, string | null> = {};
  if (fs.existsSync(cachePath)) {
    try {
      cache = JSON.parse(fs.readFileSync(cachePath, "utf-8")) as Record<string, string | null>;
    } catch {
      cache = {};
    }
  }

  const uniqueIds = Array.from(new Set(steamIds.filter(Boolean)));
  const pending = uniqueIds.filter((id) => !(id in cache));
  let rateLimited = 0;
  let processed = 0;
  let cursor = 0;

  const saveCache = () => {
    fs.writeFileSync(cachePath, JSON.stringify(cache));
  };

  console.log(`[p1-video-games] Steam total=${uniqueIds.length}, cached=${uniqueIds.length - pending.length}, pending=${pending.length}`);

  async function worker() {
    while (cursor < pending.length) {
      const id = pending[cursor++];
      let fetched = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch(`https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(id)}&l=english`, {
            headers: { "User-Agent": UA, Accept: "application/json" },
            signal: AbortSignal.timeout(10_000),
          });
          if (res.status === 429) {
            await sleep(3000 * (attempt + 1));
            continue;
          }
          if (!res.ok) {
            cache[id] = null;
            fetched = true;
            break;
          }
          const json = (await res.json()) as Record<string, { success?: boolean; data?: { short_description?: string } }>;
          const entry = json?.[id];
          if (entry?.success && entry.data?.short_description) {
            cache[id] = sanitizeDescription(entry.data.short_description);
          } else {
            cache[id] = null;
          }
          fetched = true;
          break;
        } catch {
          if (attempt < 2) await sleep(1000 * (attempt + 1));
        }
      }
      if (!fetched) {
        rateLimited++;
      }
      processed++;
      if (processed % 50 === 0 || processed === pending.length) {
        saveCache();
        const okCount = Object.values(cache).filter(Boolean).length;
        console.log(`[p1-video-games] Steam progress ${processed}/${pending.length} (resolved_total=${okCount}, rate_limited=${rateLimited})`);
      }
      await sleep(450);
    }
  }

  await Promise.all(Array.from({ length: Math.min(2, pending.length) }, () => worker()));
  saveCache();

  const map = new Map<string, string>();
  for (const id of uniqueIds) {
    const val = cache[id];
    if (val) map.set(id, val);
  }
  return { map, rateLimited };
}

async function main() {
  const { category, apply } = parseArgs();
  const dbUrl = loadEnvKey("DATABASE_URL");
  if (!dbUrl) throw new Error("DATABASE_URL is not set in .env.local.");

  const tmdbBearer = loadEnvKey("TMDB_READ_ACCESS_TOKEN");
  if ((category === "movies" || category === "tv-series") && !tmdbBearer) {
    throw new Error("TMDB_READ_ACCESS_TOKEN is not set in .env.local.");
  }

  const client = new Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
    statement_timeout: 120_000,
    connectionTimeoutMillis: 15_000,
  });

  try {
    await client.connect();

    const targetRes = await client.query<TargetRow>(
      `SELECT
        w.slug,
        w.title,
        w.synopsis,
        (SELECT ei.external_id FROM public.external_identifiers ei WHERE ei.work_id = w.id AND ei.provider = 'tmdb' LIMIT 1) AS tmdb_id,
        (SELECT ei.external_id FROM public.external_identifiers ei WHERE ei.work_id = w.id AND ei.provider = 'mal' LIMIT 1) AS mal_id,
        w.attributes->'extra_identifiers'->>'steam_app_id' AS steam_id
      FROM public.works w
      JOIN public.media_categories mc ON mc.id = w.category_id
      WHERE w.is_published = TRUE
        AND mc.slug = $1
        AND (
          char_length(btrim(COALESCE(w.synopsis, ''))) < 60
          OR (w.synopsis ~* '^[0-9]{4}[[:space:]]+(film|movie|video game|anime|manga|television series)' AND char_length(btrim(w.synopsis)) < 90)
          OR w.synopsis ~* '(directed by|developed by|produced by|created by|published by)[^,;]{2,60}\\1'
        )
      ORDER BY w.slug`,
      [category]
    );

    const rows = targetRes.rows;
    const backupDir = path.join(process.cwd(), "reports/synopsis-backups");
    fs.mkdirSync(backupDir, { recursive: true });
    const beforePath = path.join(backupDir, `p1-${category}-before.json`);
    const snapshotPath = fs.existsSync(beforePath)
      ? path.join(backupDir, `p1-${category}-retry-before.json`)
      : beforePath;
    fs.writeFileSync(
      snapshotPath,
      JSON.stringify({ captured_at: new Date().toISOString(), category, count: rows.length, rows }, null, 2)
    );
    console.log(`[p1-${category}] Loaded ${rows.length} target rows (snapshot saved to ${path.basename(snapshotPath)}).`);

    const resolvedBySlug = new Map<string, { text: string; source: string }>();
    let extraNote = "";

    if (category === "movies" || category === "tv-series") {
      const kind = category === "movies" ? "movie" : "tv";
      const prefix = category === "movies" ? /^movie-/ : /^tv-/;
      let cursor = 0;
      let done = 0;
      async function worker() {
        while (cursor < rows.length) {
          const row = rows[cursor++];
          const numericId = row.tmdb_id?.replace(prefix, "") ?? "";
          if (/^\d+$/.test(numericId)) {
            const text = await fetchTmdbOverview(kind, numericId, tmdbBearer);
            if (text) resolvedBySlug.set(row.slug, { text, source: "TMDB" });
          }
          done++;
          if (done % 150 === 0 || done === rows.length) {
            console.log(`[p1-${category}] TMDB progress ${done}/${rows.length} (resolved=${resolvedBySlug.size})`);
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(8, rows.length) }, () => worker()));
    } else if (category === "anime" || category === "manga") {
      const prefix = category === "anime" ? /^anime-/ : /^manga-/;
      const malNums = rows
        .map((r) => Number(r.mal_id?.replace(prefix, "") ?? ""))
        .filter((n) => Number.isFinite(n) && n > 0);
      const descMap = await fetchAniListDescriptions(malNums, category === "anime" ? "ANIME" : "MANGA");
      for (const row of rows) {
        const num = Number(row.mal_id?.replace(prefix, "") ?? "");
        const text = descMap.get(num);
        if (text) resolvedBySlug.set(row.slug, { text, source: "AniList" });
      }
    } else if (category === "video-games") {
      const steamIds = rows.map((r) => r.steam_id ?? "").filter(Boolean);
      const cachePath = path.join(backupDir, "p1-steam-cache.json");
      const { map, rateLimited } = await fetchSteamDescriptions(steamIds, cachePath);
      if (rateLimited > 0) extraNote = ` (steam_rate_limited=${rateLimited})`;
      for (const row of rows) {
        const text = row.steam_id ? map.get(row.steam_id) : undefined;
        if (text) resolvedBySlug.set(row.slug, { text, source: "Steam" });
      }
    }

    const updates: PlannedUpdate[] = [];
    let skippedNoBetter = 0;
    for (const row of rows) {
      const cand = resolvedBySlug.get(row.slug);
      if (!cand) {
        skippedNoBetter++;
        continue;
      }
      const isDeferredRoleDup = REPEATED_ROLE_RE.test(row.synopsis);
      if (!isDeferredRoleDup && cand.text.length <= row.synopsis.trim().length) {
        skippedNoBetter++;
        continue;
      }
      updates.push({
        slug: row.slug,
        title: row.title,
        source: cand.source,
        old_synopsis: row.synopsis,
        new_synopsis: cand.text,
      });
    }

    console.log(
      `[p1-${category}] planned_updates=${updates.length}/${rows.length}, skipped=${skippedNoBetter}${extraNote}`
    );

    if (apply && updates.length > 0) {
      await client.query("BEGIN;");
      let updated = 0;
      try {
        const res = await client.query(
          `UPDATE public.works AS w
           SET synopsis = u.new_synopsis,
               updated_at = NOW()
           FROM unnest($1::text[], $2::text[], $3::text[])
             AS u(slug, old_synopsis, new_synopsis)
           WHERE w.slug = u.slug
             AND w.synopsis = u.old_synopsis`,
          [
            updates.map((u) => u.slug),
            updates.map((u) => u.old_synopsis),
            updates.map((u) => u.new_synopsis),
          ]
        );
        updated = res.rowCount ?? 0;
        if (updated !== updates.length) {
          throw new Error(`Expected bulk rowCount=${updates.length}, got ${updated}`);
        }
        await client.query("COMMIT;");
      } catch (err) {
        try {
          await client.query("ROLLBACK;");
        } catch {
          // Ignore
        }
        throw err;
      }
      console.log(`[p1-${category}] APPLIED & COMMITTED: updated=${updated}`);
    } else if (!apply) {
      console.log(`[p1-${category}] DRY RUN complete — no DB writes executed.`);
    }

    fs.writeFileSync(
      path.join(backupDir, `p1-${category}-report.json`),
      JSON.stringify(
        {
          ran_at: new Date().toISOString(),
          category,
          mode: apply ? "apply" : "dry-run",
          target_rows: rows.length,
          planned_updates: updates.length,
          skipped: skippedNoBetter,
          samples: updates.slice(0, 5),
        },
        null,
        2
      )
    );

    for (const sample of updates.slice(0, 3)) {
      console.log(`  [${category}] ${sample.slug} (${sample.source}):`);
      console.log(`    BEFORE: ${sample.old_synopsis}`);
      console.log(`    AFTER:  ${sample.new_synopsis.slice(0, 180)}${sample.new_synopsis.length > 180 ? "…" : ""}`);
    }
  } catch (err) {
    console.error(`P1_${category.toUpperCase()}_ERROR:`, redactErrorMessage(err));
    process.exitCode = 1;
  } finally {
    try {
      await client.end();
    } catch {
      // Ignore
    }
  }
}

void main();
