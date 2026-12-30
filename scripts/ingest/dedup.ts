/**
 * Read-only Supabase catalog snapshot loader and 3-level deduplication engine.
 *
 * SECURITY:
 * - Reads ONLY `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
 *   from `.env.local` (never requests, reads, or exposes `service_role` / `sb_secret_`).
 * - Executes HTTP GET requests ONLY (zero database writes).
 * - Uses explicit approved column lists on restricted tables (`external_identifiers`).
 * - Probes internal ingestion tables honestly and reports RLS/privilege restrictions.
 */

import fs from "node:fs";
import https from "node:https";
import path from "node:path";
import type {
  CatalogSnapshot,
  DedupRecordResult,
  DeduplicationResult,
  ExistingWorkRef,
  FlaggedCharacterAlias,
  InternalTableAccessStatus,
  NormalizedCharacter,
  NormalizedCreatorCredit,
  NormalizedGenre,
  NormalizedOrganizationCredit,
  NormalizedWorkCandidate,
  ResolvedVerifiedRelation,
  SkippedRelationEntry,
} from "./types";

const ipv4Agent = new https.Agent({ keepAlive: true, family: 4 });

function loadPublicSupabaseConfig(cwd = process.cwd()): {
  url: string;
  key: string;
} {
  const envFile = path.join(cwd, ".env.local");
  const parsed: Record<string, string> = {};

  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) parsed[m[1]] = m[2].replace(/^["']|["']$/g, "").trim();
    }
  }

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL || parsed.NEXT_PUBLIC_SUPABASE_URL || "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    "";

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local or environment."
    );
  }

  const lowerKey = key.toLowerCase();
  if (lowerKey.startsWith("sb_secret_") || lowerKey.includes("service_role")) {
    throw new Error(
      "SECURITY ABORT: Refusing to use a secret or service_role key in the Phase 1 read-only ingestion prototype."
    );
  }

  return { url, key };
}

function supabaseGetRaw(
  config: { url: string; key: string },
  table: string,
  select: string,
  limit = 1000,
  offset = 0
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const attempt = (n: number) => {
      const u = new URL(
        `${config.url}/rest/v1/${table}?select=${encodeURIComponent(select)}&limit=${limit}&offset=${offset}`
      );
      const req = https.request(
        {
          hostname: u.hostname,
          path: u.pathname + u.search,
          method: "GET",
          agent: ipv4Agent,
          headers: {
            apikey: config.key,
            Authorization: `Bearer ${config.key}`,
            Accept: "application/json",
          },
          timeout: 15000,
        },
        (res) => {
          let data = "";
          res.on("data", (c) => {
            data += c;
          });
          res.on("end", () => {
            resolve({ status: res.statusCode ?? 0, body: data });
          });
        }
      );
      req.on("timeout", () => req.destroy(new Error(`Timeout reading ${table}`)));
      req.on("error", (err) => {
        if (n < 3) {
          setTimeout(() => attempt(n + 1), 600 * (n + 1));
        } else {
          reject(err);
        }
      });
      req.end();
    };
    attempt(0);
  });
}

async function supabaseGetJson<T>(
  config: { url: string; key: string },
  table: string,
  select: string,
  limit = 1000
): Promise<T[]> {
  const pageSize = Math.max(1, Math.min(limit, 1000));
  const maxRows = 50000;
  const rows: T[] = [];
  let offset = 0;

  while (offset < maxRows) {
    const res = await supabaseGetRaw(config, table, select, pageSize, offset);
    if (res.status < 200 || res.status >= 300) {
      throw new Error(
        `Read-only Supabase GET failed on ${table} (HTTP ${res.status}): ${res.body.slice(0, 180)}`
      );
    }
    const page = JSON.parse(res.body) as T[];
    rows.push(...page);
    if (page.length < pageSize) break;
    offset += pageSize;
  }

  return rows;
}

export function normalizeTitleKey(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s*\((manga|anime|novel|tv series|film|movie)\)\s*$/i, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .toLowerCase();
}

export function normalizeEntityNameKey(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "")
    .toLowerCase();
}

/**
 * Builds a collision-safe lookup key for work external identifiers.
 * MyAnimeList and TMDB use separate numeric namespaces across media types, so
 * `mal` (`mal::anime::21` vs `mal::manga::21`) and `tmdb`
 * (`tmdb::movie::100` vs `tmdb::tv::100`) keys are scoped by category.
 */
export function makeWorkExtLookupKey(
  provider: string,
  externalId: string,
  categorySlug: string
): string {
  if (provider === "mal") {
    const malScope = categorySlug === "anime" ? "anime" : "manga";
    const bareId = externalId.replace(/^(?:anime|manga)-/i, "");
    return `mal::${malScope}::${bareId}`;
  }
  if (provider === "tmdb") {
    const tmdbScope = categorySlug === "tv-series" ? "tv" : "movie";
    const bareId = externalId.replace(/^(?:movie|tv)-/i, "");
    return `tmdb::${tmdbScope}::${bareId}`;
  }
  return `${provider}::${externalId}`;
}

function parseEditionNumber(editionCode: string | null): number | null {
  if (!editionCode) return null;
  const match = editionCode.match(/(\d+)\s*$/);
  return match ? Number(match[1]) : null;
}

function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let inString = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (!inString && ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      continue;
    }

    if (ch === "'") {
      current += ch;
      if (inString && next === "'") {
        current += next;
        i++;
      } else {
        inString = !inString;
      }
      continue;
    }

    if (!inString && ch === ";") {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = "";
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

function unquoteSql(token: string): string {
  return token.replace(/^'|'$/g, "").replace(/''/g, "'");
}

function parseSqlTupleTokens(tupleText: string): string[] {
  const tokens: string[] = [];
  let i = 0;

  while (i < tupleText.length) {
    while (i < tupleText.length && /\s|,/.test(tupleText[i])) i++;
    if (i >= tupleText.length) break;

    if (tupleText[i] === "'") {
      let val = "'";
      i++;
      while (i < tupleText.length) {
        const ch = tupleText[i];
        val += ch;
        if (ch === "'") {
          if (tupleText[i + 1] === "'") {
            val += "'";
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      tokens.push(val);
      continue;
    }

    if (tupleText[i] === "(") {
      let depth = 0;
      const start = i;
      let inStr = false;
      while (i < tupleText.length) {
        const ch = tupleText[i];
        if (ch === "'") {
          if (inStr && tupleText[i + 1] === "'") {
            i += 2;
            continue;
          }
          inStr = !inStr;
        } else if (!inStr) {
          if (ch === "(") depth++;
          else if (ch === ")") {
            depth--;
            if (depth === 0) {
              i++;
              break;
            }
          }
        }
        i++;
      }
      tokens.push(tupleText.slice(start, i).trim());
      continue;
    }

    const start = i;
    while (i < tupleText.length && tupleText[i] !== ",") i++;
    tokens.push(tupleText.slice(start, i).trim());
  }

  return tokens;
}

function extractValuesClause(stmt: string): string | null {
  const match = stmt.match(/\bVALUES\s*\(/i);
  if (!match || match.index === undefined) return null;
  let i = match.index + match[0].length - 1;
  let depth = 0;
  let inStr = false;
  const start = i + 1;
  while (i < stmt.length) {
    const ch = stmt[i];
    if (ch === "'") {
      if (inStr && stmt[i + 1] === "'") {
        i += 2;
        continue;
      }
      inStr = !inStr;
    } else if (!inStr) {
      if (ch === "(") depth++;
      else if (ch === ")") {
        depth--;
        if (depth === 0) return stmt.slice(start, i);
      }
    }
    i++;
  }
  return null;
}

function extractSelectProjection(stmt: string): string | null {
  const match = stmt.match(/\bSELECT\s+([\s\S]+?)\s+FROM\s+/i);
  return match ? match[1].trim() : null;
}

/**
 * Applies SQL INSERT statements from a local seed or staged SQL file onto an
 * existing read-only CatalogSnapshot (works, edition counters, entities,
 * external identifiers, and verified connections).
 */
export function applySqlFileToSnapshot(
  snapshot: CatalogSnapshot,
  filePath: string
): void {
  if (!fs.existsSync(filePath)) {
    throw new Error(`SQL snapshot overlay file not found: ${filePath}`);
  }

  let nextCategoryId = snapshot.categorySlugToId.size + 1;
  const content = fs.readFileSync(filePath, "utf8");
  const statements = splitSqlStatements(content);

  for (const stmt of statements) {
    const head = stmt.match(/^INSERT\s+INTO\s+public\.([a-z_]+)\s*\(([^)]+)\)/i);
    if (!head) continue;
    const table = head[1].toLowerCase();
    const columns = head[2].split(",").map((c) => c.trim().toLowerCase());

    if (table === "media_categories") {
      const valuesBody = extractValuesClause(stmt);
      if (!valuesBody) continue;
      const toks = parseSqlTupleTokens(valuesBody);
      const slugIdx = columns.indexOf("slug");
      const codeIdx = columns.indexOf("short_code");
      const slug = slugIdx >= 0 ? unquoteSql(toks[slugIdx] ?? "") : "";
      const shortCode = codeIdx >= 0 ? unquoteSql(toks[codeIdx] ?? "") : "";
      if (slug && !snapshot.categorySlugToId.has(slug)) {
        snapshot.categorySlugToId.set(slug, nextCategoryId++);
        snapshot.categoryShortCode.set(slug, shortCode);
      }
      continue;
    }

    if (table === "genres") {
      const valuesBody = extractValuesClause(stmt);
      if (!valuesBody) continue;
      const toks = parseSqlTupleTokens(valuesBody);
      const slugIdx = columns.indexOf("slug");
      const nameIdx = columns.indexOf("name");
      const slug = slugIdx >= 0 ? unquoteSql(toks[slugIdx] ?? "") : "";
      const name = nameIdx >= 0 ? unquoteSql(toks[nameIdx] ?? "") : "";
      if (slug) snapshot.genreSlugs.add(slug);
      if (name) snapshot.genreNamesLower.add(name.trim().toLowerCase());
      continue;
    }

    if (table === "creators") {
      const valuesBody = extractValuesClause(stmt);
      if (!valuesBody) continue;
      const toks = parseSqlTupleTokens(valuesBody);
      const slugIdx = columns.indexOf("slug");
      const nameIdx = columns.indexOf("name");
      const slug = slugIdx >= 0 ? unquoteSql(toks[slugIdx] ?? "") : "";
      const name = nameIdx >= 0 ? unquoteSql(toks[nameIdx] ?? "") : "";
      if (slug) {
        snapshot.creatorSlugs.add(slug);
        const nameKey = normalizeEntityNameKey(name);
        if (nameKey && !snapshot.creatorsByNameKey.has(nameKey)) {
          snapshot.creatorsByNameKey.set(nameKey, slug);
        }
      }
      continue;
    }

    if (table === "organizations") {
      const valuesBody = extractValuesClause(stmt);
      if (!valuesBody) continue;
      const toks = parseSqlTupleTokens(valuesBody);
      const slugIdx = columns.indexOf("slug");
      const nameIdx = columns.indexOf("name");
      const slug = slugIdx >= 0 ? unquoteSql(toks[slugIdx] ?? "") : "";
      const name = nameIdx >= 0 ? unquoteSql(toks[nameIdx] ?? "") : "";
      if (slug) {
        snapshot.orgSlugs.add(slug);
        const nameKey = normalizeEntityNameKey(name);
        if (nameKey && !snapshot.orgsByNameKey.has(nameKey)) {
          snapshot.orgsByNameKey.set(nameKey, slug);
        }
      }
      continue;
    }

    if (table === "characters") {
      const valuesBody = extractValuesClause(stmt);
      const projection = valuesBody ?? extractSelectProjection(stmt);
      if (!projection) continue;
      const toks = parseSqlTupleTokens(projection);
      const slugIdx = columns.indexOf("slug");
      const nameIdx = columns.indexOf("canonical_name");
      const nativeIdx = columns.indexOf("native_name");
      const slug = slugIdx >= 0 ? unquoteSql(toks[slugIdx] ?? "") : "";
      const canonicalName = nameIdx >= 0 ? unquoteSql(toks[nameIdx] ?? "") : "";
      const nativeTok = nativeIdx >= 0 ? (toks[nativeIdx] ?? "NULL") : "NULL";
      const nativeName = /^NULL$/i.test(nativeTok) ? null : unquoteSql(nativeTok);
      if (slug) {
        snapshot.characterSlugs.add(slug);
        snapshot.charactersBySlug.set(slug, { slug, canonicalName, nativeName });
      }
      continue;
    }

    if (table === "works") {
      const valuesBody = extractValuesClause(stmt);
      if (!valuesBody) continue;
      const toks = parseSqlTupleTokens(valuesBody);
      const getTok = (col: string) => {
        const idx = columns.indexOf(col);
        return idx >= 0 ? (toks[idx] ?? "NULL") : "NULL";
      };
      const slug = unquoteSql(getTok("slug"));
      const catExpr = getTok("category_id");
      const catMatch = catExpr.match(/WHERE\s+slug\s*=\s*'((?:''|[^'])*)'/i);
      const categorySlug = catMatch ? catMatch[1].replace(/''/g, "'") : "unknown";
      const title = unquoteSql(getTok("title"));
      const origTok = getTok("original_title");
      const originalTitle = /^NULL$/i.test(origTok) ? null : unquoteSql(origTok);
      const edTok = getTok("edition_code");
      const editionCode = /^NULL$/i.test(edTok) ? null : unquoteSql(edTok);
      const yearTok = getTok("release_year");
      const releaseYear = /^NULL$/i.test(yearTok) ? null : Number(yearTok);
      const syntheticId = `sql-work:${slug}`;

      if (!snapshot.worksBySlug.has(slug)) {
        const ref: ExistingWorkRef = {
          id: syntheticId,
          slug,
          categorySlug,
          title,
          originalTitle,
          editionCode,
          releaseYear: Number.isFinite(releaseYear) ? releaseYear : null,
          normalizedTitles: Array.from(
            new Set([title, originalTitle ?? ""].map(normalizeTitleKey).filter(Boolean))
          ),
        };
        snapshot.worksById.set(syntheticId, ref);
        snapshot.worksBySlug.set(slug, ref);
      }

      const edNum = parseEditionNumber(editionCode);
      if (edNum !== null) {
        const prev = snapshot.highestEditionByCategory.get(categorySlug) ?? 0;
        if (edNum > prev) snapshot.highestEditionByCategory.set(categorySlug, edNum);
      }
      continue;
    }

    if (table === "external_identifiers") {
      const valuesBody = extractValuesClause(stmt);
      if (!valuesBody) continue;
      const toks = parseSqlTupleTokens(valuesBody);
      const getTok = (col: string) => {
        const idx = columns.indexOf(col);
        return idx >= 0 ? (toks[idx] ?? "") : "";
      };
      const provider = unquoteSql(getTok("provider"));
      const externalId = unquoteSql(getTok("external_id"));
      const key = `${provider}::${externalId}`;

      const parseFkSlug = (col: string): string | null => {
        const expr = getTok(col);
        const m = expr.match(/WHERE\s+slug\s*=\s*'((?:''|[^'])*)'/i);
        return m ? m[1].replace(/''/g, "'") : null;
      };

      const workSlug = parseFkSlug("work_id");
      if (workSlug) {
        const workRef = snapshot.worksBySlug.get(workSlug);
        if (workRef) {
          snapshot.worksByExtId.set(
            makeWorkExtLookupKey(provider, externalId, workRef.categorySlug),
            workRef
          );
        }
      }
      const creatorSlug = parseFkSlug("creator_id");
      if (creatorSlug) snapshot.creatorsByExtId.set(key, creatorSlug);
      const orgSlug = parseFkSlug("organization_id");
      if (orgSlug) snapshot.orgsByExtId.set(key, orgSlug);
      const charSlug = parseFkSlug("character_id");
      if (charSlug) snapshot.charactersByExtId.set(key, charSlug);
      continue;
    }

    if (table === "verified_connections") {
      const valuesBody = extractValuesClause(stmt);
      if (!valuesBody) continue;
      const toks = parseSqlTupleTokens(valuesBody);
      const getTok = (col: string) => {
        const idx = columns.indexOf(col);
        return idx >= 0 ? (toks[idx] ?? "") : "";
      };
      const srcMatch = getTok("source_work_id").match(
        /WHERE\s+slug\s*=\s*'((?:''|[^'])*)'/i
      );
      const tgtMatch = getTok("target_work_id").match(
        /WHERE\s+slug\s*=\s*'((?:''|[^'])*)'/i
      );
      const sourceSlug = srcMatch ? srcMatch[1].replace(/''/g, "'") : null;
      const targetSlug = tgtMatch ? tgtMatch[1].replace(/''/g, "'") : null;
      const relType = unquoteSql(getTok("relation_type"));
      const isBidir = /^TRUE$/i.test(getTok("is_bidirectional"));
      if (sourceSlug && targetSlug && relType) {
        snapshot.verifiedConnKeys.add(`${sourceSlug}::${targetSlug}::${relType}`);
        if (isBidir) {
          const [a, b] = [sourceSlug, targetSlug].sort();
          snapshot.verifiedBidirKeys.add(`${a}::${b}::${relType}`);
        }
      }
    }
  }
}

/**
 * Loads a read-only CatalogSnapshot purely from local `supabase/seeds/*.sql`
 * files without reading `.env.local` or making any Supabase network requests.
 */
export function loadOfflineSeedCatalogSnapshot(cwd = process.cwd()): CatalogSnapshot {
  const seedsDir = path.join(cwd, "supabase", "seeds");
  if (!fs.existsSync(seedsDir)) {
    throw new Error(`Offline seed directory not found: ${seedsDir}`);
  }

  const seedFiles = fs
    .readdirSync(seedsDir)
    .filter((f) => /^\d+_.*\.sql$/i.test(f))
    .sort();

  const snapshot: CatalogSnapshot = {
    loadedAt: new Date().toISOString(),
    categorySlugToId: new Map(),
    categoryShortCode: new Map(),
    highestEditionByCategory: new Map(),
    worksById: new Map(),
    worksBySlug: new Map(),
    worksByExtId: new Map(),
    creatorsByExtId: new Map(),
    creatorsByNameKey: new Map(),
    creatorSlugs: new Set(),
    orgsByExtId: new Map(),
    orgsByNameKey: new Map(),
    orgSlugs: new Set(),
    charactersByExtId: new Map(),
    charactersBySlug: new Map(),
    characterSlugs: new Set(),
    genreSlugs: new Set(),
    genreNamesLower: new Set(),
    verifiedConnKeys: new Set(),
    verifiedBidirKeys: new Set(),
    internalTablesStatus: [
      {
        table: "ingestion_runs",
        accessible: false,
        httpStatus: 0,
        note: "Offline seed snapshot mode — no Supabase connection made.",
      },
      {
        table: "ingestion_checkpoints",
        accessible: false,
        httpStatus: 0,
        note: "Offline seed snapshot mode — no Supabase connection made.",
      },
      {
        table: "raw_payload_cache",
        accessible: false,
        httpStatus: 0,
        note: "Offline seed snapshot mode — no Supabase connection made.",
      },
    ],
  };

  for (const file of seedFiles) {
    applySqlFileToSnapshot(snapshot, path.join(seedsDir, file));
  }

  return snapshot;
}

export async function loadReadOnlyCatalogSnapshot(): Promise<CatalogSnapshot> {
  const config = loadPublicSupabaseConfig();

  const [
    categories,
    works,
    extIds,
    creators,
    organizations,
    characters,
    genres,
    verifiedConnections,
  ] = await Promise.all([
    supabaseGetJson<{ id: number; slug: string; short_code: string }>(
      config,
      "media_categories",
      "id,slug,short_code"
    ),
    supabaseGetJson<{
      id: string;
      slug: string;
      category_id: number;
      title: string;
      original_title: string | null;
      edition_code: string | null;
      release_year: number | null;
    }>(
      config,
      "works",
      "id,slug,category_id,title,original_title,edition_code,release_year"
    ),
    // Explicit public columns only — NEVER includes `raw_checksum`
    supabaseGetJson<{
      provider: string;
      external_id: string;
      work_id: string | null;
      creator_id: string | null;
      organization_id: string | null;
      character_id: string | null;
    }>(
      config,
      "external_identifiers",
      "provider,external_id,work_id,creator_id,organization_id,character_id"
    ),
    supabaseGetJson<{ id: string; slug: string; name: string }>(
      config,
      "creators",
      "id,slug,name"
    ),
    supabaseGetJson<{ id: string; slug: string; name: string }>(
      config,
      "organizations",
      "id,slug,name"
    ),
    supabaseGetJson<{
      id: string;
      slug: string;
      canonical_name: string;
      native_name: string | null;
    }>(config, "characters", "id,slug,canonical_name,native_name"),
    supabaseGetJson<{ slug: string; name: string }>(config, "genres", "slug,name"),
    supabaseGetJson<{
      source_work_id: string;
      target_work_id: string;
      relation_type: string;
      is_bidirectional: boolean;
    }>(
      config,
      "verified_connections",
      "source_work_id,target_work_id,relation_type,is_bidirectional"
    ),
  ]);

  // Honest read-only check of internal ingestion tables under public anon role
  const internalTables: Array<
    "ingestion_runs" | "ingestion_checkpoints" | "raw_payload_cache"
  > = ["ingestion_runs", "ingestion_checkpoints", "raw_payload_cache"];
  const internalTablesStatus: InternalTableAccessStatus[] = [];
  for (const tbl of internalTables) {
    const res = await supabaseGetRaw(config, tbl, "provider", 1);
    const accessible = res.status >= 200 && res.status < 300;
    internalTablesStatus.push({
      table: tbl,
      accessible,
      httpStatus: res.status,
      note: accessible
        ? "Readable under current role."
        : "Correctly restricted from public anon role by RLS/least-privilege grants. Using local JSON checkpoints during read-only dry-run.",
    });
  }

  const categorySlugToId = new Map<string, number>();
  const categoryIdToSlug = new Map<number, string>();
  const categoryShortCode = new Map<string, string>();
  for (const cat of categories) {
    categorySlugToId.set(cat.slug, cat.id);
    categoryIdToSlug.set(cat.id, cat.slug);
    categoryShortCode.set(cat.slug, cat.short_code);
  }

  const highestEditionByCategory = new Map<string, number>();
  const worksById = new Map<string, ExistingWorkRef>();
  const worksBySlug = new Map<string, ExistingWorkRef>();
  for (const w of works) {
    const catSlug = categoryIdToSlug.get(w.category_id) ?? "unknown";
    const normTitles = Array.from(
      new Set(
        [w.title, w.original_title ?? ""]
          .map(normalizeTitleKey)
          .filter(Boolean)
      )
    );
    const ref: ExistingWorkRef = {
      id: w.id,
      slug: w.slug,
      categorySlug: catSlug,
      title: w.title,
      originalTitle: w.original_title,
      editionCode: w.edition_code,
      releaseYear: w.release_year,
      normalizedTitles: normTitles,
    };
    worksById.set(w.id, ref);
    worksBySlug.set(w.slug, ref);

    const edNum = parseEditionNumber(w.edition_code);
    if (edNum !== null) {
      const prev = highestEditionByCategory.get(catSlug) ?? 0;
      if (edNum > prev) highestEditionByCategory.set(catSlug, edNum);
    }
  }

  const creatorIdToSlug = new Map(creators.map((c) => [c.id, c.slug]));
  const orgIdToSlug = new Map(organizations.map((o) => [o.id, o.slug]));
  const charIdToSlug = new Map(characters.map((c) => [c.id, c.slug]));

  const worksByExtId = new Map<string, ExistingWorkRef>();
  const creatorsByExtId = new Map<string, string>();
  const orgsByExtId = new Map<string, string>();
  const charactersByExtId = new Map<string, string>();

  for (const e of extIds) {
    const key = `${e.provider}::${e.external_id}`;
    if (e.work_id) {
      const workRef = worksById.get(e.work_id);
      if (workRef) {
        worksByExtId.set(
          makeWorkExtLookupKey(e.provider, e.external_id, workRef.categorySlug),
          workRef
        );
      }
    } else if (e.creator_id) {
      const slug = creatorIdToSlug.get(e.creator_id);
      if (slug) creatorsByExtId.set(key, slug);
    } else if (e.organization_id) {
      const slug = orgIdToSlug.get(e.organization_id);
      if (slug) orgsByExtId.set(key, slug);
    } else if (e.character_id) {
      const slug = charIdToSlug.get(e.character_id);
      if (slug) charactersByExtId.set(key, slug);
    }
  }

  const verifiedConnKeys = new Set<string>();
  const verifiedBidirKeys = new Set<string>();
  for (const vc of verifiedConnections) {
    const s = worksById.get(vc.source_work_id)?.slug;
    const t = worksById.get(vc.target_work_id)?.slug;
    if (!s || !t) continue;
    verifiedConnKeys.add(`${s}::${t}::${vc.relation_type}`);
    if (vc.is_bidirectional) {
      const [a, b] = [s, t].sort();
      verifiedBidirKeys.add(`${a}::${b}::${vc.relation_type}`);
    }
  }

  const creatorsByNameKey = new Map<string, string>();
  for (const cr of creators) {
    const nk = normalizeEntityNameKey(cr.name);
    if (nk && !creatorsByNameKey.has(nk)) creatorsByNameKey.set(nk, cr.slug);
  }
  const orgsByNameKey = new Map<string, string>();
  for (const org of organizations) {
    const nk = normalizeEntityNameKey(org.name);
    if (nk && !orgsByNameKey.has(nk)) orgsByNameKey.set(nk, org.slug);
  }

  return {
    loadedAt: new Date().toISOString(),
    categorySlugToId,
    categoryShortCode,
    highestEditionByCategory,
    worksById,
    worksBySlug,
    worksByExtId,
    creatorsByExtId,
    creatorsByNameKey,
    creatorSlugs: new Set(creators.map((c) => c.slug)),
    orgsByExtId,
    orgsByNameKey,
    orgSlugs: new Set(organizations.map((o) => o.slug)),
    charactersByExtId,
    charactersBySlug: new Map(
      characters.map((c) => [
        c.slug,
        {
          slug: c.slug,
          canonicalName: c.canonical_name,
          nativeName: c.native_name,
        },
      ])
    ),
    characterSlugs: new Set(characters.map((c) => c.slug)),
    genreSlugs: new Set(genres.map((g) => g.slug)),
    genreNamesLower: new Set(genres.map((g) => g.name.trim().toLowerCase())),
    verifiedConnKeys,
    verifiedBidirKeys,
    internalTablesStatus,
  };
}

function formatEditionCode(shortCode: string, seq: number): string {
  return `${shortCode} · ${String(seq).padStart(3, "0")}`;
}

export function deduplicateCandidates(
  validCandidates: NormalizedWorkCandidate[],
  snapshot: CatalogSnapshot
): DeduplicationResult {
  const records: DedupRecordResult[] = [];
  const existingDuplicates: DedupRecordResult[] = [];
  const potentialMatches: DedupRecordResult[] = [];
  const newCandidates: DedupRecordResult[] = [];

  const assignedSlugs = new Set<string>(snapshot.worksBySlug.keys());
  const nextEdition = new Map<string, number>(snapshot.highestEditionByCategory);

  // Map every candidate provider ID (existing + newly assigned) for relation linking
  const extIdToWorkSlug = new Map<string, string>();
  for (const [key, ref] of snapshot.worksByExtId.entries()) {
    extIdToWorkSlug.set(key, ref.slug);
  }

  const seenBatchWorkKeys = new Set<string>();
  const seenBatchTitleCatKeys = new Set<string>();

  for (const candidate of validCandidates) {
    const batchKey = `${candidate.provider}::${candidate.providerExternalId}`;
    if (seenBatchWorkKeys.has(batchKey)) {
      const dup: DedupRecordResult = {
        outcome: "existing_duplicate",
        reason: `Duplicate within same fetched batch (${batchKey}).`,
        candidate,
      };
      records.push(dup);
      existingDuplicates.push(dup);
      continue;
    }
    seenBatchWorkKeys.add(batchKey);

    const normTitleKey = normalizeTitleKey(candidate.title);
    const titleCatKey = normTitleKey
      ? `${candidate.categorySlug}::${normTitleKey}`
      : null;

    // Rule 1: exact external identifier match (AniList ID, category-scoped MAL ID, etc.)
    let exactMatch: { ref: ExistingWorkRef; matchedBy: string } | null = null;
    for (const ext of candidate.externalIdentifiers) {
      const key = makeWorkExtLookupKey(
        ext.provider,
        ext.externalId,
        candidate.categorySlug
      );
      const hit = snapshot.worksByExtId.get(key);
      if (hit) {
        exactMatch = { ref: hit, matchedBy: `${ext.provider}:${ext.externalId}` };
        break;
      }
    }

    if (exactMatch) {
      extIdToWorkSlug.set(batchKey, exactMatch.ref.slug);
      for (const ext of candidate.externalIdentifiers) {
        extIdToWorkSlug.set(
          makeWorkExtLookupKey(ext.provider, ext.externalId, candidate.categorySlug),
          exactMatch.ref.slug
        );
      }
      const entry: DedupRecordResult = {
        outcome: "existing_duplicate",
        reason: `Matched existing work '${exactMatch.ref.slug}' by external identifier ${exactMatch.matchedBy}. Existing curated record preserved.`,
        candidate,
        matchedWork: {
          slug: exactMatch.ref.slug,
          title: exactMatch.ref.title,
          editionCode: exactMatch.ref.editionCode,
          releaseYear: exactMatch.ref.releaseYear,
          matchedBy: exactMatch.matchedBy,
        },
      };
      records.push(entry);
      existingDuplicates.push(entry);
      continue;
    }

    // Rule 1b: exact same-category slug match
    const slugHit = snapshot.worksBySlug.get(candidate.slug);
    if (slugHit && slugHit.categorySlug === candidate.categorySlug) {
      extIdToWorkSlug.set(batchKey, slugHit.slug);
      for (const ext of candidate.externalIdentifiers) {
        extIdToWorkSlug.set(
          makeWorkExtLookupKey(ext.provider, ext.externalId, candidate.categorySlug),
          slugHit.slug
        );
      }
      const entry: DedupRecordResult = {
        outcome: "existing_duplicate",
        reason: `Matched existing work '${slugHit.slug}' by exact slug within category '${candidate.categorySlug}'. Existing curated record preserved.`,
        candidate,
        matchedWork: {
          slug: slugHit.slug,
          title: slugHit.title,
          editionCode: slugHit.editionCode,
          releaseYear: slugHit.releaseYear,
          matchedBy: `slug:${slugHit.slug}`,
        },
      };
      records.push(entry);
      existingDuplicates.push(entry);
      continue;
    }

    // Rule 2: potential title + category + year (±1) match requiring manual review
    const candTitles = new Set(
      [
        candidate.title,
        candidate.originalTitle ?? "",
        ...candidate.alternativeTitles,
      ]
        .map(normalizeTitleKey)
        .filter(Boolean)
    );

    let fuzzyHit: ExistingWorkRef | null = null;
    for (const existing of snapshot.worksBySlug.values()) {
      if (existing.categorySlug !== candidate.categorySlug) continue;
      const titleOverlap = existing.normalizedTitles.some((t) => candTitles.has(t));
      if (!titleOverlap) continue;
      const yearOk =
        candidate.releaseYear === null ||
        existing.releaseYear === null ||
        Math.abs(candidate.releaseYear - existing.releaseYear) <= 1;
      if (yearOk) {
        fuzzyHit = existing;
        break;
      }
    }

    if (fuzzyHit) {
      const entry: DedupRecordResult = {
        outcome: "potential_review_match",
        reason: `No external ID match, but same category ('${candidate.categorySlug}'), normalized title matches '${fuzzyHit.title}', and release year is compatible (${candidate.releaseYear ?? "?"} vs ${fuzzyHit.releaseYear ?? "?"}). Flagged for manual review.`,
        candidate,
        matchedWork: {
          slug: fuzzyHit.slug,
          title: fuzzyHit.title,
          editionCode: fuzzyHit.editionCode,
          releaseYear: fuzzyHit.releaseYear,
          matchedBy: "normalized_title_and_year",
        },
      };
      records.push(entry);
      potentialMatches.push(entry);
      continue;
    }

    // Rule 2b: prevent staging two distinct new works with the same normalized title & category in one batch
    if (titleCatKey !== null && seenBatchTitleCatKeys.has(titleCatKey)) {
      const dup: DedupRecordResult = {
        outcome: "existing_duplicate",
        reason: `Duplicate normalized title and category within same fetched batch (${titleCatKey}).`,
        candidate,
      };
      records.push(dup);
      existingDuplicates.push(dup);
      continue;
    }
    if (titleCatKey !== null) seenBatchTitleCatKeys.add(titleCatKey);

    // Rule 3: genuinely new candidate — assign collision-safe slug and edition_code
    let assignedSlug = candidate.slug;
    if (assignedSlugs.has(assignedSlug)) {
      assignedSlug = `${candidate.slug}-${candidate.categorySlug}`;
    }
    if (assignedSlugs.has(assignedSlug)) {
      assignedSlug = `${candidate.slug}-${candidate.providerExternalId}`;
    }
    assignedSlugs.add(assignedSlug);

    const shortCode = snapshot.categoryShortCode.get(candidate.categorySlug) ?? "MED";
    const nextSeq = (nextEdition.get(candidate.categorySlug) ?? 0) + 1;
    nextEdition.set(candidate.categorySlug, nextSeq);
    const assignedEditionCode = formatEditionCode(shortCode, nextSeq);

    extIdToWorkSlug.set(batchKey, assignedSlug);
    for (const ext of candidate.externalIdentifiers) {
      extIdToWorkSlug.set(
        makeWorkExtLookupKey(ext.provider, ext.externalId, candidate.categorySlug),
        assignedSlug
      );
    }

    const entry: DedupRecordResult = {
      outcome: "new_candidate",
      reason: "No external ID or normalized title/year collision found.",
      candidate,
      assignedSlug,
      assignedEditionCode,
    };
    records.push(entry);
    newCandidates.push(entry);
  }

  // Deduplicate & resolve entities strictly for new candidates (including cross-batch sharing)
  const newGenresMap = new Map<string, NormalizedGenre>();
  const newCreatorsMap = new Map<string, NormalizedCreatorCredit>();
  const newOrgsMap = new Map<string, NormalizedOrganizationCredit>();
  const newCharsMap = new Map<string, NormalizedCharacter>();

  const newCreatorsByExtId = new Map<string, string>();
  const newCreatorsByNameKey = new Map<string, string>();
  const newOrgsByExtId = new Map<string, string>();
  const newOrgsByNameKey = new Map<string, string>();
  const newCharsByExtId = new Map<string, string>();

  const flaggedCharacterAliases: FlaggedCharacterAlias[] = [];

  const reusedGenreSlugs = new Set<string>();
  const reusedCreatorSlugs = new Set<string>();
  const reusedOrgSlugs = new Set<string>();
  const reusedCharSlugs = new Set<string>();

  let workCreatorsCount = 0;
  let workOrgsCount = 0;
  let workGenresCount = 0;
  let workCharsCount = 0;
  let extIdsCount = 0;

  for (const rec of newCandidates) {
    const c = rec.candidate;
    extIdsCount += c.externalIdentifiers.length;

    const seenWG = new Set<string>();
    for (const g of c.genres) {
      if (seenWG.has(g.slug)) continue;
      seenWG.add(g.slug);
      workGenresCount++;
      if (
        snapshot.genreSlugs.has(g.slug) ||
        snapshot.genreNamesLower.has(g.name.trim().toLowerCase())
      ) {
        reusedGenreSlugs.add(g.slug);
      } else if (!newGenresMap.has(g.slug)) {
        newGenresMap.set(g.slug, g);
      }
    }

    const seenWC = new Set<string>();
    for (const cr of c.creators) {
      const extKey = cr.externalId
        ? `${cr.externalId.provider}::${cr.externalId.externalId}`
        : null;
      const nameKey = normalizeEntityNameKey(cr.name);
      const existingExtSlug = extKey ? snapshot.creatorsByExtId.get(extKey) : undefined;
      const existingNameSlug = nameKey ? snapshot.creatorsByNameKey.get(nameKey) : undefined;
      const existingSlug = existingExtSlug ?? existingNameSlug;
      const batchExtSlug = extKey ? newCreatorsByExtId.get(extKey) : undefined;
      const batchNameSlug = nameKey ? newCreatorsByNameKey.get(nameKey) : undefined;
      const batchSlug = batchExtSlug ?? batchNameSlug;
      const resolvedSlug = existingSlug ?? batchSlug ?? cr.slug;
      const wcKey = `${resolvedSlug}::${cr.role}`;
      if (seenWC.has(wcKey)) continue;
      seenWC.add(wcKey);
      workCreatorsCount++;
      if (existingSlug || (!batchSlug && snapshot.creatorSlugs.has(resolvedSlug))) {
        reusedCreatorSlugs.add(resolvedSlug);
      } else if (!newCreatorsMap.has(resolvedSlug)) {
        newCreatorsMap.set(resolvedSlug, { ...cr, slug: resolvedSlug });
        if (extKey) newCreatorsByExtId.set(extKey, resolvedSlug);
        if (nameKey) newCreatorsByNameKey.set(nameKey, resolvedSlug);
        if (cr.externalId) extIdsCount++;
      }
      cr.slug = resolvedSlug;
    }

    const seenWO = new Set<string>();
    for (const org of c.organizations) {
      const extKey = org.externalId
        ? `${org.externalId.provider}::${org.externalId.externalId}`
        : null;
      const nameKey = normalizeEntityNameKey(org.name);
      const existingExtSlug = extKey ? snapshot.orgsByExtId.get(extKey) : undefined;
      const existingNameSlug = nameKey ? snapshot.orgsByNameKey.get(nameKey) : undefined;
      const existingSlug = existingExtSlug ?? existingNameSlug;
      const batchExtSlug = extKey ? newOrgsByExtId.get(extKey) : undefined;
      const batchNameSlug = nameKey ? newOrgsByNameKey.get(nameKey) : undefined;
      const batchSlug = batchExtSlug ?? batchNameSlug;
      const resolvedSlug = existingSlug ?? batchSlug ?? org.slug;
      const woKey = `${resolvedSlug}::${org.role}`;
      if (seenWO.has(woKey)) continue;
      seenWO.add(woKey);
      workOrgsCount++;
      if (existingSlug || (!batchSlug && snapshot.orgSlugs.has(resolvedSlug))) {
        reusedOrgSlugs.add(resolvedSlug);
      } else if (!newOrgsMap.has(resolvedSlug)) {
        newOrgsMap.set(resolvedSlug, { ...org, slug: resolvedSlug });
        if (extKey) newOrgsByExtId.set(extKey, resolvedSlug);
        if (nameKey) newOrgsByNameKey.set(nameKey, resolvedSlug);
        if (org.externalId) extIdsCount++;
      }
      org.slug = resolvedSlug;
    }

    const seenWCh = new Set<string>();
    const wSlug = rec.assignedSlug ?? c.slug;
    for (const ch of c.characters) {
      const extKey = ch.externalId
        ? `${ch.externalId.provider}::${ch.externalId.externalId}`
        : null;
      const existingByExt = extKey ? snapshot.charactersByExtId.get(extKey) : undefined;
      const existingInBatch = extKey ? newCharsByExtId.get(extKey) : undefined;
      const existingBySlug = snapshot.charactersBySlug.get(ch.slug);
      const exactNameMatch =
        !existingInBatch &&
        existingBySlug &&
        existingBySlug.canonicalName.trim().toLowerCase() ===
          ch.canonicalName.trim().toLowerCase() &&
        (existingBySlug.nativeName ?? "").trim() === (ch.nativeName ?? "").trim();

      let resolvedSlug =
        existingByExt ??
        existingInBatch ??
        (exactNameMatch ? existingBySlug.slug : ch.slug);
      const isExistingInLive = Boolean(existingByExt || exactNameMatch);
      const isExistingInBatch = Boolean(existingInBatch);

      if (!isExistingInLive && !isExistingInBatch) {
        // Avoid colliding with an unrelated character that shares the same base slug
        const claimedInBatch = newCharsMap.get(resolvedSlug);
        const collidesWithLive = snapshot.characterSlugs.has(resolvedSlug);
        const collidesWithOtherBatchChar =
          claimedInBatch &&
          claimedInBatch.externalId?.externalId !== ch.externalId?.externalId;
        if (collidesWithLive || collidesWithOtherBatchChar) {
          resolvedSlug = `${ch.slug}-${wSlug}`;
        }
      }

      if (seenWCh.has(resolvedSlug)) continue;
      seenWCh.add(resolvedSlug);
      workCharsCount++;
      if (isExistingInLive) {
        reusedCharSlugs.add(resolvedSlug);
      } else if (!newCharsMap.has(resolvedSlug)) {
        newCharsMap.set(resolvedSlug, { ...ch, slug: resolvedSlug });
        if (extKey) newCharsByExtId.set(extKey, resolvedSlug);
        for (const fl of ch.flaggedAliases ?? []) {
          flaggedCharacterAliases.push({
            ...fl,
            workSlug: wSlug,
            characterSlug: resolvedSlug,
          });
        }
        if (ch.externalId) extIdsCount++;
      }
      // Keep resolved slug aligned on candidate copy for SQL generation
      ch.slug = resolvedSlug;
    }
  }

  // Resolve verified connections strictly when BOTH endpoints exist in live DB or batch
  const proposedRelations: ResolvedVerifiedRelation[] = [];
  const existingRelations: ResolvedVerifiedRelation[] = [];
  const skippedRelations: SkippedRelationEntry[] = [];
  const seenDirected = new Set<string>(snapshot.verifiedConnKeys);
  const seenBidir = new Set<string>(snapshot.verifiedBidirKeys);
  const titleCatToWorkSlug = new Map<string, string>();
  for (const work of snapshot.worksBySlug.values()) {
    for (const normTitle of work.normalizedTitles) {
      if (normTitle) {
        titleCatToWorkSlug.set(`${work.categorySlug}::${normTitle}`, work.slug);
      }
    }
  }
  for (const rec of newCandidates) {
    const normTitle = normalizeTitleKey(rec.candidate.title);
    if (normTitle && rec.assignedSlug) {
      titleCatToWorkSlug.set(
        `${rec.candidate.categorySlug}::${normTitle}`,
        rec.assignedSlug
      );
    }
  }

  for (const rec of [...newCandidates, ...existingDuplicates]) {
    const c = rec.candidate;
    for (const amb of c.ambiguousRelations ?? []) {
      skippedRelations.push(amb);
    }
    const thisSlug = rec.assignedSlug ?? rec.matchedWork?.slug;
    if (!thisSlug) continue;

    for (const rel of c.relations) {
      const inferredCat =
        rel.otherProvider === "tmdb"
          ? rel.otherExternalId.startsWith("tv-")
            ? "tv-series"
            : "movies"
          : rel.otherProvider === "mal"
            ? rel.otherExternalId.startsWith("manga-")
              ? "manga"
              : "anime"
            : c.categorySlug;
      const otherKey = makeWorkExtLookupKey(
        rel.otherProvider,
        rel.otherExternalId,
        inferredCat
      );
      let otherSlug = extIdToWorkSlug.get(otherKey);
      if (
        !otherSlug &&
        rel.otherProvider === "tmdb" &&
        rel.rawRelationType === "COLLECTION_SEQUEL"
      ) {
        const normOther = normalizeTitleKey(rel.otherTitle);
        if (normOther) {
          otherSlug = titleCatToWorkSlug.get(`${inferredCat}::${normOther}`);
        }
      }
      if (!otherSlug) {
        skippedRelations.push({
          fromProviderId: c.providerExternalId,
          fromTitle: c.title,
          otherProvider: rel.otherProvider,
          otherExternalId: rel.otherExternalId,
          otherTitle: rel.otherTitle,
          rawRelationType: rel.rawRelationType,
          reason: "Target work is not in the live catalog or current batch.",
        });
        continue;
      }

      if (otherSlug === thisSlug) continue;

      const sourceSlug = rel.direction === "source_is_this" ? thisSlug : otherSlug;
      const targetSlug = rel.direction === "source_is_this" ? otherSlug : thisSlug;
      const dirKey = `${sourceSlug}::${targetSlug}::${rel.relationType}`;
      const bidirKey = `${[sourceSlug, targetSlug].sort().join("::")}::${rel.relationType}`;

      if (
        snapshot.verifiedConnKeys.has(dirKey) ||
        (rel.isBidirectional && snapshot.verifiedBidirKeys.has(bidirKey))
      ) {
        existingRelations.push({
          sourceSlug,
          targetSlug,
          relationType: rel.relationType,
          isBidirectional: rel.isBidirectional,
          explanation: rel.explanation,
          evidenceType: rel.evidenceType,
          evidenceSource: rel.evidenceSource,
          evidenceUrl: rel.evidenceUrl,
          status: "already_exists",
        });
        continue;
      }

      if (seenDirected.has(dirKey) || (rel.isBidirectional && seenBidir.has(bidirKey))) {
        continue;
      }

      seenDirected.add(dirKey);
      if (rel.isBidirectional) seenBidir.add(bidirKey);

      proposedRelations.push({
        sourceSlug,
        targetSlug,
        relationType: rel.relationType,
        isBidirectional: rel.isBidirectional,
        explanation: rel.explanation,
        evidenceType: rel.evidenceType,
        evidenceSource: rel.evidenceSource,
        evidenceUrl: rel.evidenceUrl,
        status: "proposed",
      });
    }
  }

  const newGenres = Array.from(newGenresMap.values());
  const newCreators = Array.from(newCreatorsMap.values());
  const newOrganizations = Array.from(newOrgsMap.values());
  const newCharacters = Array.from(newCharsMap.values());
  const charAliasesCount = newCharacters.reduce(
    (sum, ch) => sum + ch.aliases.length,
    0
  );

  const proposedSqlRowCounts: Record<string, number> = {
    genres: newGenres.length,
    creators: newCreators.length,
    organizations: newOrganizations.length,
    characters: newCharacters.length,
    character_aliases: charAliasesCount,
    works: newCandidates.length,
    work_creators: workCreatorsCount,
    work_organizations: workOrgsCount,
    work_genres: workGenresCount,
    work_characters: workCharsCount,
    verified_connections: proposedRelations.length,
    external_identifiers: extIdsCount,
  };

  return {
    records,
    existingDuplicates,
    potentialMatches,
    newCandidates,
    newGenres,
    newCreators,
    newOrganizations,
    newCharacters,
    flaggedCharacterAliases,
    reusedEntities: {
      genres: reusedGenreSlugs.size,
      creators: reusedCreatorSlugs.size,
      organizations: reusedOrgSlugs.size,
      characters: reusedCharSlugs.size,
    },
    proposedRelations,
    existingRelations,
    skippedRelations,
    proposedSqlRowCounts,
  };
}
