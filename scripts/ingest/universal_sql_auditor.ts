#!/usr/bin/env npx tsx
/**
 * KROMA Universal Offline SQL/JSON Auditor v2 (13/13 Live-Schema Safety & Parity Checks)
 *
 * Validates KROMA's exact live Supabase schema columns:
 * - public.works: category_id, synopsis, attributes, is_published/is_featured/is_trending = FALSE, ON CONFLICT (slug) DO NOTHING
 * - public.media_assets: public_url, byte_size, sha256_hash, allowed license codes
 * - public.work_media_assets: asset_id, ON CONFLICT (work_id, asset_id, asset_role) DO NOTHING
 * - public.work_organizations: is_primary
 *
 * Usage:
 *   npx tsx scripts/ingest/universal_sql_auditor.ts \
 *     --sql scripts/ingest/output/batch11-movies/batch11-movies-staged.sql \
 *     --report scripts/ingest/output/batch11-movies/batch11-movies-staging-report.json
 */
import fs from "node:fs";

const FK_ORDER = [
  "public.genres",
  "public.creators",
  "public.organizations",
  "public.works",
  "public.work_genres",
  "public.work_creators",
  "public.work_organizations",
  "public.external_identifiers",
  "public.verified_connections",
  "public.media_assets",
  "public.work_media_assets",
];

const ALLOWED_LICENSE_CODES = [
  "'OFFICIAL COVER'",
  "'official-promo'",
  "'provider-api'",
  "'editorial-unverified'",
];

function parseArgs() {
  const args = process.argv.slice(2);
  const get = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const sql = get("--sql");
  const report = get("--report");
  if (!sql || !report) {
    console.error("Usage: --sql <staged.sql> --report <staging-report.json>");
    process.exit(1);
  }
  return { sql, report };
}

function main() {
  const { sql, report } = parseArgs();
  const lines = fs
    .readFileSync(sql, "utf-8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("--"));
  const rep = JSON.parse(fs.readFileSync(report, "utf-8"));

  const checks: Array<{ name: string; pass: boolean; detail: string }> = [];

  // 1. Single BEGIN/COMMIT boundary
  const beginCount = lines.filter((l) => l === "BEGIN;").length;
  const commitCount = lines.filter((l) => l === "COMMIT;").length;
  checks.push({
    name: "single_transaction_boundary",
    pass: beginCount === 1 && commitCount === 1 && lines[0] === "BEGIN;" && lines[lines.length - 1] === "COMMIT;",
    detail: `BEGIN=${beginCount}, COMMIT=${commitCount}`,
  });

  const body = lines.slice(1, -1);

  // 2. INSERT-only (0 UPDATE/DELETE/DROP/ALTER/TRUNCATE)
  const nonInsert = body.filter((l) => !l.startsWith("INSERT INTO public."));
  checks.push({ name: "insert_only_no_ddl_or_mutations", pass: nonInsert.length === 0, detail: `non_insert=${nonInsert.length}` });

  // 3. Every INSERT uses ON CONFLICT ... DO NOTHING
  const missingConflict = body.filter((l) => !/ON CONFLICT.*DO NOTHING;$/i.test(l));
  checks.push({ name: "idempotent_on_conflict_do_nothing", pass: missingConflict.length === 0, detail: `missing=${missingConflict.length}` });

  // 4. Zero public.ai_connections inserts
  const aiInserts = body.filter((l) => l.startsWith("INSERT INTO public.ai_connections"));
  checks.push({ name: "zero_ai_connections", pass: aiInserts.length === 0, detail: `ai_inserts=${aiInserts.length}` });

  // 5. Strict FK table order
  let maxIdx = -1;
  let orderViolations = 0;
  for (const l of body) {
    const m = l.match(/^INSERT INTO (public\.[a-z_]+)/);
    const tbl = m ? m[1] : "";
    const idx = FK_ORDER.indexOf(tbl);
    if (idx === -1 || idx < maxIdx) orderViolations++;
    else maxIdx = idx;
  }
  checks.push({ name: "strict_fk_table_order", pass: orderViolations === 0, detail: `violations=${orderViolations}` });

  // 6. Exact SQL-to-JSON count parity
  checks.push({
    name: "sql_json_count_parity",
    pass: body.length === rep.total_inserts,
    detail: `sql=${body.length}, json=${rep.total_inserts}`,
  });

  // 7. Live works schema & unpublished flags (category_id, synopsis, attributes, FALSE, FALSE, FALSE, ON CONFLICT (slug))
  const workLines = body.filter((l) => l.startsWith("INSERT INTO public.works "));
  const badWorks = workLines.filter(
    (l) =>
      !l.includes("category_id") ||
      !l.includes("synopsis") ||
      !l.includes("attributes") ||
      !l.includes("FALSE, FALSE, FALSE)") ||
      !l.includes("ON CONFLICT (slug) DO NOTHING;")
  );
  checks.push({
    name: "live_works_schema_and_unpublished",
    pass: badWorks.length === 0 && workLines.length === rep.works_staged,
    detail: `works=${workLines.length}, violations=${badWorks.length}`,
  });

  // 8. Zero duplicate work slugs
  const slugs = new Set<string>();
  let dupSlugs = 0;
  for (const l of workLines) {
    const m = l.match(/VALUES \('([^']+)'/);
    if (m) {
      if (slugs.has(m[1])) dupSlugs++;
      slugs.add(m[1]);
    }
  }
  checks.push({ name: "unique_work_slugs", pass: dupSlugs === 0, detail: `unique=${slugs.size}, dups=${dupSlugs}` });

  // 9. Live media_assets schema (public_url, byte_size, sha256_hash) + zero duplicate sha256
  const mediaLines = body.filter((l) => l.startsWith("INSERT INTO public.media_assets "));
  const badMediaSchema = mediaLines.filter(
    (l) => !l.includes("public_url") || !l.includes("byte_size") || l.includes("file_size_bytes")
  );
  const shas = new Set<string>();
  let dupSha = 0;
  for (const l of mediaLines) {
    const m = l.match(/'([0-9a-f]{64})'/);
    if (m) {
      if (shas.has(m[1])) dupSha++;
      shas.add(m[1]);
    }
  }
  checks.push({
    name: "live_media_assets_schema_and_unique_sha256",
    pass: badMediaSchema.length === 0 && dupSha === 0 && shas.size === mediaLines.length,
    detail: `unique=${shas.size}, dups=${dupSha}, schema_violations=${badMediaSchema.length}`,
  });

  // 10. Live work_media_assets schema (asset_id, ON CONFLICT (work_id, asset_id, asset_role) DO NOTHING) + 1-to-1 parity
  const wmaLines = body.filter((l) => l.startsWith("INSERT INTO public.work_media_assets "));
  const badWma = wmaLines.filter(
    (l) =>
      !l.includes("asset_id") ||
      l.includes("media_asset_id") ||
      !l.includes("ON CONFLICT (work_id, asset_id, asset_role) DO NOTHING;")
  );
  checks.push({
    name: "live_work_media_assets_schema_and_cover_parity",
    pass: badWma.length === 0 && wmaLines.length === workLines.length && mediaLines.length === workLines.length,
    detail: `works=${workLines.length}, media=${mediaLines.length}, links=${wmaLines.length}, violations=${badWma.length}`,
  });

  // 11. Allowed provider/editorial license codes
  const badRights = mediaLines.filter((l) => !ALLOWED_LICENSE_CODES.some((code) => l.includes(code)));
  checks.push({
    name: "verified_license_codes",
    pass: badRights.length === 0,
    detail: `violations=${badRights.length}`,
  });

  // 12. work_organizations includes is_primary
  const woLines = body.filter((l) => l.startsWith("INSERT INTO public.work_organizations "));
  const badWo = woLines.filter((l) => !l.includes("is_primary"));
  checks.push({
    name: "work_organizations_is_primary",
    pass: badWo.length === 0,
    detail: `orgs=${woLines.length}, violations=${badWo.length}`,
  });

  // 13. External identifiers present
  const extLines = body.filter((l) => l.startsWith("INSERT INTO public.external_identifiers "));
  checks.push({ name: "external_identifiers_populated", pass: extLines.length >= workLines.length, detail: `ext_ids=${extLines.length}` });

  const passed = checks.filter((c) => c.pass).length;
  console.log(`\n=== KROMA OFFLINE SQL AUDIT v2: ${passed}/${checks.length} PASSED ===`);
  for (const c of checks) {
    console.log(`  [${c.pass ? "PASS" : "FAIL"}] ${c.name} (${c.detail})`);
  }
  if (passed !== checks.length) process.exit(1);
}

main();
