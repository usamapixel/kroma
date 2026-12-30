#!/usr/bin/env npx tsx
/**
 * KROMA Synopsis P0 Cleanup — Deterministic Repeated-Clause Fixes
 *
 * Strictly targeted at the 170 verified P0 rows:
 * - Fixes 160 safe & unambiguous duplicates (145 exact "by X by X",
 *   2 exact "produced by X produced by X", 13 verified same-entity
 *   subset / diacritic / corporate-suffix / transliteration duplicates).
 * - Explicitly skips & defers 10 distinct-entity / conflicting-credit rows to P1.
 *
 * Safeguards:
 * - Reads DATABASE_URL from process.env or gitignored .env.local (never logged).
 * - Writes before-snapshot JSON before any mutation.
 * - Uses parameterized UPDATE ... WHERE slug = $2 AND synopsis = $3 inside
 *   a single BEGIN; ... COMMIT; transaction asserting rowCount === 1 per row
 *   and total updated === 160.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/fix-synopsis-p0.ts --dry-run
 *   npx.cmd tsx scripts/ingest/fix-synopsis-p0.ts --apply
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

interface LiveP0Row {
  id: string;
  category: string;
  slug: string;
  title: string;
  synopsis: string;
  updated_at: string;
}

interface PlannedUpdate {
  category: string;
  slug: string;
  title: string;
  rule: "exact_by_dup" | "exact_role_dup" | "verified_same_entity";
  old_synopsis: string;
  new_synopsis: string;
}

interface SkippedRow {
  category: string;
  slug: string;
  title: string;
  synopsis: string;
  reason: string;
}

const EXACT_SAME_ENTITY_MAP: Record<string, { expected: string; replacement: string; note: string }> = {
  "avengers-endgame-film": {
    expected: "2019 film directed by Anthony and Joe Russo directed by Anthony Russo.",
    replacement: "2019 film directed by Anthony and Joe Russo.",
    note: "subset director duplicate (Anthony Russo already in Anthony and Joe Russo)",
  },
  "captain-america-civil-war": {
    expected: "2016 film directed by Anthony and Joe Russo directed by Anthony Russo.",
    replacement: "2016 film directed by Anthony and Joe Russo.",
    note: "subset director duplicate (Anthony Russo already in Anthony and Joe Russo)",
  },
  chinatown: {
    expected: "1974 film directed by Roman Polański directed by Roman Polanski.",
    replacement: "1974 film directed by Roman Polański.",
    note: "diacritic duplicate (Roman Polański / Polanski)",
  },
  "the-impossible": {
    expected: "2012 film directed by Juan Antonio Bayona directed by J. A. Bayona.",
    replacement: "2012 film directed by Juan Antonio Bayona.",
    note: "abbreviated name duplicate (Juan Antonio Bayona / J. A. Bayona)",
  },
  "the-secret-in-their-eyes": {
    expected: "2009 film directed by Juan José Campanella directed by Juan J. Campanella.",
    replacement: "2009 film directed by Juan José Campanella.",
    note: "abbreviated middle-name duplicate",
  },
  thunderbirds: {
    expected: "British television series created by Gerry and Sylvia Anderson (1965–1966) created by Gerry Anderson.",
    replacement: "British television series created by Gerry and Sylvia Anderson (1965–1966).",
    note: "subset creator duplicate (Gerry Anderson already in Gerry and Sylvia Anderson)",
  },
  "guardians-of-the-galaxy": {
    expected: "2021 action-adventure video game developed by Eidos-Montréal developed by Eidos Montreal.",
    replacement: "2021 action-adventure video game developed by Eidos-Montréal.",
    note: "diacritic/hyphen duplicate",
  },
  "minecraft-dungeons": {
    expected: "2020 video game developed by Mojang and Double Eleven developed by Mojang Studios.",
    replacement: "2020 video game developed by Mojang and Double Eleven.",
    note: "subset/corporate suffix duplicate (Mojang / Mojang Studios)",
  },
  palworld: {
    expected: "2026 video game developed by Pocket Pair developed by Pocketpair.",
    replacement: "2026 video game developed by Pocket Pair.",
    note: "spacing duplicate (Pocket Pair / Pocketpair)",
  },
  "sea-of-thieves": {
    expected: "2018 video game developed by Rare developed by Rare Ltd..",
    replacement: "2018 video game developed by Rare.",
    note: "corporate suffix & double-period duplicate",
  },
  "super-bomberman-r": {
    expected:
      "action-maze game developed by Konami and HexaDrive for the Nintendo Switch console developed by Konami Digital Entertainment.",
    replacement: "action-maze game developed by Konami and HexaDrive for the Nintendo Switch console.",
    note: "subset/corporate suffix duplicate (Konami / Konami Digital Entertainment)",
  },
  "tales-of-berseria": {
    expected: "2016 video game developed by Bandai Namco developed by Bandai Namco Entertainment.",
    replacement: "2016 video game developed by Bandai Namco.",
    note: "corporate suffix duplicate",
  },
  "one-day-in-the-life-of-ivan-denisovich": {
    expected: "1962 novel by Alexander Solzhenitsyn by Aleksandr Solzhenitsyn.",
    replacement: "1962 novel by Alexander Solzhenitsyn.",
    note: "transliteration duplicate (Alexander / Aleksandr Solzhenitsyn)",
  },
  doraemon: {
    expected: "Japanese manga series by Fujiko F. Fujio by Fujiko F. Fujio.",
    replacement: "Japanese manga series by Fujiko F. Fujio.",
    note: "exact duplicate missed by [^.,;] regex due to middle initial period (F.)",
  },
};

const SKIPPED_DEFERRED_TO_P1: Record<string, string> = {
  "fairy-tail-the-movie-dragon-cry": "Distinct entities (A-1 Pictures vs Kodansha) — defer to P1 AniList",
  "fairy-tail-the-movie-phoenix-priestess": "Distinct entities (A-1 Pictures vs Shochiku) — defer to P1 AniList",
  "a-minecraft-movie": "Conflicting director credits (Jared Hess vs Peter Sollett) — defer to P1 TMDB",
  "venom-the-last-dance": "Conflicting director credits (Lin Ziola vs Kelly Marcel) — defer to P1 TMDB",
  "beneath-a-steel-sky": "Distinct entities (Virgin Interactive Entertainment vs Revolution Software) — defer to P1 Steam",
  "knights-of-honor": "Rebranded/distinct studio names (Bulgarian Black Sea Studios vs Creative Assembly Sofia) — defer to P1 Steam",
  "need-for-speed-heat": "Distinct/rebranded studio names (Ghost Games vs EA Gothenburg) — defer to P1 Steam",
  "quake-4": "Co-developers / distinct studios (id Software vs Raven Software) — defer to P1 Steam",
  ristar: "Distinct entities (Sega vs Sonic Team) — defer to P1 Steam",
  "team-sonic-racing": "Distinct entities (Sega vs Sumo Digital) — defer to P1 Steam",
};

const EXACT_BY_DUP_RE = /(?:^|\s)(by [^.,;]{2,40})\s+\1(?=[.,;!\s]|$)/iu;
const EXACT_ROLE_DUP_RE =
  /(?:^|\s)((?:directed|developed|produced|created|published) by [^.,;]{2,50})\s+\1(?=[.,;!\s]|$)/iu;
const RESIDUAL_REPEAT_RE =
  /(?:(by [^.,;]{2,40})\s+\1|(directed by|developed by|produced by|created by|published by)[^.,;]{2,60}\2)/iu;

const EXPECTED_UPDATES = 161;
const EXPECTED_SKIPPED = 10;

function loadDatabaseUrl(): string {
  const fromEnv = process.env.DATABASE_URL?.trim();
  if (fromEnv) return fromEnv;

  const envLocalPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envLocalPath)) {
    throw new Error("Missing .env.local file and DATABASE_URL environment variable.");
  }
  const content = fs.readFileSync(envLocalPath, "utf-8");
  const match = content.match(/^DATABASE_URL=(.*)$/m);
  if (!match) throw new Error("DATABASE_URL is not set in .env.local.");
  const raw = match[1].trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!raw) throw new Error("DATABASE_URL in .env.local is empty.");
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

function computeCorrection(row: LiveP0Row): { update?: PlannedUpdate; skip?: SkippedRow } {
  const exactOverride = EXACT_SAME_ENTITY_MAP[row.slug];
  if (exactOverride) {
    if (row.synopsis !== exactOverride.expected) {
      return {
        skip: {
          category: row.category,
          slug: row.slug,
          title: row.title,
          synopsis: row.synopsis,
          reason: "Exact expected synopsis changed since inspection; skipping for safety",
        },
      };
    }
    return {
      update: {
        category: row.category,
        slug: row.slug,
        title: row.title,
        rule: "verified_same_entity",
        old_synopsis: row.synopsis,
        new_synopsis: exactOverride.replacement,
      },
    };
  }

  const deferReason = SKIPPED_DEFERRED_TO_P1[row.slug];
  if (deferReason) {
    return {
      skip: {
        category: row.category,
        slug: row.slug,
        title: row.title,
        synopsis: row.synopsis,
        reason: deferReason,
      },
    };
  }

  const roleMatch = row.synopsis.match(EXACT_ROLE_DUP_RE);
  if (roleMatch) {
    const phrase = roleMatch[1];
    const next = row.synopsis.replace(
      new RegExp(`(${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\s+\\1(?=[.,;!\\s]|$)`, "iu"),
      "$1"
    );
    if (next !== row.synopsis && next.trim().length > 0) {
      return {
        update: {
          category: row.category,
          slug: row.slug,
          title: row.title,
          rule: "exact_role_dup",
          old_synopsis: row.synopsis,
          new_synopsis: next,
        },
      };
    }
  }

  const byMatch = row.synopsis.match(EXACT_BY_DUP_RE);
  if (byMatch) {
    const phrase = byMatch[1];
    const next = row.synopsis.replace(
      new RegExp(`(${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\s+\\1(?=[.,;!\\s]|$)`, "iu"),
      "$1"
    );
    if (next !== row.synopsis && next.trim().length > 0) {
      return {
        update: {
          category: row.category,
          slug: row.slug,
          title: row.title,
          rule: "exact_by_dup",
          old_synopsis: row.synopsis,
          new_synopsis: next,
        },
      };
    }
  }

  return {
    skip: {
      category: row.category,
      slug: row.slug,
      title: row.title,
      synopsis: row.synopsis,
      reason: "Unmatched pattern — manual review required",
    },
  };
}

async function main() {
  const mode = process.argv[2] ?? "--dry-run";
  if (mode !== "--dry-run" && mode !== "--apply") {
    console.error("Usage: fix-synopsis-p0.ts <--dry-run | --apply>");
    process.exit(1);
  }

  const client = new Client({
    connectionString: loadDatabaseUrl(),
    ssl: { rejectUnauthorized: false },
    statement_timeout: 60_000,
    connectionTimeoutMillis: 15_000,
  });

  try {
    await client.connect();

    const res = await client.query<LiveP0Row>(`
      SELECT
        w.id,
        mc.slug AS category,
        w.slug,
        w.title,
        w.synopsis,
        w.updated_at::text AS updated_at
      FROM public.works w
      JOIN public.media_categories mc ON mc.id = w.category_id
      WHERE w.is_published = TRUE
        AND (
          w.synopsis ~* '(by [^,;]{2,50})[[:space:]]+\\1'
          OR w.synopsis ~* '(directed by|developed by|produced by|created by|published by)[^,;]{2,60}\\1'
          OR w.slug = 'one-day-in-the-life-of-ivan-denisovich'
        )
      ORDER BY mc.slug, w.slug
    `);

    const liveRows = res.rows;
    const backupDir = path.join(process.cwd(), "reports/synopsis-backups");
    fs.mkdirSync(backupDir, { recursive: true });
    fs.writeFileSync(
      path.join(backupDir, "p0-before-snapshot.json"),
      JSON.stringify({ captured_at: new Date().toISOString(), count: liveRows.length, rows: liveRows }, null, 2)
    );

    const plannedUpdates: PlannedUpdate[] = [];
    const skipped: SkippedRow[] = [];

    for (const row of liveRows) {
      const outcome = computeCorrection(row);
      if (outcome.update) {
        const u = outcome.update;
        if (u.new_synopsis.trim().length === 0 || u.new_synopsis.length >= u.old_synopsis.length) {
          throw new Error(`Invalid correction length for ${u.slug}`);
        }
        if (RESIDUAL_REPEAT_RE.test(u.new_synopsis)) {
          throw new Error(`Residual repeated clause detected after fix for ${u.slug}: ${u.new_synopsis}`);
        }
        plannedUpdates.push(u);
      } else if (outcome.skip) {
        skipped.push(outcome.skip);
      }
    }

    const byRule: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    for (const u of plannedUpdates) {
      byRule[u.rule] = (byRule[u.rule] ?? 0) + 1;
      byCategory[u.category] = (byCategory[u.category] ?? 0) + 1;
    }

    fs.writeFileSync(
      path.join(backupDir, "p0-plan-report.json"),
      JSON.stringify(
        {
          generated_at: new Date().toISOString(),
          live_matched: liveRows.length,
          planned_updates: plannedUpdates.length,
          skipped_count: skipped.length,
          by_rule: byRule,
          by_category: byCategory,
          skipped,
          updates: plannedUpdates,
        },
        null,
        2
      )
    );

    // Emit reviewable guarded SQL mirror (not committed; lives under gitignored scripts/ingest/output/)
    const sqlOutDir = path.join(process.cwd(), "scripts/ingest/output");
    fs.mkdirSync(sqlOutDir, { recursive: true });
    const sqlLines = [
      "-- KROMA Synopsis P0 Cleanup (Guarded, Reviewable Mirror)",
      `-- Planned updates: ${plannedUpdates.length} | Skipped/deferred to P1: ${skipped.length}`,
      "BEGIN;",
      ...plannedUpdates.map(
        (u) =>
          `UPDATE public.works SET synopsis = ${escSql(u.new_synopsis)}, updated_at = NOW() WHERE slug = ${escSql(u.slug)} AND synopsis = ${escSql(u.old_synopsis)};`
      ),
      "COMMIT;",
      "",
    ];
    fs.writeFileSync(path.join(sqlOutDir, "synopsis-p0-cleanup-guarded.sql"), sqlLines.join("\n"));

    console.log(
      `[synopsis-p0] matched=${liveRows.length} planned_updates=${plannedUpdates.length} skipped=${skipped.length}`
    );
    console.log(`[synopsis-p0] by_rule=${JSON.stringify(byRule)} by_category=${JSON.stringify(byCategory)}`);

    if (plannedUpdates.length !== EXPECTED_UPDATES || skipped.length !== EXPECTED_SKIPPED) {
      throw new Error(
        `Count mismatch against verified P0 plan: planned=${plannedUpdates.length} (expected ${EXPECTED_UPDATES}), skipped=${skipped.length} (expected ${EXPECTED_SKIPPED})`
      );
    }

    if (mode === "--dry-run") {
      console.log("[synopsis-p0] DRY RUN complete — no DB writes executed.");
      for (const sample of plannedUpdates.filter((u) =>
        [
          "doraemon",
          "hirayasumi",
          "garfield",
          "my-oni-girl",
          "avengers-endgame-film",
          "thunderbirds",
          "sea-of-thieves",
          "one-day-in-the-life-of-ivan-denisovich",
        ].includes(u.slug)
      )) {
        console.log(`  [${sample.category}] ${sample.slug}:`);
        console.log(`    BEFORE: ${sample.old_synopsis}`);
        console.log(`    AFTER:  ${sample.new_synopsis}`);
      }
      return;
    }

    // --apply: single atomic transaction with per-row rowCount === 1 assertions
    await client.query("BEGIN;");
    let updatedTotal = 0;
    try {
      for (const u of plannedUpdates) {
        const upd = await client.query(
          `UPDATE public.works
           SET synopsis = $1, updated_at = NOW()
           WHERE slug = $2 AND synopsis = $3`,
          [u.new_synopsis, u.slug, u.old_synopsis]
        );
        if (upd.rowCount !== 1) {
          throw new Error(`Expected rowCount=1 for ${u.slug}, got ${upd.rowCount ?? 0}`);
        }
        updatedTotal++;
      }
      if (updatedTotal !== EXPECTED_UPDATES) {
        throw new Error(`Expected total updated=${EXPECTED_UPDATES}, got ${updatedTotal}`);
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

    // Post-apply read verification
    const verifyRes = await client.query<LiveP0Row>(
      `SELECT w.id, mc.slug AS category, w.slug, w.title, w.synopsis, w.updated_at::text AS updated_at
       FROM public.works w
       JOIN public.media_categories mc ON mc.id = w.category_id
       WHERE w.slug = ANY($1::text[])
       ORDER BY mc.slug, w.slug`,
      [plannedUpdates.map((u) => u.slug)]
    );
    fs.writeFileSync(
      path.join(backupDir, "p0-after-verification.json"),
      JSON.stringify({ verified_at: new Date().toISOString(), count: verifyRes.rows.length, rows: verifyRes.rows }, null, 2)
    );

    const residuals = verifyRes.rows.filter((r) => RESIDUAL_REPEAT_RE.test(r.synopsis));
    if (residuals.length > 0) {
      throw new Error(`Post-apply verification found ${residuals.length} residual repeated clauses!`);
    }

    console.log(`[synopsis-p0] APPLIED & COMMITTED: updated=${updatedTotal}, verified=${verifyRes.rows.length}, residuals=0`);
  } catch (err) {
    console.error("SYNOPSIS_P0_ERROR:", redactErrorMessage(err));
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
