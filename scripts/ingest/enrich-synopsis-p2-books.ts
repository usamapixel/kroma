#!/usr/bin/env npx tsx
/**
 * KROMA Synopsis P2 Enrichment — Official Open Library Work Descriptions
 *
 * Targets published books with short (<60 chars) or year-template (<90 chars)
 * synopses that have an Open Library Work ID (OL...W).
 * - Preserves all rich existing descriptions (never touches >= 90 chars).
 * - Never invents descriptions: every book lacking a reliable official
 *   Open Library description is exported to reports/synopsis-backups/p2-books-for-gemini.json.
 * - Saves immutable before-snapshot to reports/synopsis-backups/p2-books-before.json.
 * - Caches fetched Open Library responses to reports/synopsis-backups/p2-openlibrary-cache.json.
 * - Applies updates in one atomic BEGIN; ... COMMIT; bulk unnest() transaction
 *   verifying exact rowCount === updates.length.
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/enrich-synopsis-p2-books.ts --dry-run
 *   npx.cmd tsx scripts/ingest/enrich-synopsis-p2-books.ts --apply
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

const UA = "Mozilla/5.0 (compatible; KROMA-Books-Synopsis-Enricher/1.0)";
const CONCURRENCY = 6;

const BIBLIO_NOISE_RE =
  /^(isbn|issn|oclc|lccn|first published|reprinted|copyright|table of contents|contents:|bibliography|includes bibliographical|contains:|vol\.\s*\d|also contained in:|preceded by:|followed by:)/i;
const PLACEHOLDER_RE = /^(tbd|n\/a|none|no description|coming soon|to be announced)\.?$/i;

interface BookTargetRow {
  slug: string;
  title: string;
  synopsis: string;
  release_year: number | null;
  author: string | null;
  openlibrary_work_id: string;
  wikidata_qid: string | null;
}

interface PlannedUpdate {
  slug: string;
  title: string;
  old_synopsis: string;
  new_synopsis: string;
  openlibrary_work_id: string;
}

interface GeminiBookItem {
  slug: string;
  title: string;
  author: string | null;
  release_year: number | null;
  openlibrary_work_id: string;
  wikidata_qid: string | null;
  current_synopsis: string;
  skip_reason: string;
}

interface CacheEntry {
  status: "ok" | "missing" | "invalid";
  text?: string;
  reason?: string;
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
    .replace(
      /&(?:amp|quot|#0?39|apos|lt|gt|nbsp|mdash|ndash|rsquo|lsquo|rdquo|ldquo|hellip);/gi,
      (m) => named[m.toLowerCase()] ?? m
    )
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    });
}

function sanitizeOpenLibraryDescription(
  raw: unknown
): { ok: true; text: string } | { ok: false; reason: string } {
  const rawStr =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object" && typeof (raw as { value?: unknown }).value === "string"
        ? (raw as { value: string }).value
        : "";
  if (!rawStr.trim()) return { ok: false, reason: "no_description" };

  let s = rawStr;
  // Cut trailing reference blocks / Wikipedia footers / horizontal rules
  s = s.replace(/\r\n/g, "\n");
  s = s.replace(/\n\s*[-=]{3,}[\s\S]*$/m, "");
  s = s.replace(/^\s*\[\d+\]:\s*https?:\/\/.*$/gm, "");
  s = s.replace(/\s*\((?:Source|From Wikipedia|From the Back Cover|Back cover)[^)]*\)\s*$/gim, "");
  s = s.replace(/\s*--\s*(?:From|Source:|Book jacket|Provided by|Jacket|Publisher|Amazon|Wikipedia)[\s\S]*$/i, "");
  // Remove leading "From the Back Cover:" / "Publisher's description:" labels
  s = s.replace(/^\s*(?:From the Back Cover|Back cover|Publisher'?s? (?:description|summary)|Book description|Description)\s*[:—-]\s*/i, "");
  // Remove markdown links [label](url) -> label and inline ref markers [1]
  s = s.replace(/\[([^\]]+)\]\((?:https?:\/\/[^)]+)\)/g, "$1");
  s = s.replace(/\[\d+\]/g, "");
  s = s.replace(/_{2,}|\*{2,}|`/g, "");
  // Strip HTML tags & decode entities
  s = s.replace(/<\s*(?:br|p|\/p|div|\/div|li|\/li)\b[^>]*>/gi, " ");
  s = s.replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  s = s.replace(/<\s*(?:br|i|b|em|strong|p|\/[a-z]+)\b[^>]*>/gi, " ");
  // Cut trailing "Also contained in:" / "Preceded by:" / "Followed by:" sections
  s = s.replace(/\s*(?:Also contained in|Included in|Preceded by|Followed by|See also|Contains):[\s\S]*$/i, "");
  // Collapse whitespace
  s = s.replace(/\s+/g, " ").trim();

  if (s.length < 60) return { ok: false, reason: "too_short_after_clean" };
  if (PLACEHOLDER_RE.test(s)) return { ok: false, reason: "placeholder_text" };
  if (BIBLIO_NOISE_RE.test(s)) return { ok: false, reason: "bibliographic_noise" };
  if (/https?:\/\//i.test(s)) return { ok: false, reason: "contains_raw_url" };
  if (/<\/?(?:a|b|i|br|div|span|p|em|strong|img|h[1-6]|ul|ol|li)\b[^>]*>/i.test(s)) {
    return { ok: false, reason: "residual_html" };
  }

  const latinChars = (s.match(/[A-Za-z]/g) ?? []).length;
  if (latinChars < s.length * 0.5) return { ok: false, reason: "non_english_or_non_latin" };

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
  return { ok: true, text: s };
}

async function fetchOpenLibraryDescription(olid: string): Promise<CacheEntry> {
  const url = `https://openlibrary.org/works/${encodeURIComponent(olid)}.json`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 429 || res.status >= 500) {
        await sleep(1200 * (attempt + 1));
        continue;
      }
      if (!res.ok) return { status: "missing", reason: `http_${res.status}` };
      const data = (await res.json()) as { description?: unknown };
      if (!data?.description) return { status: "missing", reason: "no_description_field" };
      const cleaned = sanitizeOpenLibraryDescription(data.description);
      if (!cleaned.ok) return { status: "invalid", reason: cleaned.reason };
      return { status: "ok", text: cleaned.text };
    } catch {
      if (attempt < 2) await sleep(800 * (attempt + 1));
    }
  }
  return { status: "missing", reason: "timeout_or_network_error" };
}

async function main() {
  const apply = process.argv.includes("--apply");
  const dbUrl = loadEnvKey("DATABASE_URL");
  if (!dbUrl) throw new Error("DATABASE_URL is not set in .env.local.");

  const client = new Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
    statement_timeout: 120_000,
    connectionTimeoutMillis: 15_000,
  });

  try {
    await client.connect();

    const targetRes = await client.query<BookTargetRow>(`
      SELECT
        w.slug,
        w.title,
        w.synopsis,
        w.release_year,
        (SELECT c.name FROM public.work_creators wc JOIN public.creators c ON c.id = wc.creator_id WHERE wc.work_id = w.id ORDER BY wc.is_primary DESC, wc.billing_order ASC LIMIT 1) AS author,
        (SELECT ei.external_id FROM public.external_identifiers ei WHERE ei.work_id = w.id AND ei.provider = 'openlibrary' LIMIT 1) AS openlibrary_work_id,
        (SELECT ei.external_id FROM public.external_identifiers ei WHERE ei.work_id = w.id AND ei.provider = 'wikidata' LIMIT 1) AS wikidata_qid
      FROM public.works w
      JOIN public.media_categories mc ON mc.id = w.category_id
      WHERE w.is_published = TRUE
        AND mc.slug = 'books'
        AND (
          char_length(btrim(COALESCE(w.synopsis, ''))) < 60
          OR (w.synopsis ~* '^[0-9]{4}[[:space:]]+(novel|book|novella|short story|collection|play|poem|memoir|biography|essay|treatise|work)' AND char_length(btrim(w.synopsis)) < 90)
        )
      ORDER BY w.slug
    `);

    const rows = targetRes.rows;
    const backupDir = path.join(process.cwd(), "reports/synopsis-backups");
    fs.mkdirSync(backupDir, { recursive: true });
    const beforePath = path.join(backupDir, "p2-books-before.json");
    if (!fs.existsSync(beforePath)) {
      fs.writeFileSync(
        beforePath,
        JSON.stringify({ captured_at: new Date().toISOString(), count: rows.length, rows }, null, 2)
      );
    }

    const cachePath = path.join(backupDir, "p2-openlibrary-cache.json");
    let cache: Record<string, CacheEntry> = {};
    if (fs.existsSync(cachePath)) {
      try {
        cache = JSON.parse(fs.readFileSync(cachePath, "utf-8")) as Record<string, CacheEntry>;
      } catch {
        cache = {};
      }
    }

    const pending = rows.filter((r) => r.openlibrary_work_id && !(r.openlibrary_work_id in cache));
    console.log(
      `[p2-books] Loaded ${rows.length} target books (cached=${rows.length - pending.length}, pending=${pending.length})`
    );

    let cursor = 0;
    let processed = 0;
    const saveCache = () => fs.writeFileSync(cachePath, JSON.stringify(cache));

    async function worker() {
      while (cursor < pending.length) {
        const row = pending[cursor++];
        cache[row.openlibrary_work_id] = await fetchOpenLibraryDescription(row.openlibrary_work_id);
        processed++;
        if (processed % 100 === 0 || processed === pending.length) {
          saveCache();
          const okTotal = rows.filter((r) => cache[r.openlibrary_work_id]?.status === "ok").length;
          console.log(`[p2-books] Open Library progress ${processed}/${pending.length} (ok_total=${okTotal})`);
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pending.length) }, () => worker()));
    saveCache();

    const updates: PlannedUpdate[] = [];
    const forGemini: GeminiBookItem[] = [];
    const reasonCounts: Record<string, number> = {};

    for (const row of rows) {
      const entry = cache[row.openlibrary_work_id];
      if (!entry || entry.status !== "ok" || !entry.text) {
        const reason = entry?.reason ?? "missing_openlibrary_id";
        reasonCounts[reason] = (reasonCounts[reason] ?? 0) + 1;
        forGemini.push({
          slug: row.slug,
          title: row.title,
          author: row.author,
          release_year: row.release_year,
          openlibrary_work_id: row.openlibrary_work_id,
          wikidata_qid: row.wikidata_qid,
          current_synopsis: row.synopsis,
          skip_reason: reason,
        });
        continue;
      }
      if (entry.text.length <= row.synopsis.trim().length) {
        reasonCounts.not_longer_than_existing = (reasonCounts.not_longer_than_existing ?? 0) + 1;
        forGemini.push({
          slug: row.slug,
          title: row.title,
          author: row.author,
          release_year: row.release_year,
          openlibrary_work_id: row.openlibrary_work_id,
          wikidata_qid: row.wikidata_qid,
          current_synopsis: row.synopsis,
          skip_reason: "not_longer_than_existing",
        });
        continue;
      }
      updates.push({
        slug: row.slug,
        title: row.title,
        old_synopsis: row.synopsis,
        new_synopsis: entry.text,
        openlibrary_work_id: row.openlibrary_work_id,
      });
    }

    console.log(
      `[p2-books] planned_updates=${updates.length}/${rows.length}, exported_for_gemini=${forGemini.length}`
    );
    console.log(`[p2-books] skip_reasons=${JSON.stringify(reasonCounts)}`);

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
      console.log(`[p2-books] APPLIED & COMMITTED: updated=${updated}`);
    } else if (!apply) {
      console.log("[p2-books] DRY RUN complete — no DB writes executed.");
    }

    const geminiOutPath = path.join(backupDir, "p2-books-for-gemini.json");
    fs.writeFileSync(geminiOutPath, JSON.stringify(forGemini, null, 2));

    fs.writeFileSync(
      path.join(backupDir, "p2-books-report.json"),
      JSON.stringify(
        {
          ran_at: new Date().toISOString(),
          mode: apply ? "apply" : "dry-run",
          target_books: rows.length,
          updated_from_openlibrary: updates.length,
          exported_for_gemini: forGemini.length,
          skip_reasons: reasonCounts,
          gemini_export_path: "reports/synopsis-backups/p2-books-for-gemini.json",
          samples: updates.slice(0, 5),
        },
        null,
        2
      )
    );

    for (const s of updates.slice(0, 5)) {
      console.log(`  [books] ${s.slug} (${s.openlibrary_work_id}):`);
      console.log(`    BEFORE: ${s.old_synopsis}`);
      console.log(`    AFTER:  ${s.new_synopsis.slice(0, 180)}${s.new_synopsis.length > 180 ? "…" : ""}`);
    }
  } catch (err) {
    console.error("P2_BOOKS_ERROR:", redactErrorMessage(err));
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
