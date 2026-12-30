#!/usr/bin/env npx tsx
/**
 * KROMA Synopsis P2b Enrichment — Apply Gemini-Researched Book Synopses
 *
 * Strictly targeted at the 175 unresolved books exported to
 * reports/synopsis-backups/p2-books-for-gemini.json.
 * - Rejects unknown slugs outside the 175-book allowlist.
 * - Never overwrites any live synopsis >= 90 chars.
 * - Validates plain-text formatting, length, punctuation, zero HTML/entities/
 *   Markdown/URLs/spoilers/repeated clauses/template stubs.
 * - Saves immutable before-snapshot to reports/synopsis-backups/p2-books-gemini-before.json.
 * - Writes unresolved/rejected items to reports/synopsis-backups/p2-books-gemini-still-unresolved.json.
 * - Applies updates in one atomic BEGIN; ... COMMIT; bulk unnest() transaction
 *   asserting exact rowCount === plannedUpdates.length.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/apply-synopsis-p2-books-gemini.ts --dry-run
 *   npx.cmd tsx scripts/ingest/apply-synopsis-p2-books-gemini.ts --apply
 *   npx.cmd tsx scripts/ingest/apply-synopsis-p2-books-gemini.ts --apply --input <path>
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

interface AllowlistItem {
  slug: string;
  title: string;
  author: string | null;
  release_year: number | null;
  openlibrary_work_id: string;
  wikidata_qid: string | null;
  current_synopsis: string;
  skip_reason: string;
}

interface GeminiCandidate {
  slug: string;
  synopsis: string | null;
  notes?: string;
}

interface LiveBookRow {
  slug: string;
  title: string;
  synopsis: string;
  updated_at: string;
}

interface PlannedUpdate {
  slug: string;
  title: string;
  old_synopsis: string;
  new_synopsis: string;
}

interface SkippedItem {
  slug: string;
  title: string;
  old_synopsis: string;
  reason: string;
  candidate_notes?: string;
}

const DEFAULT_INPUT = "reports/synopsis-backups/p2-books-gemini-enriched.json";
const ALLOWLIST_PATH = "reports/synopsis-backups/p2-books-for-gemini.json";

const HTML_TAG_RE = /<[a-z/][^>]*>/i;
const HTML_ENTITY_RE = /&(?:amp|quot|lt|gt|nbsp|#\d+|#x[0-9a-f]+);/i;
const MARKDOWN_RE = /\*\*|(?:^|\s)#{1,6}\s|\*[^*\s][^*]*\*/;
const RAW_URL_RE = /https?:\/\//i;
const SPOILER_RE = /~!|!~|\|\|/;
const EXACT_BY_DUP_RE = /(?:^|\s)(by [^,;]{2,50})\s+\1(?=[.,;!\s]|$)/i;
const REPEATED_ROLE_RE =
  /(directed by|developed by|produced by|created by|published by)[^,;]{2,60}\1/i;
const TEMPLATE_STUB_RE =
  /^\d{4}\s+(?:novel|book|novella|play|poem|work|story|collection|essay|treatise)\s+by\b/i;

function parseArgs() {
  const args = process.argv.slice(2);
  const mode = args.includes("--apply") ? "--apply" : "--dry-run";
  const inputIdx = args.indexOf("--input");
  const input =
    inputIdx >= 0 && args[inputIdx + 1] ? args[inputIdx + 1] : DEFAULT_INPUT;
  return { mode, input };
}

function loadEnvKey(key: string): string {
  const fromEnv = process.env[key]?.trim();
  if (fromEnv) return fromEnv;
  const envLocalPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envLocalPath)) {
    throw new Error(`Missing .env.local file and ${key} environment variable.`);
  }
  const content = fs.readFileSync(envLocalPath, "utf-8");
  const match = content.match(new RegExp(`^${key}=(.*)$`, "m"));
  if (!match) throw new Error(`${key} is not set in .env.local.`);
  const raw = match[1].trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!raw) throw new Error(`${key} in .env.local is empty.`);
  return raw;
}

function redactErrorMessage(err: unknown): string {
  const pgErr = err as { code?: string; message?: string };
  const code = pgErr?.code ? `[code=${pgErr.code}] ` : "";
  const rawMsg =
    typeof pgErr?.message === "string" ? pgErr.message : "Unknown database error";
  return (
    code +
    rawMsg
      .replace(/postgres(?:ql)?:\/\/\S+/gi, "[REDACTED_URI]")
      .replace(/password\s*[=:]\s*\S+/gi, "password=[REDACTED]")
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[REDACTED_IP]")
  );
}

function escSql(val: string): string {
  return "'" + val.replace(/'/g, "''") + "'";
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function validateCandidate(
  oldSynopsis: string,
  candidate: GeminiCandidate | undefined
): { ok: true; text: string } | { ok: false; reason: string } {
  if (!candidate) return { ok: false, reason: "missing_from_gemini_output" };
  if (candidate.synopsis === null || candidate.synopsis === undefined) {
    return { ok: false, reason: "gemini_returned_null" };
  }
  if (typeof candidate.synopsis !== "string") {
    return { ok: false, reason: "invalid_type" };
  }

  const text = normalizeWhitespace(candidate.synopsis);
  if (text.length === 0) return { ok: false, reason: "empty_text" };
  if (text.length < 100) return { ok: false, reason: `too_short_${text.length}` };
  if (text.length > 600) return { ok: false, reason: `too_long_${text.length}` };
  if (text.length < oldSynopsis.length + 40) {
    return { ok: false, reason: "insufficient_improvement_over_existing" };
  }
  if (!/[.!?]$/.test(text)) return { ok: false, reason: "missing_terminal_punctuation" };
  if (/\.\.$/.test(text)) return { ok: false, reason: "double_period_ending" };
  if (HTML_TAG_RE.test(text)) return { ok: false, reason: "contains_html_tag" };
  if (HTML_ENTITY_RE.test(text)) return { ok: false, reason: "contains_html_entity" };
  if (MARKDOWN_RE.test(text)) return { ok: false, reason: "contains_markdown" };
  if (RAW_URL_RE.test(text)) return { ok: false, reason: "contains_raw_url" };
  if (SPOILER_RE.test(text)) return { ok: false, reason: "contains_spoiler_marker" };
  if (EXACT_BY_DUP_RE.test(text) || REPEATED_ROLE_RE.test(text)) {
    return { ok: false, reason: "contains_repeated_clause" };
  }
  if (TEMPLATE_STUB_RE.test(text)) {
    return { ok: false, reason: "looks_like_template_stub" };
  }
  if (/Released in \d{4} by/i.test(text)) {
    return { ok: false, reason: "contains_released_in_boilerplate" };
  }

  return { ok: true, text };
}

async function main() {
  const { mode, input } = parseArgs();

  if (!fs.existsSync(ALLOWLIST_PATH)) {
    throw new Error(`Allowlist not found: ${ALLOWLIST_PATH}`);
  }
  if (!fs.existsSync(input)) {
    throw new Error(`Gemini input JSON not found: ${input}`);
  }

  const allowlist = JSON.parse(fs.readFileSync(ALLOWLIST_PATH, "utf-8")) as AllowlistItem[];
  const allowSlugs = allowlist.map((a) => a.slug);
  const allowSet = new Set(allowSlugs);

  const rawCandidates = JSON.parse(fs.readFileSync(input, "utf-8")) as GeminiCandidate[];
  if (!Array.isArray(rawCandidates)) {
    throw new Error(`Expected JSON array in ${input}`);
  }

  const candidateBySlug = new Map<string, GeminiCandidate>();
  let rejectedUnknown = 0;
  let duplicateSlugs = 0;
  for (const item of rawCandidates) {
    if (!item || typeof item.slug !== "string") continue;
    if (!allowSet.has(item.slug)) {
      rejectedUnknown++;
      continue;
    }
    if (candidateBySlug.has(item.slug)) {
      duplicateSlugs++;
      continue;
    }
    candidateBySlug.set(item.slug, item);
  }

  const client = new Client({
    connectionString: loadEnvKey("DATABASE_URL"),
    ssl: { rejectUnauthorized: false },
    statement_timeout: 60_000,
    connectionTimeoutMillis: 15_000,
  });

  try {
    await client.connect();

    const liveRes = await client.query<LiveBookRow>(
      `SELECT w.slug, w.title, w.synopsis, w.updated_at::text AS updated_at
       FROM public.works w
       JOIN public.media_categories mc ON mc.id = w.category_id
       WHERE mc.slug = 'books'
         AND w.is_published = TRUE
         AND w.slug = ANY($1::text[])
       ORDER BY w.slug`,
      [allowSlugs]
    );

    const liveRows = liveRes.rows;
    const backupDir = path.join(process.cwd(), "reports/synopsis-backups");
    fs.mkdirSync(backupDir, { recursive: true });
    const beforePath = path.join(backupDir, "p2-books-gemini-before.json");
    if (!fs.existsSync(beforePath)) {
      fs.writeFileSync(
        beforePath,
        JSON.stringify(
          { captured_at: new Date().toISOString(), count: liveRows.length, rows: liveRows },
          null,
          2
        )
      );
      console.log(`[p2-books-gemini] saved immutable before-snapshot (${liveRows.length} rows)`);
    } else {
      console.log(`[p2-books-gemini] preserved existing immutable before-snapshot`);
    }

    const plannedUpdates: PlannedUpdate[] = [];
    const skipped: SkippedItem[] = [];

    for (const row of liveRows) {
      if (row.synopsis.length >= 90) {
        skipped.push({
          slug: row.slug,
          title: row.title,
          old_synopsis: row.synopsis,
          reason: "live_synopsis_already_rich_gte_90",
        });
        continue;
      }

      const cand = candidateBySlug.get(row.slug);
      const check = validateCandidate(row.synopsis, cand);
      if (!check.ok) {
        skipped.push({
          slug: row.slug,
          title: row.title,
          old_synopsis: row.synopsis,
          reason: check.reason,
          candidate_notes: cand?.notes,
        });
        continue;
      }

      plannedUpdates.push({
        slug: row.slug,
        title: row.title,
        old_synopsis: row.synopsis,
        new_synopsis: check.text,
      });
    }

    const skipByReason: Record<string, number> = {};
    for (const s of skipped) {
      skipByReason[s.reason] = (skipByReason[s.reason] ?? 0) + 1;
    }

    fs.writeFileSync(
      path.join(backupDir, "p2-books-gemini-still-unresolved.json"),
      JSON.stringify(skipped, null, 2)
    );

    fs.writeFileSync(
      path.join(backupDir, "p2-books-gemini-report.json"),
      JSON.stringify(
        {
          generated_at: new Date().toISOString(),
          mode,
          input,
          allowlist_count: allowlist.length,
          live_matched: liveRows.length,
          candidates_loaded: candidateBySlug.size,
          rejected_unknown: rejectedUnknown,
          duplicate_slugs: duplicateSlugs,
          planned_updates: plannedUpdates.length,
          skipped_count: skipped.length,
          skip_by_reason: skipByReason,
          updates: plannedUpdates,
          skipped,
        },
        null,
        2
      )
    );

    const sqlOutDir = path.join(process.cwd(), "scripts/ingest/output");
    fs.mkdirSync(sqlOutDir, { recursive: true });
    const sqlLines = [
      "-- KROMA Synopsis P2b Books Gemini Enrichment (Guarded, Reviewable Mirror)",
      `-- Planned updates: ${plannedUpdates.length} | Skipped/unresolved: ${skipped.length}`,
      "BEGIN;",
      ...plannedUpdates.map(
        (u) =>
          `UPDATE public.works SET synopsis = ${escSql(u.new_synopsis)}, updated_at = NOW() WHERE slug = ${escSql(u.slug)} AND synopsis = ${escSql(u.old_synopsis)};`
      ),
      "COMMIT;",
      "",
    ];
    fs.writeFileSync(
      path.join(sqlOutDir, "synopsis-p2-books-gemini-guarded.sql"),
      sqlLines.join("\n")
    );

    console.log(
      `[p2-books-gemini] allowlist=${allowlist.length} live=${liveRows.length} loaded=${candidateBySlug.size} rejected_unknown=${rejectedUnknown} dupes=${duplicateSlugs}`
    );
    console.log(
      `[p2-books-gemini] planned_updates=${plannedUpdates.length} skipped=${skipped.length} skip_by_reason=${JSON.stringify(skipByReason)}`
    );

    console.log("[p2-books-gemini] sample planned updates:");
    for (const sample of plannedUpdates.slice(0, 6)) {
      console.log(`  ${sample.slug}:`);
      console.log(`    BEFORE (${sample.old_synopsis.length}): ${sample.old_synopsis}`);
      console.log(`    AFTER  (${sample.new_synopsis.length}): ${sample.new_synopsis}`);
    }

    if (mode === "--dry-run") {
      console.log("[p2-books-gemini] DRY RUN complete — no DB writes executed.");
      return;
    }

    if (plannedUpdates.length === 0) {
      console.log("[p2-books-gemini] Nothing to update.");
      return;
    }

    const slugs = plannedUpdates.map((u) => u.slug);
    const oldSynopses = plannedUpdates.map((u) => u.old_synopsis);
    const newSynopses = plannedUpdates.map((u) => u.new_synopsis);

    await client.query("BEGIN;");
    let updatedCount = 0;
    try {
      const upd = await client.query(
        `UPDATE public.works AS w
         SET synopsis = u.new_synopsis, updated_at = NOW()
         FROM unnest($1::text[], $2::text[], $3::text[]) AS u(slug, old_synopsis, new_synopsis)
         WHERE w.slug = u.slug
           AND w.synopsis = u.old_synopsis`,
        [slugs, oldSynopses, newSynopses]
      );
      updatedCount = upd.rowCount ?? 0;
      if (updatedCount !== plannedUpdates.length) {
        throw new Error(
          `Expected bulk rowCount=${plannedUpdates.length}, got ${updatedCount} — rolling back`
        );
      }
      await client.query("COMMIT;");
    } catch (err) {
      try {
        await client.query("ROLLBACK;");
      } catch {
        // Ignore rollback errors
      }
      throw err;
    }

    const verifyRes = await client.query<LiveBookRow>(
      `SELECT w.slug, w.title, w.synopsis, w.updated_at::text AS updated_at
       FROM public.works w
       JOIN public.media_categories mc ON mc.id = w.category_id
       WHERE mc.slug = 'books'
         AND w.is_published = TRUE
         AND w.slug = ANY($1::text[])
       ORDER BY w.slug`,
      [allowSlugs]
    );

    const afterMap = new Map(verifyRes.rows.map((r) => [r.slug, r]));
    let verifiedUpdated = 0;
    let verifiedSkipped = 0;
    let mismatches = 0;

    for (const u of plannedUpdates) {
      const actual = afterMap.get(u.slug);
      if (!actual || actual.synopsis !== u.new_synopsis) mismatches++;
      else verifiedUpdated++;
    }
    for (const s of skipped) {
      const actual = afterMap.get(s.slug);
      if (!actual || actual.synopsis !== s.old_synopsis) mismatches++;
      else verifiedSkipped++;
    }

    fs.writeFileSync(
      path.join(backupDir, "p2-books-gemini-after-verification.json"),
      JSON.stringify(
        {
          verified_at: new Date().toISOString(),
          count: verifyRes.rows.length,
          updated_count: updatedCount,
          verified_updated: verifiedUpdated,
          verified_skipped: verifiedSkipped,
          mismatches,
          rows: verifyRes.rows,
        },
        null,
        2
      )
    );

    if (mismatches > 0) {
      throw new Error(`Post-apply verification found ${mismatches} mismatches`);
    }

    console.log(
      `[p2-books-gemini] APPLIED & COMMITTED: updated=${updatedCount}, verified_updated=${verifiedUpdated}, verified_skipped=${verifiedSkipped}, mismatches=0`
    );
  } catch (err) {
    console.error("P2_BOOKS_GEMINI_ERROR:", redactErrorMessage(err));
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
