/**
 * CLI entrypoint for KROMA Phase 1 read-only ingestion pipeline.
 *
 * Example:
 *   npm run ingest -- --provider anilist --category anime --limit 10 --dry-run
 *   npm run ingest -- --provider anilist --category manga --limit 10 --dry-run
 */

import path from "node:path";
import { runIngestionPipeline } from "./pipeline";
import type {
  AniListCategorySlug,
  DiscoverySortMode,
  IngestCategorySlug,
  IngestCliOptions,
  IngestionProvider,
  OpenLibraryCategorySlug,
  TmdbCategorySlug,
} from "./types";

const ALLOWED_SORTS = new Set<DiscoverySortMode>(["curated", "popularity", "score"]);

const ALLOWED_ANILIST_CATEGORIES = new Set<AniListCategorySlug>([
  "anime",
  "manga",
  "manhwa",
  "manhua",
  "light-novels",
]);

const ALLOWED_TMDB_CATEGORIES = new Set<TmdbCategorySlug>([
  "movies",
  "tv-series",
]);

const ALLOWED_OPENLIBRARY_CATEGORIES = new Set<OpenLibraryCategorySlug>([
  "books",
]);

const ALLOWED_PROVIDERS = new Set<IngestionProvider>([
  "anilist",
  "tmdb",
  "openlibrary",
]);

function printUsage(): void {
  console.log(`KROMA Ingestion CLI (Phase 1 — Read-Only Dry-Run Prototype)

Usage:
  npm run ingest -- --provider anilist --categories anime,manga --limit 10 --dry-run
  npm run ingest -- --provider tmdb --categories movies,tv-series --limit 25 --dry-run
  npm run ingest -- --provider openlibrary --category books --limit 50 --batch-name batch6 --dry-run

Options:
  --provider <name>     Provider adapter (anilist | tmdb | openlibrary)
  --category <slug>     anilist: anime | manga | manhwa | manhua | light-novels
                        tmdb: movies | tv-series
                        openlibrary: books
  --categories <list>   Comma-separated categories to combine before relation linking
  --limit <number>      Max records to fetch per category (default: 10, max: 200)
  --page <number>       Starting page cursor (default: 1)
  --sort <mode>         curated | popularity | score (default: curated)
  --include-sequels     Include sequel/later-season installments without deferring
  --min-score <0-100>   Minimum provider score filter (default: 75 in curated mode)
  --resume              Resume from local checkpoint file if present
  --batch-name <label>  Optional output filename label (e.g., batch2, batch3)
  --exclude-ids <csv>   Provider external IDs to skip (e.g., tv-31356,tv-46896)
  --include-ids <csv>   Provider external IDs to pin into the batch (e.g., tv-1399)
  --overlay-sql <paths> Local staged SQL file(s) to overlay on snapshot (comma-sep or repeatable)
  --offline-seeds       Use local supabase/seeds/*.sql snapshot (no Supabase call)
  --catalog-source <m>  seeds | supabase (default: supabase, or KROMA_INGEST_CATALOG_SOURCE)
  --dry-run             Required in Phase 1 (read-only; writes JSON + review SQL)
  --output-dir <path>   Output folder (default: scripts/ingest/output)
  --help                Show this help message`);
}

function parseArgs(argv: string[]): IngestCliOptions | null {
  let provider = "";
  let category = "";
  let categoriesRaw = "";
  let limit = 10;
  let page = 1;
  let sort: DiscoverySortMode = "curated";
  let includeSequelsExplicit: boolean | null = null;
  let minScoreExplicit: number | null = null;
  let resume = false;
  let batchName: string | undefined;
  let excludeExternalIds: string[] = [];
  let includeExternalIds: string[] = [];
  const overlaySqlPaths: string[] = [];
  let dryRun = false;
  let catalogSource: "supabase" | "seeds" =
    process.env.KROMA_INGEST_CATALOG_SOURCE === "seeds" ? "seeds" : "supabase";
  let outputDir = path.join(process.cwd(), "scripts", "ingest", "output");

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      printUsage();
      return null;
    } else if (arg === "--provider" && argv[i + 1]) {
      provider = argv[++i].trim().toLowerCase();
    } else if (arg === "--category" && argv[i + 1]) {
      category = argv[++i].trim().toLowerCase();
    } else if (arg === "--categories" && argv[i + 1]) {
      categoriesRaw = argv[++i].trim().toLowerCase();
    } else if (arg === "--limit" && argv[i + 1]) {
      limit = Number(argv[++i]);
    } else if (arg === "--page" && argv[i + 1]) {
      page = Number(argv[++i]);
    } else if (arg === "--sort" && argv[i + 1]) {
      sort = argv[++i].trim().toLowerCase() as DiscoverySortMode;
    } else if (arg === "--include-sequels") {
      includeSequelsExplicit = true;
    } else if (arg === "--min-score" && argv[i + 1]) {
      minScoreExplicit = Number(argv[++i]);
    } else if (arg === "--resume") {
      resume = true;
    } else if (arg === "--batch-name" && argv[i + 1]) {
      const cleaned = argv[++i]
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (!cleaned) {
        throw new Error("Invalid --batch-name. Must contain alphanumeric characters.");
      }
      batchName = cleaned;
    } else if (arg === "--exclude-ids" && argv[i + 1]) {
      excludeExternalIds = Array.from(
        new Set(
          argv[++i]
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
        )
      );
    } else if (arg === "--include-ids" && argv[i + 1]) {
      includeExternalIds = Array.from(
        new Set(
          argv[++i]
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
        )
      );
    } else if (arg === "--overlay-sql" && argv[i + 1]) {
      for (const rawPath of argv[++i].split(",").map((s) => s.trim()).filter(Boolean)) {
        const resolved = path.resolve(rawPath);
        if (!overlaySqlPaths.includes(resolved)) overlaySqlPaths.push(resolved);
      }
    } else if (arg === "--offline-seeds") {
      catalogSource = "seeds";
    } else if (arg === "--catalog-source" && argv[i + 1]) {
      const src = argv[++i].trim().toLowerCase();
      if (src !== "seeds" && src !== "supabase") {
        throw new Error(
          `Invalid --catalog-source '${src}'. Expected 'seeds' or 'supabase'.`
        );
      }
      catalogSource = src;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--output-dir" && argv[i + 1]) {
      outputDir = path.resolve(argv[++i]);
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }

  if (!ALLOWED_PROVIDERS.has(provider as IngestionProvider)) {
    throw new Error(
      `Invalid or missing --provider '${provider}'. Supported providers: anilist, tmdb, openlibrary.`
    );
  }
  const typedProvider = provider as IngestionProvider;
  const allowedForProvider: Set<string> =
    typedProvider === "tmdb"
      ? ALLOWED_TMDB_CATEGORIES
      : typedProvider === "openlibrary"
        ? ALLOWED_OPENLIBRARY_CATEGORIES
        : ALLOWED_ANILIST_CATEGORIES;
  const rawCategoryList = categoriesRaw
    ? categoriesRaw.split(",").map((s) => s.trim()).filter(Boolean)
    : category
      ? [category]
      : [];
  const categories = Array.from(new Set(rawCategoryList)) as IngestCategorySlug[];
  if (categories.length === 0) {
    throw new Error(
      `Missing --category or --categories for provider '${typedProvider}'. Expected one or more of: ${Array.from(allowedForProvider).join(", ")}.`
    );
  }
  for (const cat of categories) {
    if (!allowedForProvider.has(cat)) {
      throw new Error(
        `Invalid category '${cat}' for provider '${typedProvider}'. Expected one of: ${Array.from(allowedForProvider).join(", ")}.`
      );
    }
  }
  if (!ALLOWED_SORTS.has(sort)) {
    throw new Error(
      `Invalid --sort '${sort}'. Expected one of: curated, popularity, score.`
    );
  }
  if (
    minScoreExplicit !== null &&
    (!Number.isInteger(minScoreExplicit) ||
      minScoreExplicit < 0 ||
      minScoreExplicit > 100)
  ) {
    throw new Error(
      `Invalid --min-score '${minScoreExplicit}'. Must be an integer between 0 and 100.`
    );
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
    throw new Error(`Invalid --limit '${limit}'. Must be an integer between 1 and 200.`);
  }
  if (!Number.isInteger(page) || page < 1) {
    throw new Error(`Invalid --page '${page}'. Must be an integer >= 1.`);
  }
  if (!dryRun) {
    throw new Error(
      "Phase 1 prototype requires --dry-run (production database writes are disabled)."
    );
  }

  const includeSequels =
    includeSequelsExplicit !== null ? includeSequelsExplicit : sort !== "curated";
  const minScore =
    minScoreExplicit !== null ? minScoreExplicit : sort === "curated" ? 75 : null;

  return {
    provider: typedProvider,
    category: categories[0],
    categories,
    limit,
    page,
    resume,
    dryRun,
    outputDir,
    sort,
    includeSequels,
    minScore,
    catalogSource,
    batchName,
    excludeExternalIds: excludeExternalIds.length > 0 ? excludeExternalIds : undefined,
    includeExternalIds: includeExternalIds.length > 0 ? includeExternalIds : undefined,
    overlaySqlPaths: overlaySqlPaths.length > 0 ? overlaySqlPaths : undefined,
  };
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (!options) return;
  await runIngestionPipeline(options);
}

main().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`INGEST_ERROR: ${msg}`);
  process.exit(1);
});
