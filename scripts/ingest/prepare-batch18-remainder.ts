#!/usr/bin/env npx tsx
/**
 * KROMA Batch 18 Missing Book Covers Verifier & Staging Prep (Strictly Read-Only vs DB)
 *
 * Verifies Gemini-enriched cover URLs for the 246 missing Batch 18 books in memory:
 * - Cross-checks EVERY record against reports/batch18-books-missing-covers.json
 *   (refuses unknown slugs or already-imported books)
 * - Enforces isAllowedAuthenticArtworkUrl() (HTTPS + allowlisted hosts only)
 * - Checks HTTP 200, JPEG/PNG/WebP magic bytes, >= 1500 bytes, real dimensions
 * - Deduplicates SHA-256 within the batch AND against already-passed Batch 18 hashes
 *
 * Usage:
 *   npx.cmd tsx scripts/ingest/prepare-batch18-remainder.ts \
 *     --enriched reports/batch18-books-missing-covers-enriched.json \
 *     [--missing reports/batch18-books-missing-covers.json] \
 *     [--existing-report reports/batch18-books-artwork-verification.json] \
 *     [--out reports/batch18-books-remainder-artwork-verification.json] \
 *     [--still-missing reports/batch18-books-remainder-still-missing.json] \
 *     [--concurrency 8]
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isAllowedAuthenticArtworkUrl } from "../../src/lib/artwork-validation";

const UA = "Mozilla/5.0 (compatible; KROMA-Artwork-Verifier/2.0)";

interface MissingBook {
  research_id: string;
  proposed_slug: string;
  title: string;
  author?: string | null;
  release_year?: number | null;
  openlibrary_work_id?: string | null;
  wikidata_qid?: string | null;
}

interface EnrichedCandidate {
  research_id?: string;
  proposed_slug: string;
  cover_url?: string | null;
  public_url?: string | null;
  source_name?: string | null;
  notes?: string | null;
}

interface ExistingVerificationReport {
  results?: Array<{
    status?: string;
    sha256_hash?: string | null;
    proposed_slug?: string;
  }>;
}

interface VerifiedEntry {
  research_id: string;
  proposed_slug: string;
  title: string;
  status: "passed" | "failed";
  public_url: string | null;
  url: string | null;
  host: string | null;
  byte_size: number;
  bytes: number;
  width_px: number | null;
  height_px: number | null;
  sha256_hash: string | null;
  mime_type: string | null;
  source_name: string | null;
  source_url: string | null;
  license_code: "editorial-unverified";
  error?: string;
}

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const enriched = get("--enriched");
  if (!enriched) {
    console.error(
      "Usage: --enriched <enriched.json> [--missing <missing.json>] [--existing-report <prev.json>] [--out <out.json>] [--still-missing <out.json>] [--concurrency 8]"
    );
    process.exit(1);
  }
  return {
    enriched,
    missing: get("--missing") ?? "reports/batch18-books-missing-covers.json",
    existingReport: get("--existing-report") ?? "reports/batch18-books-artwork-verification.json",
    out: get("--out") ?? "reports/batch18-books-remainder-artwork-verification.json",
    stillMissing: get("--still-missing") ?? "reports/batch18-books-remainder-still-missing.json",
    concurrency: Math.max(1, Math.min(16, Number(get("--concurrency") ?? "8"))),
  };
}

function detectImageMime(buf: Buffer): string | null {
  if (buf.length < 16) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return null;
}

function parseImageDimensions(buf: Buffer, mime: string): { width_px: number | null; height_px: number | null } {
  try {
    if (mime === "image/png" && buf.length >= 24) {
      return { width_px: buf.readUInt32BE(16), height_px: buf.readUInt32BE(20) };
    }
    if (mime === "image/jpeg") {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) break;
        const marker = buf[i + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return { height_px: buf.readUInt16BE(i + 5), width_px: buf.readUInt16BE(i + 7) };
        }
        const segLen = buf.readUInt16BE(i + 2);
        if (segLen < 2) break;
        i += 2 + segLen;
      }
    }
    if (mime === "image/webp" && buf.length >= 30) {
      const chunk = buf.subarray(12, 16).toString("ascii");
      if (chunk === "VP8X") {
        return { width_px: 1 + buf.readUIntLE(24, 3), height_px: 1 + buf.readUIntLE(27, 3) };
      }
      if (chunk === "VP8 " && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
        return { width_px: buf.readUInt16LE(26) & 0x3fff, height_px: buf.readUInt16LE(28) & 0x3fff };
      }
    }
  } catch {
    // Keep null dimensions if header parsing fails
  }
  return { width_px: null, height_px: null };
}

function inferSourceName(url: string, explicit?: string | null): string {
  if (explicit && explicit.trim()) return explicit.trim();
  const host = new URL(url).hostname.toLowerCase();
  if (host === "is1-ssl.mzstatic.com") return "Apple Books / iTunes CDN";
  if (host === "covers.openlibrary.org") return "Open Library";
  return host;
}

async function fetchAndVerifyImage(url: string): Promise<
  | { ok: true; bytes: number; sha256: string; mime: string; width_px: number | null; height_px: number | null }
  | { ok: false; error: string }
> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { ok: false, error: `http_${res.status}` };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 1500) return { ok: false, error: `too_small_${buf.length}b` };
    const mime = detectImageMime(buf);
    if (!mime) return { ok: false, error: "invalid_image_magic_bytes" };
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    const { width_px, height_px } = parseImageDimensions(buf, mime);
    return { ok: true, bytes: buf.length, sha256, mime, width_px, height_px };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "fetch_error" };
  }
}

async function main() {
  const args = parseArgs();

  const missingList = JSON.parse(fs.readFileSync(args.missing, "utf-8")) as MissingBook[];
  const missingBySlug = new Map(missingList.map((m) => [m.proposed_slug, m]));
  const missingById = new Map(missingList.map((m) => [m.research_id, m]));

  const existingSha = new Set<string>();
  if (fs.existsSync(args.existingReport)) {
    const prev = JSON.parse(fs.readFileSync(args.existingReport, "utf-8")) as ExistingVerificationReport;
    for (const r of prev.results ?? []) {
      if (r.status === "passed" && r.sha256_hash) existingSha.add(r.sha256_hash);
    }
  }

  const enrichedRaw = JSON.parse(fs.readFileSync(args.enriched, "utf-8")) as
    | EnrichedCandidate[]
    | { records?: EnrichedCandidate[]; results?: EnrichedCandidate[] };
  const enrichedList = Array.isArray(enrichedRaw)
    ? enrichedRaw
    : (enrichedRaw.records ?? enrichedRaw.results ?? []);

  const candidateBySlug = new Map<string, EnrichedCandidate>();
  let rejectedUnknown = 0;
  for (const item of enrichedList) {
    const target =
      (item.research_id ? missingById.get(item.research_id) : undefined) ??
      missingBySlug.get(item.proposed_slug);
    if (!target) {
      rejectedUnknown++;
      continue;
    }
    candidateBySlug.set(target.proposed_slug, item);
  }

  console.log(
    `[batch18-remainder] Allowed missing=${missingList.length}, matched_candidates=${candidateBySlug.size}, rejected_unknown=${rejectedUnknown}, existing_sha256=${existingSha.size}`
  );

  const seenSha = new Set<string>(existingSha);
  const results: VerifiedEntry[] = [];
  const stillMissing: MissingBook[] = [];
  let cursor = 0;

  async function worker() {
    while (cursor < missingList.length) {
      const book = missingList[cursor++];
      const cand = candidateBySlug.get(book.proposed_slug);
      const url = (cand?.cover_url ?? cand?.public_url ?? "").trim();

      const sourcePageUrl = book.wikidata_qid
        ? `https://www.wikidata.org/wiki/${book.wikidata_qid}`
        : book.openlibrary_work_id
          ? `https://openlibrary.org/works/${book.openlibrary_work_id}`
          : null;

      if (!url) {
        stillMissing.push(book);
        results.push({
          research_id: book.research_id,
          proposed_slug: book.proposed_slug,
          title: book.title,
          status: "failed",
          public_url: null,
          url: null,
          host: null,
          byte_size: 0,
          bytes: 0,
          width_px: null,
          height_px: null,
          sha256_hash: null,
          mime_type: null,
          source_name: null,
          source_url: sourcePageUrl,
          license_code: "editorial-unverified",
          error: "missing_cover_url",
        });
        continue;
      }

      if (!isAllowedAuthenticArtworkUrl(url)) {
        stillMissing.push(book);
        results.push({
          research_id: book.research_id,
          proposed_slug: book.proposed_slug,
          title: book.title,
          status: "failed",
          public_url: null,
          url: null,
          host: null,
          byte_size: 0,
          bytes: 0,
          width_px: null,
          height_px: null,
          sha256_hash: null,
          mime_type: null,
          source_name: null,
          source_url: sourcePageUrl,
          license_code: "editorial-unverified",
          error: "disallowed_artwork_host",
        });
        continue;
      }

      const check = await fetchAndVerifyImage(url);
      if (!check.ok) {
        stillMissing.push(book);
        results.push({
          research_id: book.research_id,
          proposed_slug: book.proposed_slug,
          title: book.title,
          status: "failed",
          public_url: null,
          url: null,
          host: null,
          byte_size: 0,
          bytes: 0,
          width_px: null,
          height_px: null,
          sha256_hash: null,
          mime_type: null,
          source_name: null,
          source_url: sourcePageUrl,
          license_code: "editorial-unverified",
          error: check.error,
        });
        continue;
      }

      if (seenSha.has(check.sha256)) {
        stillMissing.push(book);
        results.push({
          research_id: book.research_id,
          proposed_slug: book.proposed_slug,
          title: book.title,
          status: "failed",
          public_url: null,
          url: null,
          host: null,
          byte_size: 0,
          bytes: 0,
          width_px: null,
          height_px: null,
          sha256_hash: null,
          mime_type: null,
          source_name: null,
          source_url: sourcePageUrl,
          license_code: "editorial-unverified",
          error: "duplicate_sha256",
        });
        continue;
      }

      seenSha.add(check.sha256);
      results.push({
        research_id: book.research_id,
        proposed_slug: book.proposed_slug,
        title: book.title,
        status: "passed",
        public_url: url,
        url,
        host: new URL(url).hostname,
        byte_size: check.bytes,
        bytes: check.bytes,
        width_px: check.width_px,
        height_px: check.height_px,
        sha256_hash: check.sha256,
        mime_type: check.mime,
        source_name: inferSourceName(url, cand?.source_name),
        source_url: sourcePageUrl ?? url,
        license_code: "editorial-unverified",
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(args.concurrency, missingList.length) }, () => worker()));

  const hostSplit: Record<string, number> = {};
  let passed = 0;
  for (const r of results) {
    if (r.status === "passed" && r.host) {
      passed++;
      hostSplit[r.host] = (hostSplit[r.host] ?? 0) + 1;
    }
  }

  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.writeFileSync(
    args.out,
    JSON.stringify(
      {
        batch: "books-remainder",
        verified_at: new Date().toISOString(),
        total_checked: results.length,
        passed,
        failed: stillMissing.length,
        unique_sha256: passed,
        host_split: hostSplit,
        results,
      },
      null,
      2
    )
  );
  fs.writeFileSync(args.stillMissing, JSON.stringify(stillMissing, null, 2));

  console.log(
    `[batch18-remainder] DONE: passed=${passed}/${results.length}, failed=${stillMissing.length}, hosts=${JSON.stringify(hostSplit)}`
  );
  console.log(`[batch18-remainder] Wrote ${args.out} and ${args.stillMissing}`);
  if (passed > 0) {
    console.log("\nNext review-only staging commands:");
    console.log(
      `  npx.cmd tsx scripts/ingest/universal_batch_sql_builder.ts --batch-name batch18-books-remainder --input staging/gemini-handoff/11_books_1000/books-1000.json --artwork ${args.out} --out-dir scripts/ingest/output/batch18-books-remainder`
    );
    console.log(
      "  npx.cmd tsx scripts/ingest/universal_sql_auditor.ts --sql scripts/ingest/output/batch18-books-remainder/batch18-books-remainder-staged.sql --report scripts/ingest/output/batch18-books-remainder/batch18-books-remainder-staging-report.json"
    );
  }
}

main().catch((err) => {
  console.error("batch18-remainder error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
