#!/usr/bin/env npx tsx
/**
 * KROMA Safe Local Postgres Runner for Staged Expansion Batches (Zero AI Tokens)
 *
 * Reads DATABASE_URL from process.env or gitignored .env.local.
 * NEVER prints, logs, or exposes credentials, hostnames, or raw connection URIs.
 *
 * Modes:
 *   npx.cmd tsx scripts/ingest/run-staged-batches.ts --verify-only
 *   npx.cmd tsx scripts/ingest/run-staged-batches.ts --import
 *   npx.cmd tsx scripts/ingest/run-staged-batches.ts --audit
 *   npx.cmd tsx scripts/ingest/run-staged-batches.ts --publish
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

interface BatchSpec {
  batchName: string;
  categorySlug: string;
  expectedNew: number;
  chunks: string[];
}

const BATCH_MANIFEST: BatchSpec[] = [
  {
    batchName: "batch11-movies",
    categorySlug: "movies",
    expectedNew: 1000,
    chunks: ["batch11-movies-chunk-01.sql", "batch11-movies-chunk-02.sql", "batch11-movies-chunk-03.sql"],
  },
  {
    batchName: "batch12-tv-series",
    categorySlug: "tv-series",
    expectedNew: 987,
    chunks: ["batch12-tv-series-chunk-01.sql", "batch12-tv-series-chunk-02.sql", "batch12-tv-series-chunk-03.sql"],
  },
  {
    batchName: "batch13-video-games",
    categorySlug: "video-games",
    expectedNew: 972,
    chunks: ["batch13-video-games-chunk-01.sql", "batch13-video-games-chunk-02.sql", "batch13-video-games-chunk-03.sql"],
  },
  {
    batchName: "batch14-manga",
    categorySlug: "manga",
    expectedNew: 991,
    chunks: ["batch14-manga-chunk-01.sql", "batch14-manga-chunk-02.sql", "batch14-manga-chunk-03.sql"],
  },
  {
    batchName: "batch15-anime",
    categorySlug: "anime",
    expectedNew: 998,
    chunks: ["batch15-anime-chunk-01.sql", "batch15-anime-chunk-02.sql", "batch15-anime-chunk-03.sql"],
  },
  {
    batchName: "batch16-comics",
    categorySlug: "comics",
    expectedNew: 600,
    chunks: ["batch16-comics-chunk-01.sql", "batch16-comics-chunk-02.sql"],
  },
  {
    batchName: "batch17-audiobooks",
    categorySlug: "audiobooks",
    expectedNew: 1000,
    chunks: ["batch17-audiobooks-chunk-01.sql", "batch17-audiobooks-chunk-02.sql", "batch17-audiobooks-chunk-03.sql"],
  },
  {
    batchName: "batch18-books",
    categorySlug: "books",
    expectedNew: 750,
    chunks: ["batch18-books-chunk-01.sql", "batch18-books-chunk-02.sql"],
  },
  {
    batchName: "batch19-podcasts",
    categorySlug: "podcasts",
    expectedNew: 1000,
    chunks: ["batch19-podcasts-chunk-01.sql", "batch19-podcasts-chunk-02.sql", "batch19-podcasts-chunk-03.sql"],
  },
];

const CONNECTIONS_SQL_PATH = path.join(
  process.cwd(),
  "staging/gemini-handoff/v3_fixes/batch-cross-media-connections-v3-staged.sql"
);

const EXPECTED_TOTAL_NEW = BATCH_MANIFEST.reduce((acc, b) => acc + b.expectedNew, 0); // 8298
const EXPECTED_AI_CONNECTIONS = 16;

function loadDatabaseUrl(): string {
  const fromEnv = process.env.DATABASE_URL?.trim();
  if (fromEnv) return fromEnv;

  const envLocalPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envLocalPath)) {
    throw new Error("Missing .env.local file and DATABASE_URL environment variable.");
  }
  const content = fs.readFileSync(envLocalPath, "utf-8");
  const match = content.match(/^DATABASE_URL=(.*)$/m);
  if (!match) {
    throw new Error("DATABASE_URL is not set in .env.local.");
  }
  const raw = match[1].trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!raw) {
    throw new Error("DATABASE_URL in .env.local is empty.");
  }
  return raw;
}

function redactErrorMessage(err: unknown): string {
  const pgErr = err as { code?: string; message?: string };
  const code = pgErr?.code ? `[code=${pgErr.code}] ` : "";
  const rawMsg = typeof pgErr?.message === "string" ? pgErr.message : "Unknown database error";
  // Strip any postgres:// URI, password, or host details just in case
  const safe = rawMsg
    .replace(/postgres(?:ql)?:\/\/\S+/gi, "[REDACTED_URI]")
    .replace(/password\s*[=:]\s*\S+/gi, "password=[REDACTED]")
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[REDACTED_IP]");
  return `${code}${safe}`;
}

function validateSqlFileBoundary(filePath: string): { sql: string; bytes: number } {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing SQL file: ${path.relative(process.cwd(), filePath)}`);
  }
  const sql = fs.readFileSync(filePath, "utf-8");
  const bytes = Buffer.byteLength(sql, "utf-8");
  const nonEmptyLines = sql
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("--"));

  if (nonEmptyLines[0] !== "BEGIN;" || nonEmptyLines[nonEmptyLines.length - 1] !== "COMMIT;") {
    throw new Error(`Invalid transaction boundary in ${path.relative(process.cwd(), filePath)}`);
  }
  return { sql, bytes };
}

async function fetchSnapshot(client: Client) {
  const res = await client.query(`
    SELECT
      (SELECT COUNT(*)::int FROM public.works) AS works_total,
      (SELECT COUNT(*)::int FROM public.works WHERE is_published) AS works_published,
      (SELECT COUNT(*)::int FROM public.works WHERE NOT is_published) AS works_unpublished,
      (SELECT COUNT(*)::int FROM public.media_assets) AS media_assets,
      (SELECT COUNT(*)::int FROM public.work_media_assets) AS work_media_assets,
      (SELECT COUNT(*)::int FROM public.external_identifiers) AS external_identifiers,
      (SELECT COUNT(*)::int FROM public.creators) AS creators,
      (SELECT COUNT(*)::int FROM public.organizations) AS organizations,
      (SELECT COUNT(*)::int FROM public.genres) AS genres,
      (SELECT COUNT(*)::int FROM public.verified_connections) AS verified_connections,
      (SELECT COUNT(*)::int FROM public.ai_connections) AS ai_connections
  `);
  return res.rows[0] as Record<string, number>;
}

async function runVerifyOnly(client: Client) {
  const res = await client.query(`
    SELECT
      current_database() AS db,
      COUNT(*)::int AS works_total,
      COUNT(*) FILTER (WHERE is_published)::int AS published,
      COUNT(*) FILTER (WHERE NOT is_published)::int AS unpublished
    FROM public.works
  `);
  console.log("CONNECTION_OK", JSON.stringify(res.rows[0]));
}

async function runAudit(client: Client): Promise<boolean> {
  const catRes = await client.query(`
    SELECT mc.slug,
           COUNT(w.id)::int AS total,
           COUNT(w.id) FILTER (WHERE w.is_published)::int AS published,
           COUNT(w.id) FILTER (WHERE NOT w.is_published)::int AS unpublished
    FROM public.media_categories mc
    LEFT JOIN public.works w ON w.category_id = mc.id
    WHERE mc.is_active = TRUE
    GROUP BY mc.slug
    ORDER BY mc.slug
  `);
  const catMap = new Map<string, { total: number; published: number; unpublished: number }>();
  for (const row of catRes.rows) {
    catMap.set(String(row.slug), {
      total: Number(row.total),
      published: Number(row.published),
      unpublished: Number(row.unpublished),
    });
  }

  const integrityRes = await client.query(`
    SELECT
      (SELECT COUNT(*)::int FROM public.works w
        WHERE NOT EXISTS (
          SELECT 1 FROM public.work_media_assets wma
          WHERE wma.work_id = w.id AND wma.asset_role = 'cover' AND wma.is_primary = TRUE
        )) AS works_missing_cover,
      (SELECT COUNT(*)::int FROM (
        SELECT slug FROM public.works GROUP BY slug HAVING COUNT(*) > 1
      ) d) AS duplicate_slugs,
      (SELECT COUNT(*)::int FROM (
        SELECT edition_code FROM public.works WHERE edition_code IS NOT NULL GROUP BY edition_code HAVING COUNT(*) > 1
      ) d) AS duplicate_edition_codes,
      (SELECT COUNT(*)::int FROM public.media_assets m
        WHERE NOT EXISTS (
          SELECT 1 FROM public.work_media_assets wma WHERE wma.asset_id = m.id
        )) AS orphan_media_assets,
      (SELECT COUNT(*)::int FROM public.verified_connections WHERE source_work_id = target_work_id) AS self_loop_connections,
      (SELECT COUNT(*)::int FROM public.verified_connections) AS verified_connections,
      (SELECT COUNT(*)::int FROM public.ai_connections) AS ai_connections
  `);
  const checks = integrityRes.rows[0] as Record<string, number>;

  let ok = true;
  console.log("\n=== STAGED AUDIT REPORT ===");
  let sumUnpublished = 0;
  for (const spec of BATCH_MANIFEST) {
    const counts = catMap.get(spec.categorySlug) ?? { total: 0, published: 0, unpublished: 0 };
    sumUnpublished += counts.unpublished;
    const match = counts.unpublished === spec.expectedNew;
    if (!match) ok = false;
    console.log(
      `  [${match ? "PASS" : "FAIL"}] ${spec.categorySlug.padEnd(12)} total=${counts.total} published=${counts.published} unpublished=${counts.unpublished} (expected_new=${spec.expectedNew})`
    );
  }

  const gates: Array<[string, boolean, string]> = [
    ["total_unpublished_matches_manifest", sumUnpublished === EXPECTED_TOTAL_NEW, `${sumUnpublished}/${EXPECTED_TOTAL_NEW}`],
    ["zero_works_missing_primary_cover", checks.works_missing_cover === 0, String(checks.works_missing_cover)],
    ["zero_duplicate_slugs", checks.duplicate_slugs === 0, String(checks.duplicate_slugs)],
    ["zero_duplicate_edition_codes", checks.duplicate_edition_codes === 0, String(checks.duplicate_edition_codes)],
    ["zero_orphan_media_assets", checks.orphan_media_assets === 0, String(checks.orphan_media_assets)],
    ["zero_self_loop_connections", checks.self_loop_connections === 0, String(checks.self_loop_connections)],
    ["ai_connections_unchanged", checks.ai_connections === EXPECTED_AI_CONNECTIONS, String(checks.ai_connections)],
  ];

  for (const [name, passed, value] of gates) {
    if (!passed) ok = false;
    console.log(`  [${passed ? "PASS" : "FAIL"}] ${name}: ${value}`);
  }
  console.log(`  [INFO] verified_connections=${checks.verified_connections}`);
  console.log(`=== AUDIT RESULT: ${ok ? "PASS" : "FAIL"} ===\n`);
  return ok;
}

async function runImport(client: Client) {
  // Pre-validate all files before executing any SQL
  const plannedFiles: Array<{ label: string; filePath: string; sql: string; bytes: number }> = [];
  for (const spec of BATCH_MANIFEST) {
    for (const chunkFile of spec.chunks) {
      const filePath = path.join(process.cwd(), "scripts/ingest/output", spec.batchName, chunkFile);
      const { sql, bytes } = validateSqlFileBoundary(filePath);
      plannedFiles.push({ label: `${spec.batchName}/${chunkFile}`, filePath, sql, bytes });
    }
  }
  const conn = validateSqlFileBoundary(CONNECTIONS_SQL_PATH);
  plannedFiles.push({
    label: "connections-v3/batch-cross-media-connections-v3-staged.sql",
    filePath: CONNECTIONS_SQL_PATH,
    sql: conn.sql,
    bytes: conn.bytes,
  });

  console.log(`Pre-validated ${plannedFiles.length} SQL files (${plannedFiles.reduce((a, b) => a + b.bytes, 0)} bytes).`);
  console.log("PRE_IMPORT_SNAPSHOT", JSON.stringify(await fetchSnapshot(client)));

  for (const item of plannedFiles) {
    const t0 = Date.now();
    try {
      await client.query(item.sql);
      console.log(`  [OK] ${item.label} (${item.bytes} B) in ${Date.now() - t0}ms`);
    } catch (err) {
      // Ensure failed transaction state is cleared safely
      try {
        await client.query("ROLLBACK;");
      } catch {
        // Ignore if transaction was already aborted/closed
      }
      throw new Error(`Failed on ${item.label}: ${redactErrorMessage(err)}`);
    }
  }

  console.log("POST_IMPORT_SNAPSHOT", JSON.stringify(await fetchSnapshot(client)));
  const auditOk = await runAudit(client);
  if (!auditOk) {
    throw new Error("Post-import integrity audit failed. Works remain unpublished.");
  }
}

async function runPublish(client: Client) {
  const auditOk = await runAudit(client);
  if (!auditOk) {
    throw new Error("Refusing to publish because staged integrity audit failed.");
  }

  for (const spec of BATCH_MANIFEST) {
    await client.query("BEGIN;");
    try {
      const res = await client.query(
        `UPDATE public.works w
         SET is_published = TRUE, updated_at = NOW()
         FROM public.media_categories mc
         WHERE w.category_id = mc.id
           AND mc.slug = $1
           AND w.is_published = FALSE`,
        [spec.categorySlug]
      );
      if (res.rowCount !== spec.expectedNew) {
        throw new Error(
          `ROW_COUNT mismatch for ${spec.categorySlug}: updated=${res.rowCount ?? 0}, expected=${spec.expectedNew}`
        );
      }
      await client.query("COMMIT;");
      console.log(`  [PUBLISHED] ${spec.categorySlug}: ${res.rowCount} works`);
    } catch (err) {
      try {
        await client.query("ROLLBACK;");
      } catch {
        // Ignore
      }
      throw new Error(`Publish rolled back for ${spec.categorySlug}: ${redactErrorMessage(err)}`);
    }
  }

  const finalSnapshot = await fetchSnapshot(client);
  console.log("FINAL_PUBLISHED_SNAPSHOT", JSON.stringify(finalSnapshot));

  const catRes = await client.query(`
    SELECT mc.slug, COUNT(w.id)::int AS total,
           COUNT(w.id) FILTER (WHERE w.is_published)::int AS published,
           COUNT(w.id) FILTER (WHERE NOT w.is_published)::int AS unpublished
    FROM public.media_categories mc
    LEFT JOIN public.works w ON w.category_id = mc.id
    WHERE mc.is_active = TRUE
    GROUP BY mc.slug
    ORDER BY mc.slug
  `);
  console.log("FINAL_CATEGORY_COUNTS", JSON.stringify(catRes.rows));
}

async function main() {
  const mode = process.argv[2];
  if (!["--verify-only", "--import", "--audit", "--publish"].includes(mode ?? "")) {
    console.error("Usage: run-staged-batches.ts <--verify-only | --import | --audit | --publish>");
    process.exit(1);
  }

  const connectionString = loadDatabaseUrl();
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    statement_timeout: 300_000,
    connectionTimeoutMillis: 15_000,
  });

  try {
    await client.connect();
    if (mode === "--verify-only") {
      await runVerifyOnly(client);
    } else if (mode === "--import") {
      await runImport(client);
    } else if (mode === "--audit") {
      const ok = await runAudit(client);
      if (!ok) process.exitCode = 1;
    } else if (mode === "--publish") {
      await runPublish(client);
    }
  } catch (err) {
    console.error("RUNNER_ERROR:", redactErrorMessage(err));
    process.exitCode = 1;
  } finally {
    try {
      await client.end();
    } catch {
      // Ignore close errors
    }
  }
}

void main();
