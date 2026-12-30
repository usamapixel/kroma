/**
 * Deterministic resumable orchestration for KROMA Phase 1 dry-run ingestion.
 */

import fs from "node:fs";
import path from "node:path";
import {
  applySqlFileToSnapshot,
  deduplicateCandidates,
  loadOfflineSeedCatalogSnapshot,
  loadReadOnlyCatalogSnapshot,
} from "./dedup";
import { fetchAniListCategoryBatch } from "./providers/anilist";
import { fetchOpenLibraryCategoryBatch } from "./providers/openlibrary";
import { fetchTmdbCategoryBatch } from "./providers/tmdb";
import { formatConsoleSummary, writeDryRunArtifacts } from "./report";
import type {
  AniListCategorySlug,
  DryRunReport,
  IngestCliOptions,
  LocalCheckpoint,
  NormalizedWorkCandidate,
  OpenLibraryCategorySlug,
  TmdbCategorySlug,
  ValidationFailureReport,
} from "./types";
import { validateCandidate } from "./validate";

function readCheckpoint(checkpointPath: string): LocalCheckpoint | null {
  if (!fs.existsSync(checkpointPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(checkpointPath, "utf8")) as LocalCheckpoint;
  } catch {
    return null;
  }
}

function writeCheckpoint(checkpointPath: string, data: LocalCheckpoint): void {
  fs.mkdirSync(path.dirname(checkpointPath), { recursive: true });
  fs.writeFileSync(checkpointPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export async function runIngestionPipeline(
  options: IngestCliOptions
): Promise<DryRunReport> {
  if (!options.dryRun) {
    throw new Error(
      "PHASE 1 SAFETY GUARD: Production database writes are disabled. Re-run with --dry-run."
    );
  }

  if (
    options.provider !== "anilist" &&
    options.provider !== "tmdb" &&
    options.provider !== "openlibrary"
  ) {
    throw new Error(
      `Unsupported provider '${options.provider}'. Supported providers: 'anilist', 'tmdb', 'openlibrary'.`
    );
  }

  const categories = options.categories.length > 0 ? options.categories : [options.category];
  const useOfflineSeeds =
    options.catalogSource === "seeds" ||
    process.env.KROMA_INGEST_CATALOG_SOURCE === "seeds";
  const snapshot = useOfflineSeeds
    ? loadOfflineSeedCatalogSnapshot()
    : await loadReadOnlyCatalogSnapshot();
  for (const overlayPath of options.overlaySqlPaths ?? []) {
    applySqlFileToSnapshot(snapshot, overlayPath);
  }
  const existingAniListIds = new Set<string>();
  const existingExtKeys = new Set<string>();
  for (const key of snapshot.worksByExtId.keys()) {
    existingExtKeys.add(key);
    if (key.startsWith("anilist::")) {
      existingAniListIds.add(key.slice("anilist::".length));
    }
  }
  const existingSlugsByCategory = new Set<string>();
  const existingTitleKeysByCategory = new Set<string>();
  for (const work of snapshot.worksBySlug.values()) {
    existingSlugsByCategory.add(`${work.categorySlug}::${work.slug}`);
    for (const normTitle of work.normalizedTitles) {
      existingTitleKeysByCategory.add(`${work.categorySlug}::${normTitle}`);
    }
  }

  const pageResults = [];
  const checkpointPaths: string[] = [];
  const validCandidates: NormalizedWorkCandidate[] = [];
  const validationFailures: ValidationFailureReport[] = [];

  for (let idx = 0; idx < categories.length; idx++) {
    const category = categories[idx];
    if (idx > 0) {
      // Polite pause between category queries to respect AniList rate limits
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }

    const checkpointPath = path.join(
      options.outputDir,
      "checkpoints",
      `${options.provider}-${category}.json`
    );
    checkpointPaths.push(checkpointPath);
    const existingCheckpoint = options.resume ? readCheckpoint(checkpointPath) : null;
    const startPage = existingCheckpoint?.nextPage ?? options.page;

    const pageResult =
      options.provider === "tmdb"
        ? await fetchTmdbCategoryBatch({
            category: category as TmdbCategorySlug,
            limit: options.limit,
            startPage,
            sort: options.sort,
            includeSequels: options.includeSequels,
            minScore: options.minScore,
            existingExtKeys,
            existingSlugsByCategory,
            existingTitleKeysByCategory,
            excludeExternalIds: options.excludeExternalIds,
            includeExternalIds: options.includeExternalIds,
          })
        : options.provider === "openlibrary"
          ? await fetchOpenLibraryCategoryBatch({
              category: category as OpenLibraryCategorySlug,
              limit: options.limit,
              startPage,
              sort: options.sort,
              includeSequels: options.includeSequels,
              minScore: options.minScore,
              existingExtKeys,
              existingSlugsByCategory,
              existingTitleKeysByCategory,
              excludeExternalIds: options.excludeExternalIds,
              includeExternalIds: options.includeExternalIds,
            })
          : await fetchAniListCategoryBatch({
            category: category as AniListCategorySlug,
            limit: options.limit,
            startPage,
            sort: options.sort,
            includeSequels: options.includeSequels,
            minScore: options.minScore,
            existingAniListIds,
            existingSlugsByCategory,
            existingTitleKeysByCategory,
          });
    pageResults.push(pageResult);

    for (const candidate of pageResult.candidates) {
      const result = validateCandidate(candidate);
      if (result.valid) {
        validCandidates.push(candidate);
      } else {
        validationFailures.push({
          providerExternalId: candidate.providerExternalId,
          title: candidate.title,
          errors: result.errors,
        });
      }
    }

    const lastCand = pageResult.candidates[pageResult.candidates.length - 1];
    writeCheckpoint(checkpointPath, {
      provider: options.provider,
      category,
      lastPage: pageResult.lastPage,
      nextPage: pageResult.nextPage,
      hasNextPage: pageResult.hasNextPage,
      itemsProcessedTotal:
        (existingCheckpoint?.itemsProcessedTotal ?? 0) + pageResult.candidates.length,
      lastExternalId: lastCand?.providerExternalId ?? null,
      updatedAt: new Date().toISOString(),
    });
  }

  // Deduplicate across ALL combined categories AND live catalog before relation resolution
  const dedup = deduplicateCandidates(validCandidates, snapshot);

  const report = writeDryRunArtifacts({
    outputDir: options.outputDir,
    checkpointPath: checkpointPaths[0],
    checkpointPaths,
    categories,
    batchName: options.batchName,
    selectionPolicy: pageResults[0].selectionPolicy,
    pageResult: pageResults[0],
    pageResults,
    validCount: validCandidates.length,
    validationFailures,
    snapshot,
    dedup,
  });

  console.log(formatConsoleSummary(report));
  return report;
}
