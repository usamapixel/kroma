#!/usr/bin/env npx tsx
/**
 * KROMA Synopsis P3 Cleanup — Deterministic Music Redundant-Suffix Removal
 *
 * Targets the 722 published music works matching `Released in YYYY by ...`.
 * - Removes 699 verified redundant boilerplate suffixes:
 *     - 664 exact_year_and_artist (prefix retains exact year + normalized artist)
 *     - 29 verified_alias_or_typo (prefix retains year + primary artist; suffix
 *       repeats alias, fixes typo, or appends generic/inaccurate credit)
 *     - 6 diff_year_same_artist (prefix retains historical year + exact artist;
 *       suffix repeats artist with conflicting reissue/mismatched year)
 * - Explicitly preserves 23 rows where stripping would lose meaningful info
 *   (missing artist, missing year, missing both, or distinct composer credit).
 *
 * Safeguards:
 * - Reads DATABASE_URL from process.env or gitignored .env.local (never logged).
 * - Writes immutable before-snapshot to reports/synopsis-backups/p3-music-before.json.
 * - Uses guarded bulk unnest() UPDATE ... WHERE slug = ... AND synopsis = ...
 *   inside one BEGIN; ... COMMIT; transaction asserting exact rowCount === 699.
 * - Independently verifies all 722 snapshot rows after COMMIT.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/fix-synopsis-p3-music.ts --dry-run
 *   npx.cmd tsx scripts/ingest/fix-synopsis-p3-music.ts --apply
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

interface LiveMusicRow {
  id: string;
  slug: string;
  title: string;
  release_year: number | null;
  synopsis: string;
  updated_at: string;
}

type UpdateRule =
  | "exact_year_and_artist"
  | "verified_alias_or_typo"
  | "diff_year_same_artist";

type SkipReason =
  | "prefix_missing_year_and_artist"
  | "prefix_missing_artist"
  | "prefix_missing_year"
  | "distinct_composer_credit"
  | "unmatched_pattern";

interface PlannedUpdate {
  slug: string;
  title: string;
  rule: UpdateRule;
  old_synopsis: string;
  new_synopsis: string;
}

interface SkippedRow {
  slug: string;
  title: string;
  reason: SkipReason;
  synopsis: string;
}

const EXPECTED_TOTAL = 722;
const EXPECTED_UPDATES = 699;
const EXPECTED_SKIPPED = 23;

const SUFFIX_END_RE = /\s+Released in (\d{4}) by (.+?)\s*\(([^()]+)\)\.\s*$/;
const ANY_YEAR_RE = /\b(19\d{2}|20\d{2})\b/;
const RESIDUAL_SUFFIX_RE = /Released in \d{4} by/i;

const VERIFIED_ALIAS_OR_TYPO_SLUGS = new Set<string>([
  "a-seat-at-the-table",
  "afrocubism",
  "amor-prohibido",
  "andorra",
  "bachata-rosa",
  "bambi",
  "best-first-things",
  "best-second-session",
  "border-carnival",
  "breakfast-at-tiffany-s-music-from-the-motion-picture-score",
  "come-fly-with-me",
  "d-day",
  "dimension-dilemma",
  "dreaming-of-you",
  "fame",
  "greatest-hits-album",
  "guardians-of-the-galaxy-vol-2",
  "happier-than-ever",
  "hit-me-hard-and-soft",
  "lasers",
  "me-against-the-world",
  "our-love",
  "rocketman-music-from-the-motion-picture",
  "sincere",
  "supernatural-album",
  "swim",
  "that-s-showbiz-baby",
  "total-strife-forever",
  "wu-tang-forever",
]);

function loadEnvKey(key: string): string {
  const fromEnv = process.env[key]?.trim();
  if (fromEnv) return fromEnv;
  const envLocalPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envLocalPath)) {
    throw new Error(`Missing .env.local file and ${key} environment variable.`);
  }
  const content = fs.readFileSync(envLocalPath, "utf-8");
  const match = content.match(new RegExp(`^${key}=(.*)$`, "m"));
  if (!match) {
    throw new Error(`${key} is not set in .env.local.`);
  }
  const raw = match[1].trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!raw) {
    throw new Error(`${key} in .env.local is empty.`);
  }
  return raw;
}

function redactErrorMessage(err: unknown): string {
  const pgErr = err as { code?: string; message?: string };
  const code = pgErr?.code ? `[code=${pgErr.code}] ` : "";
  const rawMsg = typeof pgErr?.message === "string" ? pgErr.message : "Unknown database error";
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

function norm(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function classifyRow(row: LiveMusicRow): { update?: PlannedUpdate; skip?: SkippedRow } {
  const trimmed = (row.synopsis || "").trim();
  const match = trimmed.match(SUFFIX_END_RE);
  if (!match || match.index === undefined) {
    return {
      skip: {
        slug: row.slug,
        title: row.title,
        reason: "unmatched_pattern",
        synopsis: row.synopsis,
      },
    };
  }

  const prefix = trimmed.slice(0, match.index).trim();
  const year = match[1];
  const artist = match[2].trim();

  const hasExactYear = prefix.includes(year);
  const hasAnyYear = ANY_YEAR_RE.test(prefix);
  const hasArtist = artist.length > 0 && norm(prefix).includes(norm(artist));

  if (hasExactYear && hasArtist) {
    return {
      update: {
        slug: row.slug,
        title: row.title,
        rule: "exact_year_and_artist",
        old_synopsis: row.synopsis,
        new_synopsis: prefix,
      },
    };
  }

  if (hasAnyYear && hasArtist) {
    return {
      update: {
        slug: row.slug,
        title: row.title,
        rule: "diff_year_same_artist",
        old_synopsis: row.synopsis,
        new_synopsis: prefix,
      },
    };
  }

  if (hasAnyYear && VERIFIED_ALIAS_OR_TYPO_SLUGS.has(row.slug)) {
    return {
      update: {
        slug: row.slug,
        title: row.title,
        rule: "verified_alias_or_typo",
        old_synopsis: row.synopsis,
        new_synopsis: prefix,
      },
    };
  }

  if (!hasAnyYear && !hasArtist) {
    return {
      skip: {
        slug: row.slug,
        title: row.title,
        reason: "prefix_missing_year_and_artist",
        synopsis: row.synopsis,
      },
    };
  }

  if (!hasAnyYear) {
    return {
      skip: {
        slug: row.slug,
        title: row.title,
        reason: "prefix_missing_year",
        synopsis: row.synopsis,
      },
    };
  }

  if (row.slug === "amy") {
    return {
      skip: {
        slug: row.slug,
        title: row.title,
        reason: "distinct_composer_credit",
        synopsis: row.synopsis,
      },
    };
  }

  return {
    skip: {
      slug: row.slug,
      title: row.title,
      reason: "prefix_missing_artist",
      synopsis: row.synopsis,
    },
  };
}

function validatePlannedUpdate(u: PlannedUpdate): void {
  const next = u.new_synopsis.trim();
  if (next.length < 12) {
    throw new Error(`New synopsis too short (<12 chars) for ${u.slug}: ${JSON.stringify(next)}`);
  }
  if (next.length >= u.old_synopsis.length) {
    throw new Error(`New synopsis is not shorter than old for ${u.slug}`);
  }
  if (!/[.!?]$/.test(next)) {
    throw new Error(`New synopsis missing terminal punctuation for ${u.slug}: ${JSON.stringify(next)}`);
  }
  if (/\.\.$/.test(next)) {
    throw new Error(`New synopsis ends with double period for ${u.slug}: ${JSON.stringify(next)}`);
  }
  if (/[<>]|&\w+;|https?:\/\//i.test(next)) {
    throw new Error(`New synopsis contains HTML/entity/URL noise for ${u.slug}: ${JSON.stringify(next)}`);
  }
  if (RESIDUAL_SUFFIX_RE.test(next)) {
    throw new Error(`Residual Released-in suffix detected for ${u.slug}: ${JSON.stringify(next)}`);
  }
}

async function main() {
  const mode = process.argv[2] ?? "--dry-run";
  if (mode !== "--dry-run" && mode !== "--apply") {
    console.error("Usage: fix-synopsis-p3-music.ts <--dry-run | --apply>");
    process.exit(1);
  }

  const client = new Client({
    connectionString: loadEnvKey("DATABASE_URL"),
    ssl: { rejectUnauthorized: false },
    statement_timeout: 60_000,
    connectionTimeoutMillis: 15_000,
  });

  try {
    await client.connect();

    const res = await client.query<LiveMusicRow>(`
      SELECT
        w.id,
        w.slug,
        w.title,
        w.release_year,
        w.synopsis,
        w.updated_at::text AS updated_at
      FROM public.works w
      JOIN public.media_categories mc ON mc.id = w.category_id
      WHERE mc.slug = 'music'
        AND w.is_published = TRUE
        AND w.synopsis ~* 'Released in [0-9]{4} by'
      ORDER BY w.slug
    `);

    const liveRows = res.rows;
    if (liveRows.length !== EXPECTED_TOTAL) {
      throw new Error(
        `Unexpected live match count: matched=${liveRows.length} (expected ${EXPECTED_TOTAL})`
      );
    }

    const backupDir = path.join(process.cwd(), "reports/synopsis-backups");
    fs.mkdirSync(backupDir, { recursive: true });
    const beforePath = path.join(backupDir, "p3-music-before.json");
    if (!fs.existsSync(beforePath)) {
      fs.writeFileSync(
        beforePath,
        JSON.stringify(
          { captured_at: new Date().toISOString(), count: liveRows.length, rows: liveRows },
          null,
          2
        )
      );
      console.log(`[synopsis-p3-music] saved immutable before-snapshot (${liveRows.length} rows)`);
    } else {
      console.log(`[synopsis-p3-music] preserved existing immutable before-snapshot`);
    }

    const plannedUpdates: PlannedUpdate[] = [];
    const skipped: SkippedRow[] = [];

    for (const row of liveRows) {
      const outcome = classifyRow(row);
      if (outcome.update) {
        validatePlannedUpdate(outcome.update);
        plannedUpdates.push(outcome.update);
      } else if (outcome.skip) {
        skipped.push(outcome.skip);
      }
    }

    const byRule: Record<string, number> = {};
    for (const u of plannedUpdates) {
      byRule[u.rule] = (byRule[u.rule] ?? 0) + 1;
    }
    const skipByReason: Record<string, number> = {};
    for (const s of skipped) {
      skipByReason[s.reason] = (skipByReason[s.reason] ?? 0) + 1;
    }

    fs.writeFileSync(
      path.join(backupDir, "p3-music-report.json"),
      JSON.stringify(
        {
          generated_at: new Date().toISOString(),
          mode,
          matched: liveRows.length,
          planned_updates: plannedUpdates.length,
          skipped_count: skipped.length,
          by_rule: byRule,
          skip_by_reason: skipByReason,
          skipped,
          updates: plannedUpdates,
        },
        null,
        2
      )
    );

    const sqlOutDir = path.join(process.cwd(), "scripts/ingest/output");
    fs.mkdirSync(sqlOutDir, { recursive: true });
    const sqlLines = [
      "-- KROMA Synopsis P3 Music Cleanup (Guarded, Reviewable Mirror)",
      `-- Planned updates: ${plannedUpdates.length} | Preserved skips: ${skipped.length}`,
      "BEGIN;",
      ...plannedUpdates.map(
        (u) =>
          `UPDATE public.works SET synopsis = ${escSql(u.new_synopsis)}, updated_at = NOW() WHERE slug = ${escSql(u.slug)} AND synopsis = ${escSql(u.old_synopsis)};`
      ),
      "COMMIT;",
      "",
    ];
    fs.writeFileSync(
      path.join(sqlOutDir, "synopsis-p3-music-cleanup-guarded.sql"),
      sqlLines.join("\n")
    );

    console.log(
      `[synopsis-p3-music] matched=${liveRows.length} planned_updates=${plannedUpdates.length} skipped=${skipped.length}`
    );
    console.log(
      `[synopsis-p3-music] by_rule=${JSON.stringify(byRule)} skip_by_reason=${JSON.stringify(skipByReason)}`
    );

    if (plannedUpdates.length !== EXPECTED_UPDATES || skipped.length !== EXPECTED_SKIPPED) {
      throw new Error(
        `Count mismatch against verified P3 plan: planned=${plannedUpdates.length} (expected ${EXPECTED_UPDATES}), skipped=${skipped.length} (expected ${EXPECTED_SKIPPED})`
      );
    }

    const sampleSlugs = [
      "1",
      "30",
      "52nd-street",
      "happier-than-ever",
      "jaws-soundtrack",
      "layover",
      "border-carnival",
    ];
    console.log("[synopsis-p3-music] sample planned updates:");
    for (const sample of plannedUpdates.filter((u) => sampleSlugs.includes(u.slug))) {
      console.log(`  [${sample.rule}] ${sample.slug}:`);
      console.log(`    BEFORE: ${sample.old_synopsis}`);
      console.log(`    AFTER:  ${sample.new_synopsis}`);
    }

    if (mode === "--dry-run") {
      console.log("[synopsis-p3-music] DRY RUN complete — no DB writes executed.");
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
      if (updatedCount !== EXPECTED_UPDATES) {
        throw new Error(
          `Expected bulk rowCount=${EXPECTED_UPDATES}, got ${updatedCount} — rolling back`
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

    // Independent post-commit readback across all 722 snapshot slugs
    const verifyRes = await client.query<LiveMusicRow>(
      `SELECT w.id, w.slug, w.title, w.release_year, w.synopsis, w.updated_at::text AS updated_at
       FROM public.works w
       JOIN public.media_categories mc ON mc.id = w.category_id
       WHERE mc.slug = 'music'
         AND w.is_published = TRUE
         AND w.slug = ANY($1::text[])
       ORDER BY w.slug`,
      [liveRows.map((r) => r.slug)]
    );

    const bySlug = new Map<string, LiveMusicRow>();
    for (const r of verifyRes.rows) {
      bySlug.set(r.slug, r);
    }

    let verifiedUpdated = 0;
    let verifiedSkipped = 0;
    let mismatches = 0;
    let residuals = 0;

    for (const u of plannedUpdates) {
      const actual = bySlug.get(u.slug);
      if (!actual || actual.synopsis !== u.new_synopsis) {
        mismatches++;
      } else {
        verifiedUpdated++;
      }
      if (actual && RESIDUAL_SUFFIX_RE.test(actual.synopsis)) {
        residuals++;
      }
    }

    for (const s of skipped) {
      const actual = bySlug.get(s.slug);
      if (!actual || actual.synopsis !== s.synopsis) {
        mismatches++;
      } else {
        verifiedSkipped++;
      }
    }

    fs.writeFileSync(
      path.join(backupDir, "p3-music-after-verification.json"),
      JSON.stringify(
        {
          verified_at: new Date().toISOString(),
          count: verifyRes.rows.length,
          updated_count: updatedCount,
          verified_updated: verifiedUpdated,
          verified_skipped: verifiedSkipped,
          mismatches,
          residuals,
          rows: verifyRes.rows,
        },
        null,
        2
      )
    );

    if (mismatches > 0 || residuals > 0 || verifyRes.rows.length !== EXPECTED_TOTAL) {
      throw new Error(
        `Post-apply verification failed: rows=${verifyRes.rows.length}, mismatches=${mismatches}, residuals=${residuals}`
      );
    }

    console.log(
      `[synopsis-p3-music] APPLIED & COMMITTED: updated=${updatedCount}, verified_updated=${verifiedUpdated}, verified_skipped=${verifiedSkipped}, residuals=0`
    );
  } catch (err) {
    console.error("SYNOPSIS_P3_MUSIC_ERROR:", redactErrorMessage(err));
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
