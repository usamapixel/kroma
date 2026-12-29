/**
 * Dry-run report & review-only staged SQL generator.
 *
 * All generated SQL is strictly additive, transactional (`BEGIN ... COMMIT`),
 * idempotent (`ON CONFLICT ... DO NOTHING`), stages works as `is_published = FALSE`,
 * and is NEVER executed automatically.
 */

import fs from "node:fs";
import path from "node:path";
import type {
  CatalogSnapshot,
  CategoryPaginationSummary,
  DeduplicationResult,
  DeferredSequelEntry,
  DryRunReport,
  IngestCategorySlug,
  IngestionProvider,
  RawProviderPageResult,
  SelectionPolicy,
  ValidationFailureReport,
} from "./types";

function sqlStr(value: string | null | undefined): string {
  if (value === null || value === undefined) return "NULL";
  return `'${value.replace(/'/g, "''")}'`;
}

function sqlNum(value: number | null | undefined): string {
  if (value === null || value === undefined) return "NULL";
  return String(value);
}

function sqlBool(value: boolean): string {
  return value ? "TRUE" : "FALSE";
}

function sqlJsonb(value: unknown): string {
  return `${sqlStr(JSON.stringify(value))}::jsonb`;
}

export function generateStagedSql(params: {
  provider: IngestionProvider;
  category: IngestCategorySlug;
  categories?: IngestCategorySlug[];
  batchName?: string;
  dedup: DeduplicationResult;
  snapshot: CatalogSnapshot;
}): string {
  const { provider, category, dedup, snapshot } = params;
  const scopeLabel =
    params.categories && params.categories.length > 1
      ? params.categories.join(" + ")
      : category;
  const batchSuffix = params.batchName ? ` / ${params.batchName}` : "";
  const counts = dedup.proposedSqlRowCounts;
  const totalInserts = Object.values(counts).reduce((a, b) => a + b, 0);
  const lines: string[] = [
    "-- ============================================================================",
    `-- KROMA — Phase 1 Dry-Run Staged SQL (${provider.toUpperCase()} / ${scopeLabel}${batchSuffix})`,
    `-- Generated: ${new Date().toISOString()}`,
    "-- REVIEW ONLY — DO NOT EXECUTE WITHOUT MANUAL INSPECTION.",
    "--",
    "-- SAFETY NOTES:",
    "--   • Wrapped in a single atomic BEGIN ... COMMIT transaction.",
    "--   • ZERO UPDATE, DELETE, TRUNCATE, DROP, ALTER, GRANT, REVOKE, or CREATE.",
    "--   • Every INSERT uses ON CONFLICT ... DO NOTHING.",
    "--   • ALL new works are staged with is_published = FALSE (hidden by RLS).",
    "--   • Never inserts into ai_connections, media_assets, or internal tables.",
    "--   • Preserves existing curated works, primary credits, and editorial_note.",
    "--",
    `-- EXPECTED NEW ROW COUNTS (${totalInserts} total INSERT statements):`,
    ...Object.entries(counts)
      .filter(([, n]) => n > 0)
      .map(([tbl, n]) => `--   • public.${tbl.padEnd(22)} : ${n}`),
    "-- ============================================================================",
    "",
    "BEGIN;",
    "",
  ];

  // 1. New genres
  if (dedup.newGenres.length > 0) {
    lines.push(`-- 1. NEW GENRES (${dedup.newGenres.length})`);
    for (const g of dedup.newGenres) {
      lines.push(
        `INSERT INTO public.genres (slug, name) VALUES (${sqlStr(g.slug)}, ${sqlStr(g.name)}) ON CONFLICT DO NOTHING;`
      );
    }
    lines.push("");
  }

  // 2. New creators
  if (dedup.newCreators.length > 0) {
    lines.push(`-- 2. NEW CREATORS (${dedup.newCreators.length})`);
    for (const cr of dedup.newCreators) {
      lines.push(
        `INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES (${sqlStr(cr.slug)}, ${sqlStr(cr.name)}, ${sqlStr(cr.nativeName)}, ${sqlStr(cr.country)}, NULL) ON CONFLICT (slug) DO NOTHING;`
      );
    }
    lines.push("");
  }

  // 3. New organizations
  if (dedup.newOrganizations.length > 0) {
    lines.push(`-- 3. NEW ORGANIZATIONS (${dedup.newOrganizations.length})`);
    for (const org of dedup.newOrganizations) {
      lines.push(
        `INSERT INTO public.organizations (slug, name, native_name, org_type, country) VALUES (${sqlStr(org.slug)}, ${sqlStr(org.name)}, ${sqlStr(org.nativeName)}, ${sqlStr(org.orgType)}, ${sqlStr(org.country)}) ON CONFLICT (slug) DO NOTHING;`
      );
    }
    lines.push("");
  }

  // 4. New characters
  if (dedup.newCharacters.length > 0) {
    lines.push(`-- 4. NEW CHARACTERS (${dedup.newCharacters.length})`);
    for (const ch of dedup.newCharacters) {
      lines.push(
        `INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary) VALUES (${sqlStr(ch.slug)}, ${sqlStr(ch.canonicalName)}, ${sqlStr(ch.nativeName)}, NULL, ${sqlStr(ch.summary)}) ON CONFLICT (slug) DO NOTHING;`
      );
    }
    lines.push("");
  }

  // 5. Character aliases
  const aliasRows = dedup.newCharacters.flatMap((ch) =>
    ch.aliases.map((al) => ({ charSlug: ch.slug, ...al }))
  );
  if (aliasRows.length > 0) {
    lines.push(`-- 5. CHARACTER ALIASES (${aliasRows.length})`);
    for (const al of aliasRows) {
      lines.push(
        `INSERT INTO public.character_aliases (character_id, alias, alias_type, language) VALUES ((SELECT id FROM public.characters WHERE slug = ${sqlStr(al.charSlug)}), ${sqlStr(al.alias)}, ${sqlStr(al.aliasType)}, ${sqlStr(al.language)}) ON CONFLICT (character_id, alias) DO NOTHING;`
      );
    }
    lines.push("");
  }

  // 6. New works (staged unpublished!)
  if (dedup.newCandidates.length > 0) {
    lines.push(`-- 6. NEW WORKS — STAGED UNPUBLISHED (${dedup.newCandidates.length})`);
    for (const rec of dedup.newCandidates) {
      const c = rec.candidate;
      const slug = rec.assignedSlug ?? c.slug;
      lines.push(
        [
          "INSERT INTO public.works (",
          "  slug, category_id, title, original_title, sort_title, edition_code,",
          "  release_year, release_date, end_year, origin_country, original_language, status,",
          "  duration_or_length, rating_score, popularity_rank,",
          "  tagline, synopsis, editorial_note, attributes,",
          "  is_featured, is_trending, is_published",
          ") VALUES (",
          `  ${sqlStr(slug)},`,
          `  (SELECT id FROM public.media_categories WHERE slug = ${sqlStr(c.categorySlug)}),`,
          `  ${sqlStr(c.title)}, ${sqlStr(c.originalTitle)}, ${sqlStr(c.sortTitle)}, ${sqlStr(rec.assignedEditionCode ?? null)},`,
          `  ${sqlNum(c.releaseYear)}, ${sqlStr(c.releaseDate)}, ${sqlNum(c.endYear)}, ${sqlStr(c.originCountry)}, ${sqlStr(c.originalLanguage)}, ${sqlStr(c.status)},`,
          `  ${sqlStr(c.durationOrLength)}, ${sqlNum(c.ratingScore)}, ${sqlNum(c.popularity)},`,
          `  ${sqlStr(c.tagline)}, ${sqlStr(c.synopsis)}, NULL, ${sqlJsonb(c.attributes)},`,
          `  ${sqlBool(false)}, ${sqlBool(false)}, ${sqlBool(false)}`,
          ") ON CONFLICT (slug) DO NOTHING;",
        ].join("\n")
      );
    }
    lines.push("");
  }

  // 7. Work-creator links
  const wcLines: string[] = [];
  for (const rec of dedup.newCandidates) {
    const wSlug = rec.assignedSlug ?? rec.candidate.slug;
    const seen = new Set<string>();
    for (const cr of rec.candidate.creators) {
      const extKey = cr.externalId
        ? `${cr.externalId.provider}::${cr.externalId.externalId}`
        : null;
      const resolvedSlug =
        (extKey ? snapshot.creatorsByExtId.get(extKey) : undefined) ?? cr.slug;
      const pk = `${resolvedSlug}::${cr.role}`;
      if (seen.has(pk)) continue;
      seen.add(pk);
      wcLines.push(
        `INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = ${sqlStr(wSlug)}), (SELECT id FROM public.creators WHERE slug = ${sqlStr(resolvedSlug)}), ${sqlStr(cr.role)}, ${sqlNum(cr.billingOrder)}, ${sqlBool(cr.isPrimary)}) ON CONFLICT (work_id, creator_id, role) DO NOTHING;`
      );
    }
  }
  if (wcLines.length > 0) {
    lines.push(`-- 7. WORK_CREATORS (${wcLines.length})`, ...wcLines, "");
  }

  // 8. Work-organization links
  const woLines: string[] = [];
  for (const rec of dedup.newCandidates) {
    const wSlug = rec.assignedSlug ?? rec.candidate.slug;
    const seen = new Set<string>();
    for (const org of rec.candidate.organizations) {
      const extKey = org.externalId
        ? `${org.externalId.provider}::${org.externalId.externalId}`
        : null;
      const resolvedSlug =
        (extKey ? snapshot.orgsByExtId.get(extKey) : undefined) ?? org.slug;
      const pk = `${resolvedSlug}::${org.role}`;
      if (seen.has(pk)) continue;
      seen.add(pk);
      woLines.push(
        `INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = ${sqlStr(wSlug)}), (SELECT id FROM public.organizations WHERE slug = ${sqlStr(resolvedSlug)}), ${sqlStr(org.role)}, ${sqlBool(org.isPrimary)}) ON CONFLICT (work_id, organization_id, role) DO NOTHING;`
      );
    }
  }
  if (woLines.length > 0) {
    lines.push(`-- 8. WORK_ORGANIZATIONS (${woLines.length})`, ...woLines, "");
  }

  // 9. Work-genre links
  const wgLines: string[] = [];
  for (const rec of dedup.newCandidates) {
    const wSlug = rec.assignedSlug ?? rec.candidate.slug;
    const seen = new Set<string>();
    for (const g of rec.candidate.genres) {
      if (seen.has(g.slug)) continue;
      seen.add(g.slug);
      wgLines.push(
        `INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = ${sqlStr(wSlug)}), (SELECT id FROM public.genres WHERE slug = ${sqlStr(g.slug)})) ON CONFLICT (work_id, genre_id) DO NOTHING;`
      );
    }
  }
  if (wgLines.length > 0) {
    lines.push(`-- 9. WORK_GENRES (${wgLines.length})`, ...wgLines, "");
  }

  // 10. Work-character links
  const wchLines: string[] = [];
  for (const rec of dedup.newCandidates) {
    const wSlug = rec.assignedSlug ?? rec.candidate.slug;
    const seen = new Set<string>();
    for (const ch of rec.candidate.characters) {
      const extKey = ch.externalId
        ? `${ch.externalId.provider}::${ch.externalId.externalId}`
        : null;
      const resolvedSlug =
        (extKey ? snapshot.charactersByExtId.get(extKey) : undefined) ?? ch.slug;
      if (seen.has(resolvedSlug)) continue;
      seen.add(resolvedSlug);
      wchLines.push(
        `INSERT INTO public.work_characters (work_id, character_id, role) VALUES ((SELECT id FROM public.works WHERE slug = ${sqlStr(wSlug)}), (SELECT id FROM public.characters WHERE slug = ${sqlStr(resolvedSlug)}), ${sqlStr(ch.role)}) ON CONFLICT (work_id, character_id) DO NOTHING;`
      );
    }
  }
  if (wchLines.length > 0) {
    lines.push(`-- 10. WORK_CHARACTERS (${wchLines.length})`, ...wchLines, "");
  }

  // 11. Verified connections (only where both endpoints exist)
  if (dedup.proposedRelations.length > 0) {
    lines.push(`-- 11. VERIFIED_CONNECTIONS (${dedup.proposedRelations.length})`);
    for (const rel of dedup.proposedRelations) {
      lines.push(
        [
          "INSERT INTO public.verified_connections (",
          "  source_work_id, target_work_id, relation_type, is_bidirectional,",
          "  explanation, evidence_type, evidence_source, evidence_url",
          ") VALUES (",
          `  (SELECT id FROM public.works WHERE slug = ${sqlStr(rel.sourceSlug)}),`,
          `  (SELECT id FROM public.works WHERE slug = ${sqlStr(rel.targetSlug)}),`,
          `  ${sqlStr(rel.relationType)}, ${sqlBool(rel.isBidirectional)},`,
          `  ${sqlStr(rel.explanation)}, ${sqlStr(rel.evidenceType)}, ${sqlStr(rel.evidenceSource)}, ${sqlStr(rel.evidenceUrl)}`,
          ") ON CONFLICT DO NOTHING;",
        ].join("\n")
      );
    }
    lines.push("");
  }

  // 12. External identifiers (work, creator, organization, character)
  const extLines: string[] = [];
  for (const rec of dedup.newCandidates) {
    const wSlug = rec.assignedSlug ?? rec.candidate.slug;
    for (const ext of rec.candidate.externalIdentifiers) {
      extLines.push(
        `INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id) VALUES (${sqlStr(ext.provider)}, ${sqlStr(ext.externalId)}, ${sqlStr(ext.externalUrl)}, (SELECT id FROM public.works WHERE slug = ${sqlStr(wSlug)})) ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;`
      );
    }
  }
  for (const cr of dedup.newCreators) {
    if (!cr.externalId) continue;
    extLines.push(
      `INSERT INTO public.external_identifiers (provider, external_id, external_url, creator_id) VALUES (${sqlStr(cr.externalId.provider)}, ${sqlStr(cr.externalId.externalId)}, ${sqlStr(cr.externalId.externalUrl)}, (SELECT id FROM public.creators WHERE slug = ${sqlStr(cr.slug)})) ON CONFLICT (provider, external_id) WHERE creator_id IS NOT NULL DO NOTHING;`
    );
  }
  for (const org of dedup.newOrganizations) {
    if (!org.externalId) continue;
    extLines.push(
      `INSERT INTO public.external_identifiers (provider, external_id, external_url, organization_id) VALUES (${sqlStr(org.externalId.provider)}, ${sqlStr(org.externalId.externalId)}, ${sqlStr(org.externalId.externalUrl)}, (SELECT id FROM public.organizations WHERE slug = ${sqlStr(org.slug)})) ON CONFLICT (provider, external_id) WHERE organization_id IS NOT NULL DO NOTHING;`
    );
  }
  for (const ch of dedup.newCharacters) {
    if (!ch.externalId) continue;
    extLines.push(
      `INSERT INTO public.external_identifiers (provider, external_id, external_url, character_id) VALUES (${sqlStr(ch.externalId.provider)}, ${sqlStr(ch.externalId.externalId)}, ${sqlStr(ch.externalId.externalUrl)}, (SELECT id FROM public.characters WHERE slug = ${sqlStr(ch.slug)})) ON CONFLICT (provider, external_id) WHERE character_id IS NOT NULL DO NOTHING;`
    );
  }
  if (extLines.length > 0) {
    lines.push(`-- 12. EXTERNAL_IDENTIFIERS (${extLines.length})`, ...extLines, "");
  }

  lines.push("COMMIT;", "");
  return lines.join("\n");
}

export function writeDryRunArtifacts(params: {
  outputDir: string;
  checkpointPath: string;
  checkpointPaths?: string[];
  categories?: IngestCategorySlug[];
  batchName?: string;
  selectionPolicy?: SelectionPolicy;
  pageResult: RawProviderPageResult;
  pageResults?: RawProviderPageResult[];
  validCount: number;
  validationFailures: ValidationFailureReport[];
  snapshot: CatalogSnapshot;
  dedup: DeduplicationResult;
}): DryRunReport {
  const {
    outputDir,
    checkpointPath,
    pageResult,
    validCount,
    validationFailures,
    snapshot,
    dedup,
  } = params;
  const allResults = params.pageResults ?? [pageResult];
  const categories = params.categories ?? [pageResult.category];
  const isCombined = categories.length > 1;
  const checkpointPaths = params.checkpointPaths ?? [checkpointPath];
  const selectionPolicy = params.selectionPolicy ?? pageResult.selectionPolicy;

  fs.mkdirSync(outputDir, { recursive: true });
  const batchSegment = params.batchName ? `-${params.batchName}` : "";
  const prefix = isCombined
    ? `${pageResult.provider}-${categories.join("-")}${batchSegment}-combined`
    : `${pageResult.provider}-${pageResult.category}${batchSegment}`;
  const jsonReportPath = path.join(outputDir, `${prefix}-dry-run-report.json`);
  const stagedSqlPath = path.join(outputDir, `${prefix}-staged.sql`);

  const stagedSql = generateStagedSql({
    provider: pageResult.provider,
    category: pageResult.category,
    categories,
    batchName: params.batchName,
    dedup,
    snapshot,
  });
  fs.writeFileSync(stagedSqlPath, stagedSql, "utf8");

  const sqlTotalInserts = Object.values(dedup.proposedSqlRowCounts).reduce(
    (a, b) => a + b,
    0
  );
  const totalFetched = allResults.reduce((s, r) => s + r.candidates.length, 0);
  const categoryPagination: Record<string, CategoryPaginationSummary> = {};
  const allDeferredSequels: DeferredSequelEntry[] = [];
  for (const r of allResults) {
    categoryPagination[r.category] = {
      startPage: r.startPage,
      lastPage: r.lastPage,
      nextPage: r.nextPage,
      hasNextPage: r.hasNextPage,
      pagesFetched: r.pagesFetched,
      fetched: r.candidates.length,
      rateLimitRemaining: r.rateLimitRemaining,
      deferredSequels: r.deferredSequels,
    };
    allDeferredSequels.push(...r.deferredSequels);
  }

  const report: DryRunReport = {
    generatedAt: new Date().toISOString(),
    provider: pageResult.provider,
    category: pageResult.category,
    categories,
    dryRun: true,
    selectionPolicy,
    pagination: {
      startPage: pageResult.startPage,
      lastPage: pageResult.lastPage,
      nextPage: pageResult.nextPage,
      hasNextPage: pageResult.hasNextPage,
      pagesFetched: allResults.reduce((s, r) => s + r.pagesFetched, 0),
      rateLimitRemaining:
        allResults[allResults.length - 1]?.rateLimitRemaining ?? null,
    },
    categoryPagination,
    deferredSequels: allDeferredSequels,
    internalTablesStatus: snapshot.internalTablesStatus,
    totals: {
      fetched: totalFetched,
      valid: validCount,
      invalid: validationFailures.length,
      existingDuplicates: dedup.existingDuplicates.length,
      potentialReviewMatches: dedup.potentialMatches.length,
      newCandidates: dedup.newCandidates.length,
    },
    proposedCounts: {
      works: dedup.newCandidates.length,
      genresNew: dedup.newGenres.length,
      genresReused: dedup.reusedEntities.genres,
      creatorsNew: dedup.newCreators.length,
      creatorsReused: dedup.reusedEntities.creators,
      organizationsNew: dedup.newOrganizations.length,
      organizationsReused: dedup.reusedEntities.organizations,
      charactersNew: dedup.newCharacters.length,
      charactersReused: dedup.reusedEntities.characters,
      characterAliasesNew: dedup.proposedSqlRowCounts.character_aliases ?? 0,
      characterAliasesFlagged: dedup.flaggedCharacterAliases.length,
      workCreators: dedup.proposedSqlRowCounts.work_creators ?? 0,
      workOrganizations: dedup.proposedSqlRowCounts.work_organizations ?? 0,
      workGenres: dedup.proposedSqlRowCounts.work_genres ?? 0,
      workCharacters: dedup.proposedSqlRowCounts.work_characters ?? 0,
      externalIdentifiers: dedup.proposedSqlRowCounts.external_identifiers ?? 0,
      verifiedConnectionsProposed: dedup.proposedRelations.length,
      verifiedConnectionsAlreadyExisting: dedup.existingRelations.length,
      verifiedConnectionsSkipped: dedup.skippedRelations.length,
      sqlTotalInserts,
    },
    proposedSqlRowCounts: dedup.proposedSqlRowCounts,
    validationErrors: validationFailures,
    existingDuplicates: dedup.existingDuplicates.map((d) => ({
      providerExternalId: d.candidate.providerExternalId,
      title: d.candidate.title,
      matchedSlug: d.matchedWork?.slug ?? "batch-duplicate",
      matchedTitle: d.matchedWork?.title ?? d.candidate.title,
      matchedEditionCode: d.matchedWork?.editionCode ?? null,
      matchedBy: d.matchedWork?.matchedBy ?? "within_batch",
    })),
    potentialMatchesForReview: dedup.potentialMatches.map((d) => ({
      providerExternalId: d.candidate.providerExternalId,
      title: d.candidate.title,
      releaseYear: d.candidate.releaseYear,
      matchedSlug: d.matchedWork?.slug ?? "",
      matchedTitle: d.matchedWork?.title ?? "",
      matchedEditionCode: d.matchedWork?.editionCode ?? null,
      matchedReleaseYear: d.matchedWork?.releaseYear ?? null,
      reason: d.reason,
    })),
    newCandidates: dedup.newCandidates.map((d) => ({
      providerExternalId: d.candidate.providerExternalId,
      categorySlug: d.candidate.categorySlug,
      assignedSlug: d.assignedSlug ?? d.candidate.slug,
      assignedEditionCode: d.assignedEditionCode ?? "",
      title: d.candidate.title,
      originalTitle: d.candidate.originalTitle,
      releaseYear: d.candidate.releaseYear,
      status: d.candidate.status,
      ratingScore: d.candidate.ratingScore,
      genres: d.candidate.genres.map((g) => g.name),
      creators: d.candidate.creators.map((c) => `${c.name} (${c.role})`),
      organizations: d.candidate.organizations.map((o) => o.name),
      characters: d.candidate.characters.map((ch) => ch.canonicalName),
    })),
    proposedRelations: dedup.proposedRelations,
    skippedRelations: dedup.skippedRelations,
    flaggedCharacterAliases: dedup.flaggedCharacterAliases,
    artifacts: {
      jsonReportPath,
      stagedSqlPath,
      checkpointPath,
      checkpointPaths,
    },
  };

  fs.writeFileSync(jsonReportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  return report;
}

export function formatConsoleSummary(report: DryRunReport): string {
  const t = report.totals;
  const p = report.proposedCounts;
  const scopeLabel =
    report.categories.length > 1
      ? report.categories.join(" + ")
      : report.category;
  const lines = [
    `=== KROMA INGEST DRY-RUN (${report.provider.toUpperCase()} / ${scopeLabel}) ===`,
    `Selection       : sort=${report.selectionPolicy.sort}, includeSequels=${report.selectionPolicy.includeSequels}, minScore=${report.selectionPolicy.minScore ?? "none"}, deferredSequels=${report.deferredSequels.length}`,
    `Pagination      : page ${report.pagination.startPage} -> ${report.pagination.lastPage} (next=${report.pagination.nextPage}, hasNext=${report.pagination.hasNextPage}, rateRemaining=${report.pagination.rateLimitRemaining ?? "n/a"})`,
    `Fetched         : ${t.fetched} | Valid: ${t.valid} | Invalid: ${t.invalid}`,
    `Duplicates      : ${t.existingDuplicates} existing | ${t.potentialReviewMatches} potential title/year matches | ${t.newCandidates} new candidates`,
    `Proposed SQL    : ${p.sqlTotalInserts} total INSERTs (works=${p.works}, genres=${p.genresNew} new/${p.genresReused} reused, creators=${p.creatorsNew} new/${p.creatorsReused} reused, orgs=${p.organizationsNew} new/${p.organizationsReused} reused, chars=${p.charactersNew} new/${p.charactersReused} reused, aliases=${p.characterAliasesNew} staged/${p.characterAliasesFlagged} flagged, extIds=${p.externalIdentifiers})`,
    `Relations       : ${p.verifiedConnectionsProposed} proposed | ${p.verifiedConnectionsAlreadyExisting} already existing | ${p.verifiedConnectionsSkipped} skipped (endpoint not in catalog/batch)`,
    `Internal Tables : ${report.internalTablesStatus.map((s) => `${s.table}=HTTP ${s.httpStatus}`).join(", ")}`,
    `JSON Report     : ${report.artifacts.jsonReportPath}`,
    `Staged SQL      : ${report.artifacts.stagedSqlPath} (NOT EXECUTED)`,
    `Checkpoint      : ${report.artifacts.checkpointPath}`,
  ];
  return lines.join("\n");
}
