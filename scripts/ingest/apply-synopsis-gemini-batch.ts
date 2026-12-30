#!/usr/bin/env npx tsx
/**
 * KROMA Synopsis Gemini Batch Applier — Strict Multi-Category Enricher
 *
 * Applies Gemini-researched plain-text synopses strictly scoped to an allowlist
 * JSON file (never touches unrelated works or existing synopses >= 90 chars).
 *
 * Safeguards:
 * - Reads DATABASE_URL from process.env or gitignored .env.local (never logged).
 * - Rejects unknown slugs outside --allowlist.
 * - Never overwrites any live synopsis >= 90 chars.
 * - Validates plain text (100–600 chars, +40 improvement, terminal punctuation,
 *   zero HTML/entities/Markdown/URLs/spoilers/repeated clauses/template stubs).
 * - Writes immutable --before-out snapshot (preserves existing snapshot on re-runs).
 * - Writes reviewable guarded SQL mirror (--sql-out), report (--report-out),
 *   and unresolved items (--unresolved-out).
 * - Applies inside one atomic BEGIN; ... COMMIT; bulk unnest() UPDATE asserting
 *   exact rowCount === plannedUpdates.length, followed by post-commit readback.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/apply-synopsis-gemini-batch.ts \
 *     --allowlist reports/synopsis-backups/p3b-nonmusic-for-gemini.json \
 *     --input reports/synopsis-backups/p3b-nonmusic-gemini-enriched.json \
 *     [--dry-run | --apply]
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

interface AllowlistItem {
  slug: string;
  category?: string;
  title: string;
  current_synopsis?: string;
}

interface GeminiCandidate {
  slug: string;
  synopsis: string | null;
  notes?: string;
}

interface LiveWorkRow {
  slug: string;
  category: string;
  title: string;
  synopsis: string;
  updated_at: string;
}

interface PlannedUpdate {
  slug: string;
  category: string;
  title: string;
  old_synopsis: string;
  new_synopsis: string;
}

interface SkippedItem {
  slug: string;
  category: string;
  title: string;
  old_synopsis: string;
  reason: string;
  candidate_notes?: string;
}

const HTML_TAG_RE = /<[a-z/][^>]*>/i;
const HTML_ENTITY_RE = /&(?:amp|quot|lt|gt|nbsp|#\d+|#x[0-9a-f]+);/i;
const MARKDOWN_RE = /\*\*|(?:^|\s)#{1,6}\s|\*[^*\s][^*]*\*/;
const RAW_URL_RE = /https?:\/\//i;
const SPOILER_RE = /~!|!~|\|\|/;
const EXACT_BY_DUP_RE = /(?:^|\s)(by [^,;]{2,50})\s+\1(?=[.,;!\s]|$)/i;
const REPEATED_ROLE_RE =
  /(directed by|developed by|produced by|created by|published by)[^,;]{2,60}\1/i;
const TEMPLATE_STUB_RE =
  /^\d{4}\s+(?:novel|book|novella|play|poem|work|story|collection|essay|treatise|film|video game|anime|manga|television series|comic|album|studio album|ep|soundtrack|compilation album|live album)\s+by\b/i;

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string, fallback: string) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  return {
    mode: args.includes("--apply") ? "--apply" : "--dry-run",
    allowMusic: args.includes("--allow-music"),
    allowlist: get("--allowlist", "reports/synopsis-backups/p3b-nonmusic-for-gemini.json"),
    input: get("--input", "reports/synopsis-backups/p3b-nonmusic-gemini-enriched.json"),
    beforeOut: get("--before-out", "reports/synopsis-backups/p3b-nonmusic-before.json"),
    reportOut: get("--report-out", "reports/synopsis-backups/p3b-nonmusic-report.json"),
    afterOut: get(
      "--after-out",
      "reports/synopsis-backups/p3b-nonmusic-after-verification.json"
    ),
    unresolvedOut: get(
      "--unresolved-out",
      "reports/synopsis-backups/p3b-nonmusic-still-unresolved.json"
    ),
    sqlOut: get("--sql-out", "scripts/ingest/output/synopsis-p3b-nonmusic-guarded.sql"),
  };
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
  const args = parseArgs();

  if (!fs.existsSync(args.allowlist)) {
    throw new Error(`Allowlist not found: ${args.allowlist}`);
  }
  if (!fs.existsSync(args.input)) {
    throw new Error(`Gemini input JSON not found: ${args.input}`);
  }

  const allowlist = JSON.parse(fs.readFileSync(args.allowlist, "utf-8")) as AllowlistItem[];
  const allowSlugs = allowlist.map((a) => a.slug);
  const allowSet = new Set(allowSlugs);

  const rawCandidates = JSON.parse(
    fs.readFileSync(args.input, "utf-8")
  ) as GeminiCandidate[];
  if (!Array.isArray(rawCandidates)) {
    throw new Error(`Expected JSON array in ${args.input}`);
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

    const catFilterSql = args.allowMusic
      ? "mc.slug = 'music'"
      : "mc.slug <> 'music'";

    const liveRes = await client.query<LiveWorkRow>(
      `SELECT w.slug, mc.slug AS category, w.title, w.synopsis, w.updated_at::text AS updated_at
       FROM public.works w
       JOIN public.media_categories mc ON mc.id = w.category_id
       WHERE w.is_published = TRUE
         AND ${catFilterSql}
         AND w.slug = ANY($1::text[])
       ORDER BY mc.slug, w.slug`,
      [allowSlugs]
    );

    const liveRows = liveRes.rows;
    fs.mkdirSync(path.dirname(args.beforeOut), { recursive: true });
    if (!fs.existsSync(args.beforeOut)) {
      fs.writeFileSync(
        args.beforeOut,
        JSON.stringify(
          { captured_at: new Date().toISOString(), count: liveRows.length, rows: liveRows },
          null,
          2
        )
      );
      console.log(`[gemini-batch] saved immutable before-snapshot (${liveRows.length} rows)`);
    } else {
      console.log(`[gemini-batch] preserved existing immutable before-snapshot`);
    }

    const plannedUpdates: PlannedUpdate[] = [];
    const skipped: SkippedItem[] = [];

    for (const row of liveRows) {
      const hasReleasedInBoilerplate =
        args.allowMusic && /Released in \d{4} by/i.test(row.synopsis);
      if (row.synopsis.length >= 90 && !hasReleasedInBoilerplate) {
        skipped.push({
          slug: row.slug,
          category: row.category,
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
          category: row.category,
          title: row.title,
          old_synopsis: row.synopsis,
          reason: check.reason,
          candidate_notes: cand?.notes,
        });
        continue;
      }

      plannedUpdates.push({
        slug: row.slug,
        category: row.category,
        title: row.title,
        old_synopsis: row.synopsis,
        new_synopsis: check.text,
      });
    }

    const byCategory: Record<string, number> = {};
    for (const u of plannedUpdates) {
      byCategory[u.category] = (byCategory[u.category] ?? 0) + 1;
    }
    const skipByReason: Record<string, number> = {};
    for (const s of skipped) {
      skipByReason[s.reason] = (skipByReason[s.reason] ?? 0) + 1;
    }

    fs.mkdirSync(path.dirname(args.unresolvedOut), { recursive: true });
    fs.writeFileSync(args.unresolvedOut, JSON.stringify(skipped, null, 2));

    fs.mkdirSync(path.dirname(args.reportOut), { recursive: true });
    fs.writeFileSync(
      args.reportOut,
      JSON.stringify(
        {
          generated_at: new Date().toISOString(),
          mode: args.mode,
          allowlist: args.allowlist,
          input: args.input,
          allowlist_count: allowlist.length,
          live_matched: liveRows.length,
          candidates_loaded: candidateBySlug.size,
          rejected_unknown: rejectedUnknown,
          duplicate_slugs: duplicateSlugs,
          planned_updates: plannedUpdates.length,
          by_category: byCategory,
          skipped_count: skipped.length,
          skip_by_reason: skipByReason,
          updates: plannedUpdates,
          skipped,
        },
        null,
        2
      )
    );

    fs.mkdirSync(path.dirname(args.sqlOut), { recursive: true });
    const sqlLines = [
      "-- KROMA Synopsis Gemini Multi-Category Enrichment (Guarded Mirror)",
      `-- Planned updates: ${plannedUpdates.length} | Skipped/unresolved: ${skipped.length}`,
      "BEGIN;",
      ...plannedUpdates.map(
        (u) =>
          `UPDATE public.works SET synopsis = ${escSql(u.new_synopsis)}, updated_at = NOW() WHERE slug = ${escSql(u.slug)} AND synopsis = ${escSql(u.old_synopsis)};`
      ),
      "COMMIT;",
      "",
    ];
    fs.writeFileSync(args.sqlOut, sqlLines.join("\n"));

    console.log(
      `[gemini-batch] allowlist=${allowlist.length} live=${liveRows.length} loaded=${candidateBySlug.size} rejected_unknown=${rejectedUnknown} dupes=${duplicateSlugs}`
    );
    console.log(
      `[gemini-batch] planned_updates=${plannedUpdates.length} by_category=${JSON.stringify(byCategory)} skipped=${skipped.length} skip_by_reason=${JSON.stringify(skipByReason)}`
    );

    // Show 1 sample per category
    const shownCats = new Set<string>();
    for (const sample of plannedUpdates) {
      if (shownCats.has(sample.category)) continue;
      shownCats.add(sample.category);
      console.log(`  [${sample.category}] ${sample.slug}:`);
      console.log(`    BEFORE (${sample.old_synopsis.length}): ${sample.old_synopsis}`);
      console.log(`    AFTER  (${sample.new_synopsis.length}): ${sample.new_synopsis}`);
    }

    if (args.mode === "--dry-run") {
      console.log("[gemini-batch] DRY RUN complete — no DB writes executed.");
      return;
    }

    if (plannedUpdates.length === 0) {
      console.log("[gemini-batch] Nothing to update.");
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

    const verifyRes = await client.query<LiveWorkRow>(
      `SELECT w.slug, mc.slug AS category, w.title, w.synopsis, w.updated_at::text AS updated_at
       FROM public.works w
       JOIN public.media_categories mc ON mc.id = w.category_id
       WHERE w.is_published = TRUE
         AND ${catFilterSql}
         AND w.slug = ANY($1::text[])
       ORDER BY mc.slug, w.slug`,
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

    fs.mkdirSync(path.dirname(args.afterOut), { recursive: true });
    fs.writeFileSync(
      args.afterOut,
      JSON.stringify(
        {
          verified_at: new Date().toISOString(),
          count: verifyRes.rows.length,
          updated_count: updatedCount,
          verified_updated: verifiedUpdated,
          verified_skipped: verifiedSkipped,
          mismatches,
          by_category: byCategory,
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
      `[gemini-batch] APPLIED & COMMITTED: updated=${updatedCount}, verified_updated=${verifiedUpdated}, verified_skipped=${verifiedSkipped}, mismatches=0`
    );
  } catch (err) {
    console.error("GEMINI_BATCH_ERROR:", redactErrorMessage(err));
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
