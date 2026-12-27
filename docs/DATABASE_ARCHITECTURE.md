# KROMA — Refined Database Architecture & Schema Blueprint

> **Status:** Stage 1 Migration Ready for Manual Review (`supabase/migrations/0001_initial_schema.sql`). **No SQL has been executed and no Supabase connection has been made.**
> **Target Scale:** ~3,000 works initially (~200 × 15 categories), engineered to scale past 100,000+ works without schema redesign.
> **Target Engine:** PostgreSQL 15+ (Supabase) with `pgcrypto`, `pg_trgm`, and `vector` (`pgvector`) installed in the `extensions` schema.

---

## Implemented Counts & Summary (Synchronized with `0001_initial_schema.sql`)

| Item | Count | Notes |
| :--- | :---: | :--- |
| **Tables** | **32** | Strictly ordered by foreign-key dependency |
| **Foreign Keys (`REFERENCES`)** | **44** | Includes exclusive-arc typed FKs on `external_identifiers` & all M:N join tables |
| **Indexes** | **46** | `10` unique (`7` partial exclusive-arc + `1` primary asset + `2` canonical symmetric) + `36` non-unique |
| **`CHECK` Constraints** | **48** | Includes provider allowlists, year/time ranges, non-negative counters, self-link & exclusive-arc checks |
| **Triggers (`updated_at`)** | **5** | `public.set_updated_at()` (`SET search_path = ''`, `pg_catalog.now()`) |
| **RLS-Enabled Tables** | **32** | `32/32` enabled (`0` missing) |
| **Named Public RLS Policies** | **27** | `SELECT` only (`TO anon, authenticated`); `0` public policies on 5 internal tables |
| **Column-Level `SELECT` Restrictions** | **2** | Hides `external_identifiers.raw_checksum` & `ai_connections.pipeline_run_id` from `PUBLIC`, `anon`, `authenticated` |
| **Internal `REVOKE ALL` Statements** | **5 + 1** | 5 internal tables + `raw_payload_cache_id_seq` sequence |

---

## Summary of Architecture & Hardening Decisions

1. **Referentially-intact `external_identifiers`:** Exclusive-arc typed nullable foreign keys (`work_id`, `creator_id`, `organization_id`, `character_id`, `franchise_id`, `universe_id`, `location_id`), `ON DELETE CASCADE`, `CHECK (num_nonnulls(...) = 1)`, 7 partial unique indexes, and 7 partial FK lookup indexes.
2. **Many-to-many `works` ↔ `franchises` ↔ `fictional_universes`:** `work_franchises`, `work_universes`, and `franchise_universes` join tables support crossovers, anthologies, multiverse franchises, and shared-universe sub-series.
3. **Resumable Ingestion Observability & Staging:** `ingestion_runs`, `ingestion_checkpoints`, and `raw_payload_cache` with identical provider `CHECK` constraints, non-negative counters, `target_limit > 0`, chronological `finished_at >= started_at` checks, `payload_sha256` change detection, HTTP status tracking, and run-scoped FKs.
4. **Dedicated `media_assets` System & Standalone Asset Decision:** Normalized asset storage, MIME/dimensions, credits, license codes, and `attribution_required` flags in `media_assets` + `work_media_assets`, enforcing at most one primary asset per `(work_id, role)`.
   - **Intentional Visibility Decision:** `media_assets_public_read` permits public `SELECT` **only** for assets linked via `work_media_assets` to at least one published work (`w.is_published = TRUE`). **Standalone/unlinked media assets are intentionally hidden from `anon` and `authenticated`** in Stage 1 to prevent accidental draft leakage and avoid the PostgreSQL RLS `OR NOT EXISTS` bypass trap (where RLS on `work_media_assets` hides unpublished links and would make draft-only assets falsely match `NOT EXISTS`). If standalone public assets are introduced in a future stage, add an explicit boolean column rather than using `NOT EXISTS`.
5. **Extensions & Schema Placement:** `pgcrypto`, `pg_trgm`, and `vector` are explicitly installed with `WITH SCHEMA extensions` and all types/operator classes are schema-qualified (`extensions.vector(768)`, `extensions.gin_trgm_ops`, `extensions.vector_cosine_ops`). Because `CREATE EXTENSION IF NOT EXISTS ... WITH SCHEMA extensions` does **not** move a pre-existing extension installed in another schema, the migration runs a non-destructive pre-flight `DO $$ ... $$` check that inspects both `n.nspname` and `e.extrelocatable` and raises a clear error via `pg_catalog.format(...)`. `ALTER EXTENSION <extname> SET SCHEMA extensions;` is only supported when `extrelocatable = true` (check dependencies first); non-relocatable extensions require manual review/handling.
6. **Symmetric / Undirected Connection Uniqueness:**
   - `verified_connections` preserves legitimate directed relationships (e.g., `sequel_to`, `adaptation_of`) when `is_bidirectional = FALSE`, while `uq_verified_connections_bidirectional` prevents reversed duplicates `(A, B, rel)` and `(B, A, rel)` when `is_bidirectional = TRUE`.
   - `ai_connections` enforces `uq_ai_connections_undirected` across all rows since similarity edges are always symmetric.
   - Both tables enforce `CHECK (source_work_id <> target_work_id)`.
7. **Internal Table, Sequence & Column-Level Privileges:**
   - The 5 internal tables (`ingestion_runs`, `ingestion_checkpoints`, `raw_payload_cache`, `ai_pipeline_runs`, `ai_work_embeddings`) have zero public RLS policies and explicitly `REVOKE ALL` from `PUBLIC`, `anon`, and `authenticated` (along with `raw_payload_cache_id_seq`). **Database owners, administrative/`BYPASSRLS` roles, and appropriately privileged backend roles (such as Supabase `service_role`) retain access.**
   - **Column-level `SELECT` restrictions** hide operational metadata from `PUBLIC`, `anon`, and `authenticated` by revoking table-level `SELECT` first and granting `SELECT` strictly on approved public columns (note: public callers must select explicit column names, not `SELECT *`):
     - **`external_identifiers`** *(hides `raw_checksum`)* — approved public columns (12): `id`, `provider`, `external_id`, `external_url`, `last_synced_at`, `work_id`, `creator_id`, `organization_id`, `character_id`, `franchise_id`, `universe_id`, `location_id`.
     - **`ai_connections`** *(hides `pipeline_run_id`)* — approved public columns (10): `id`, `source_work_id`, `target_work_id`, `similarity_type`, `confidence_score`, `explanation`, `evidence_signals`, `model_name`, `review_status`, `generated_at`.
8. **Non-Work Reference Entity Visibility:** `creators`, `organizations`, `characters`, `character_aliases`, `locations`, `franchises`, `fictional_universes`, and `work_id IS NULL` rows of `external_identifiers` remain publicly readable (`USING (TRUE)` / `work_id IS NULL`) as public cultural reference data, while unpublished works and all `work_*` join rows remain hidden.
9. **Automatic `updated_at` Triggers:** `public.set_updated_at()` (`LANGUAGE plpgsql`, `SET search_path = ''`, `pg_catalog.now()`) maintains `updated_at` on `fictional_universes`, `franchises`, `works`, `ingestion_checkpoints`, and `ai_work_embeddings`.

---

## Complete PostgreSQL DDL Blueprint

> Authoritative executable copy lives in [0001_initial_schema.sql](file:///C:/Users/musam/.gemini/antigravity/scratch/kroma/supabase/migrations/0001_initial_schema.sql).

```sql
-- ============================================================
-- 0. EXTENSIONS & SHARED TRIGGER FUNCTION
-- ============================================================
CREATE SCHEMA IF NOT EXISTS extensions;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm  WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS vector   WITH SCHEMA extensions;

-- Pre-flight check inspects pg_extension.extrelocatable & namespace via pg_catalog.format()
DO $$
DECLARE
  v_ext         TEXT;
  v_schema      TEXT;
  v_relocatable BOOLEAN;
BEGIN
  FOREACH v_ext IN ARRAY ARRAY['pgcrypto', 'pg_trgm', 'vector'] LOOP
    SELECT n.nspname, e.extrelocatable
    INTO v_schema, v_relocatable
    FROM pg_catalog.pg_extension e
    JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = v_ext;

    IF v_schema IS NULL THEN
      RAISE EXCEPTION '%', pg_catalog.format('Required extension %I is not installed.', v_ext);
    ELSIF v_schema <> 'extensions' THEN
      IF v_relocatable THEN
        RAISE EXCEPTION '%', pg_catalog.format(
          'Extension %I is currently installed in schema %I instead of "extensions". '
          'CREATE EXTENSION IF NOT EXISTS does not move existing extensions. '
          'Because extrelocatable = true, inspect dependencies and consider running: '
          'ALTER EXTENSION %I SET SCHEMA extensions;',
          v_ext, v_schema, v_ext
        );
      ELSE
        RAISE EXCEPTION '%', pg_catalog.format(
          'Extension %I is currently installed in schema %I instead of "extensions". '
          'CREATE EXTENSION IF NOT EXISTS does not move existing extensions, and '
          'extrelocatable = false so ALTER EXTENSION ... SET SCHEMA is not supported. '
          'Manual review and handling are required before re-running this migration.',
          v_ext, v_schema
        );
      END IF;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

-- ============================================================
-- 1. MEDIA CATEGORIES (15 planned + unlimited future)
-- ============================================================
CREATE TABLE media_categories (
  id              SMALLSERIAL PRIMARY KEY,
  slug            TEXT UNIQUE NOT NULL,
  label           TEXT NOT NULL,
  plural_label    TEXT NOT NULL,
  short_code      TEXT UNIQUE NOT NULL,
  format_family   TEXT NOT NULL
                  CHECK (format_family IN ('moving_image', 'print', 'interactive', 'audio')),
  frame_treatment TEXT NOT NULL DEFAULT 'editorial'
                  CHECK (frame_treatment IN ('cel', 'manga', 'cinema', 'broadcast', 'game', 'book', 'vinyl', 'editorial')),
  description     TEXT NOT NULL DEFAULT '',
  display_order   SMALLINT NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 2. FICTIONAL UNIVERSES & FRANCHISES (Many-to-Many)
-- ============================================================
CREATE TABLE fictional_universes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE franchises (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE franchise_universes (
  franchise_id UUID NOT NULL REFERENCES franchises(id) ON DELETE CASCADE,
  universe_id  UUID NOT NULL REFERENCES fictional_universes(id) ON DELETE CASCADE,
  relation     TEXT NOT NULL DEFAULT 'canon'
               CHECK (relation IN ('canon', 'alternate_continuity', 'crossover', 'umbrella')),
  is_primary   BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (franchise_id, universe_id)
);
CREATE INDEX idx_franchise_universes_universe ON franchise_universes (universe_id);

-- ============================================================
-- 3. WORKS (Canonical Cross-Media Catalog)
-- ============================================================
CREATE TABLE works (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug               TEXT UNIQUE NOT NULL,
  category_id        SMALLINT NOT NULL REFERENCES media_categories(id),
  title              TEXT NOT NULL,
  original_title     TEXT,
  sort_title         TEXT NOT NULL,
  edition_code       TEXT UNIQUE,
  release_year       SMALLINT,
  release_date       DATE,
  end_year           SMALLINT,
  origin_country     CHAR(2),
  original_language  TEXT,
  status             TEXT NOT NULL DEFAULT 'completed'
                     CHECK (status IN ('completed', 'ongoing', 'classic', 'new_release', 'hiatus', 'cancelled')),
  duration_or_length TEXT,
  rating_score       NUMERIC(3,1) CHECK (rating_score >= 0 AND rating_score <= 10),
  popularity_rank    INTEGER,
  tagline            TEXT,
  synopsis           TEXT,
  editorial_note     TEXT,
  attributes         JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_featured        BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending        BOOLEAN NOT NULL DEFAULT FALSE,
  is_published       BOOLEAN NOT NULL DEFAULT TRUE,
  search_vector      TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', COALESCE(title, '')), 'A') ||
    setweight(to_tsvector('simple', COALESCE(original_title, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(tagline, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(synopsis, '')), 'C')
  ) STORED,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_works_year_range CHECK (
    end_year IS NULL OR release_year IS NULL OR end_year >= release_year
  )
);

CREATE INDEX idx_works_category_published ON works (category_id, is_published);
CREATE INDEX idx_works_release_year       ON works (release_year DESC);
CREATE INDEX idx_works_rating_score       ON works (rating_score DESC NULLS LAST);
CREATE INDEX idx_works_search_vector      ON works USING GIN (search_vector);
CREATE INDEX idx_works_title_trgm         ON works USING GIN (title extensions.gin_trgm_ops);

CREATE TABLE work_franchises (
  work_id      UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  franchise_id UUID NOT NULL REFERENCES franchises(id) ON DELETE CASCADE,
  entry_role   TEXT NOT NULL DEFAULT 'mainline'
               CHECK (entry_role IN ('mainline', 'spinoff', 'crossover', 'tie_in', 'anthology', 'remake')),
  order_index  SMALLINT,
  is_primary   BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (work_id, franchise_id)
);
CREATE INDEX idx_work_franchises_franchise ON work_franchises (franchise_id, order_index);

CREATE TABLE work_universes (
  work_id     UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  universe_id UUID NOT NULL REFERENCES fictional_universes(id) ON DELETE CASCADE,
  continuity  TEXT NOT NULL DEFAULT 'canon'
              CHECK (continuity IN ('canon', 'alternate', 'non_canon', 'crossover', 'referenced')),
  is_primary  BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (work_id, universe_id)
);
CREATE INDEX idx_work_universes_universe ON work_universes (universe_id);

-- ============================================================
-- 4. DEDICATED MEDIA ASSETS & ATTRIBUTION SYSTEM
-- ============================================================
CREATE TABLE media_assets (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_provider     TEXT NOT NULL
                       CHECK (storage_provider IN ('local_public', 'supabase_storage', 'external_cdn')),
  storage_bucket       TEXT,
  storage_path         TEXT,
  public_url           TEXT NOT NULL,
  mime_type            TEXT,
  width_px             INTEGER CHECK (width_px IS NULL OR width_px > 0),
  height_px            INTEGER CHECK (height_px IS NULL OR height_px > 0),
  byte_size            INTEGER CHECK (byte_size IS NULL OR byte_size > 0),
  sha256_hash          TEXT UNIQUE,
  alt_text             TEXT NOT NULL,
  credit_line          TEXT NOT NULL,
  source_name          TEXT NOT NULL,
  source_url           TEXT,
  license_code         TEXT NOT NULL,
  license_url          TEXT,
  attribution_required BOOLEAN NOT NULL DEFAULT TRUE,
  object_position      TEXT NOT NULL DEFAULT 'center',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE work_media_assets (
  work_id       UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  asset_id      UUID NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  asset_role    TEXT NOT NULL DEFAULT 'cover'
                CHECK (asset_role IN ('cover', 'banner', 'plate', 'thumbnail', 'gallery')),
  is_primary    BOOLEAN NOT NULL DEFAULT FALSE,
  display_order SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (work_id, asset_id, asset_role)
);

CREATE UNIQUE INDEX uq_work_media_assets_primary
  ON work_media_assets (work_id, asset_role)
  WHERE is_primary = TRUE;
CREATE INDEX idx_work_media_assets_asset ON work_media_assets (asset_id);

-- ============================================================
-- 5. GENRES, TAGS, CREATORS, ORGANIZATIONS, CHARACTERS, LOCATIONS
-- ============================================================
CREATE TABLE genres (
  id   SMALLSERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT UNIQUE NOT NULL
);

CREATE TABLE work_genres (
  work_id  UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  genre_id SMALLINT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (work_id, genre_id)
);
CREATE INDEX idx_work_genres_genre ON work_genres (genre_id);

CREATE TABLE tags (
  id        SERIAL PRIMARY KEY,
  slug      TEXT UNIQUE NOT NULL,
  name      TEXT UNIQUE NOT NULL,
  tag_group TEXT NOT NULL DEFAULT 'theme'
            CHECK (tag_group IN ('theme', 'atmosphere', 'narrative', 'aesthetic'))
);

CREATE TABLE work_tags (
  work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  tag_id  INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  weight  SMALLINT NOT NULL DEFAULT 1,
  source  TEXT NOT NULL DEFAULT 'editorial'
          CHECK (source IN ('editorial', 'api', 'ai')),
  PRIMARY KEY (work_id, tag_id)
);
CREATE INDEX idx_work_tags_tag ON work_tags (tag_id);

CREATE TABLE creators (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  native_name TEXT,
  country     CHAR(2),
  bio         TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_creators_name_trgm ON creators USING GIN (name extensions.gin_trgm_ops);

CREATE TABLE organizations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  native_name TEXT,
  org_type    TEXT NOT NULL
              CHECK (org_type IN ('studio', 'publisher', 'developer', 'record_label', 'network', 'imprint', 'other')),
  country     CHAR(2),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE characters (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           TEXT UNIQUE NOT NULL,
  canonical_name TEXT NOT NULL,
  native_name    TEXT,
  universe_id    UUID REFERENCES fictional_universes(id) ON DELETE SET NULL,
  summary        TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_characters_name_trgm ON characters USING GIN (canonical_name extensions.gin_trgm_ops);
CREATE INDEX idx_characters_universe  ON characters (universe_id) WHERE universe_id IS NOT NULL;

CREATE TABLE character_aliases (
  id           BIGSERIAL PRIMARY KEY,
  character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  alias        TEXT NOT NULL,
  alias_type   TEXT NOT NULL DEFAULT 'alternate'
               CHECK (alias_type IN ('native', 'nickname', 'title', 'romanization', 'alternate')),
  language     TEXT,
  UNIQUE (character_id, alias)
);
CREATE INDEX idx_character_aliases_trgm ON character_aliases USING GIN (alias extensions.gin_trgm_ops);

CREATE TABLE locations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         TEXT UNIQUE NOT NULL,
  name         TEXT NOT NULL,
  is_fictional BOOLEAN NOT NULL DEFAULT TRUE,
  universe_id  UUID REFERENCES fictional_universes(id) ON DELETE SET NULL,
  description  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_locations_universe ON locations (universe_id) WHERE universe_id IS NOT NULL;

CREATE TABLE work_creators (
  work_id       UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  creator_id    UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  role          TEXT NOT NULL,
  is_primary    BOOLEAN NOT NULL DEFAULT FALSE,
  billing_order SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (work_id, creator_id, role)
);
CREATE INDEX idx_work_creators_creator ON work_creators (creator_id);

CREATE TABLE work_organizations (
  work_id         UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  role            TEXT NOT NULL,
  is_primary      BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (work_id, organization_id, role)
);
CREATE INDEX idx_work_organizations_org ON work_organizations (organization_id);

CREATE TABLE work_characters (
  work_id      UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  role         TEXT NOT NULL DEFAULT 'supporting'
               CHECK (role IN ('protagonist', 'main', 'supporting', 'antagonist', 'cameo', 'mentioned')),
  PRIMARY KEY (work_id, character_id)
);
CREATE INDEX idx_work_characters_character ON work_characters (character_id);

CREATE TABLE work_locations (
  work_id      UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  location_id  UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  significance TEXT NOT NULL DEFAULT 'setting'
               CHECK (significance IN ('primary_setting', 'setting', 'referenced')),
  PRIMARY KEY (work_id, location_id)
);
CREATE INDEX idx_work_locations_location ON work_locations (location_id);

-- ============================================================
-- 6. CURATED EXHIBITION COLLECTIONS
-- ============================================================
CREATE TABLE collections (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          TEXT UNIQUE NOT NULL,
  room_code     TEXT,
  title         TEXT NOT NULL,
  subtitle      TEXT,
  description   TEXT,
  curator_note  TEXT,
  display_order SMALLINT NOT NULL DEFAULT 0,
  is_published  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE collection_items (
  collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  work_id       UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  position      SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, work_id)
);
CREATE INDEX idx_collection_items_work ON collection_items (work_id);

-- ============================================================
-- 7. REFERENTIALLY-INTACT EXTERNAL IDENTIFIERS (Exclusive-Arc FKs)
-- ============================================================
CREATE TABLE external_identifiers (
  id              BIGSERIAL PRIMARY KEY,
  provider        TEXT NOT NULL
                  CHECK (provider IN (
                    'anilist', 'tmdb', 'igdb', 'openlibrary',
                    'musicbrainz', 'wikidata', 'vndb', 'isbn', 'imdb', 'mal'
                  )),
  external_id     TEXT NOT NULL,
  external_url    TEXT,
  raw_checksum    TEXT, -- Hidden from PUBLIC, anon, authenticated via column-level GRANT
  last_synced_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  work_id         UUID REFERENCES works(id) ON DELETE CASCADE,
  creator_id      UUID REFERENCES creators(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  character_id    UUID REFERENCES characters(id) ON DELETE CASCADE,
  franchise_id    UUID REFERENCES franchises(id) ON DELETE CASCADE,
  universe_id     UUID REFERENCES fictional_universes(id) ON DELETE CASCADE,
  location_id     UUID REFERENCES locations(id) ON DELETE CASCADE,
  CONSTRAINT chk_ext_id_exactly_one_target CHECK (
    num_nonnulls(
      work_id, creator_id, organization_id, character_id,
      franchise_id, universe_id, location_id
    ) = 1
  )
);

CREATE UNIQUE INDEX uq_ext_id_work         ON external_identifiers (provider, external_id) WHERE work_id IS NOT NULL;
CREATE UNIQUE INDEX uq_ext_id_creator      ON external_identifiers (provider, external_id) WHERE creator_id IS NOT NULL;
CREATE UNIQUE INDEX uq_ext_id_organization ON external_identifiers (provider, external_id) WHERE organization_id IS NOT NULL;
CREATE UNIQUE INDEX uq_ext_id_character    ON external_identifiers (provider, external_id) WHERE character_id IS NOT NULL;
CREATE UNIQUE INDEX uq_ext_id_franchise    ON external_identifiers (provider, external_id) WHERE franchise_id IS NOT NULL;
CREATE UNIQUE INDEX uq_ext_id_universe     ON external_identifiers (provider, external_id) WHERE universe_id IS NOT NULL;
CREATE UNIQUE INDEX uq_ext_id_location     ON external_identifiers (provider, external_id) WHERE location_id IS NOT NULL;

CREATE INDEX idx_ext_id_work_fk         ON external_identifiers (work_id) WHERE work_id IS NOT NULL;
CREATE INDEX idx_ext_id_creator_fk      ON external_identifiers (creator_id) WHERE creator_id IS NOT NULL;
CREATE INDEX idx_ext_id_organization_fk ON external_identifiers (organization_id) WHERE organization_id IS NOT NULL;
CREATE INDEX idx_ext_id_character_fk    ON external_identifiers (character_id) WHERE character_id IS NOT NULL;
CREATE INDEX idx_ext_id_franchise_fk    ON external_identifiers (franchise_id) WHERE franchise_id IS NOT NULL;
CREATE INDEX idx_ext_id_universe_fk     ON external_identifiers (universe_id) WHERE universe_id IS NOT NULL;
CREATE INDEX idx_ext_id_location_fk     ON external_identifiers (location_id) WHERE location_id IS NOT NULL;

-- ============================================================
-- 8. INGESTION OBSERVABILITY, CHECKPOINTS & RAW PAYLOAD CACHE (INTERNAL)
-- ============================================================
CREATE TABLE ingestion_runs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider         TEXT NOT NULL
                   CHECK (provider IN ('anilist', 'tmdb', 'igdb', 'openlibrary', 'musicbrainz', 'wikidata', 'vndb', 'manual_seed')),
  category_slug    TEXT REFERENCES media_categories(slug) ON DELETE SET NULL,
  run_mode         TEXT NOT NULL DEFAULT 'incremental'
                   CHECK (run_mode IN ('full', 'incremental', 'backfill', 'retry', 'manual')),
  status           TEXT NOT NULL DEFAULT 'running'
                   CHECK (status IN ('running', 'succeeded', 'partial', 'failed', 'cancelled')),
  records_fetched  INTEGER NOT NULL DEFAULT 0 CHECK (records_fetched >= 0),
  records_inserted INTEGER NOT NULL DEFAULT 0 CHECK (records_inserted >= 0),
  records_updated  INTEGER NOT NULL DEFAULT 0 CHECK (records_updated >= 0),
  records_skipped  INTEGER NOT NULL DEFAULT 0 CHECK (records_skipped >= 0),
  records_failed   INTEGER NOT NULL DEFAULT 0 CHECK (records_failed >= 0),
  error_summary    TEXT,
  config_snapshot  JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at      TIMESTAMPTZ,
  CONSTRAINT chk_ingestion_runs_time_range CHECK (
    finished_at IS NULL OR finished_at >= started_at
  )
);
CREATE INDEX idx_ingestion_runs_provider_started ON ingestion_runs (provider, started_at DESC);

CREATE TABLE ingestion_checkpoints (
  provider         TEXT NOT NULL
                   CHECK (provider IN ('anilist', 'tmdb', 'igdb', 'openlibrary', 'musicbrainz', 'wikidata', 'vndb', 'manual_seed')),
  category_slug    TEXT NOT NULL REFERENCES media_categories(slug) ON DELETE CASCADE,
  cursor_value     TEXT,
  last_external_id TEXT,
  items_processed  INTEGER NOT NULL DEFAULT 0 CHECK (items_processed >= 0),
  target_limit     INTEGER CHECK (target_limit IS NULL OR target_limit > 0),
  status           TEXT NOT NULL DEFAULT 'idle'
                   CHECK (status IN ('idle', 'in_progress', 'completed', 'paused', 'error')),
  last_run_id      UUID REFERENCES ingestion_runs(id) ON DELETE SET NULL,
  last_error       TEXT,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (provider, category_slug)
);

CREATE TABLE raw_payload_cache (
  id             BIGSERIAL PRIMARY KEY,
  provider       TEXT NOT NULL
                 CHECK (provider IN ('anilist', 'tmdb', 'igdb', 'openlibrary', 'musicbrainz', 'wikidata', 'vndb', 'manual_seed')),
  entity_scope   TEXT NOT NULL
                 CHECK (entity_scope IN ('work', 'creator', 'organization', 'character', 'franchise', 'universe', 'relation', 'search_page')),
  external_id    TEXT NOT NULL,
  request_url    TEXT,
  http_status    SMALLINT,
  payload_sha256 TEXT NOT NULL,
  payload        JSONB NOT NULL,
  normalized_at  TIMESTAMPTZ,
  ingest_run_id  UUID REFERENCES ingestion_runs(id) ON DELETE SET NULL,
  fetched_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, entity_scope, external_id)
);
CREATE INDEX idx_raw_payload_pending ON raw_payload_cache (provider, entity_scope) WHERE normalized_at IS NULL;
CREATE INDEX idx_raw_payload_run     ON raw_payload_cache (ingest_run_id);

-- ============================================================
-- 9. VERIFIED CONNECTIONS vs. AI CONNECTIONS & PIPELINE
-- ============================================================
CREATE TABLE verified_connections (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_work_id   UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  target_work_id   UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  relation_type    TEXT NOT NULL
                   CHECK (relation_type IN (
                     'adaptation_of', 'sequel_to', 'prequel_to', 'spinoff_of',
                     'same_universe', 'shared_character', 'documented_influence',
                     'soundtrack_for', 'remake_of', 'companion_work'
                   )),
  is_bidirectional BOOLEAN NOT NULL DEFAULT FALSE,
  explanation      TEXT,
  evidence_type    TEXT NOT NULL
                   CHECK (evidence_type IN ('api_relation', 'wikidata_claim', 'editorial_citation', 'official_credit')),
  evidence_source  TEXT NOT NULL,
  evidence_url     TEXT,
  verified_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (source_work_id <> target_work_id),
  UNIQUE (source_work_id, target_work_id, relation_type)
);
CREATE INDEX idx_verified_conn_source ON verified_connections (source_work_id);
CREATE INDEX idx_verified_conn_target ON verified_connections (target_work_id);
CREATE UNIQUE INDEX uq_verified_connections_bidirectional
  ON verified_connections (
    LEAST(source_work_id, target_work_id),
    GREATEST(source_work_id, target_work_id),
    relation_type
  )
  WHERE is_bidirectional = TRUE;

CREATE TABLE ai_pipeline_runs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_type       TEXT NOT NULL CHECK (task_type IN ('embedding', 'similarity_pair', 'character_analysis')),
  model_name      TEXT NOT NULL,
  prompt_version  TEXT,
  items_processed INTEGER NOT NULL DEFAULT 0 CHECK (items_processed >= 0),
  estimated_cost  NUMERIC(10,4) CHECK (estimated_cost IS NULL OR estimated_cost >= 0),
  status          TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'failed')),
  started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at     TIMESTAMPTZ,
  CONSTRAINT chk_ai_pipeline_runs_time_range CHECK (
    finished_at IS NULL OR finished_at >= started_at
  )
);

CREATE TABLE ai_work_embeddings (
  work_id    UUID PRIMARY KEY REFERENCES works(id) ON DELETE CASCADE,
  embedding  extensions.vector(768) NOT NULL,
  text_hash  TEXT NOT NULL,
  model_name TEXT NOT NULL,
  run_id     UUID REFERENCES ai_pipeline_runs(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ai_work_embeddings_hnsw
  ON ai_work_embeddings USING hnsw (embedding extensions.vector_cosine_ops);

CREATE TABLE ai_connections (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_work_id   UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  target_work_id   UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  similarity_type  TEXT NOT NULL
                   CHECK (similarity_type IN (
                     'similar_themes', 'similar_atmosphere', 'similar_storytelling',
                     'character_archetypes', 'similar_worldbuilding', 'narrative_parallels'
                   )),
  confidence_score NUMERIC(4,3) NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
  explanation      TEXT NOT NULL,
  evidence_signals JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_name       TEXT NOT NULL,
  pipeline_run_id  UUID REFERENCES ai_pipeline_runs(id) ON DELETE SET NULL, -- Hidden from PUBLIC, anon, authenticated
  review_status    TEXT NOT NULL DEFAULT 'published'
                   CHECK (review_status IN ('pending', 'published', 'rejected')),
  generated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (source_work_id <> target_work_id),
  UNIQUE (source_work_id, target_work_id, similarity_type)
);
CREATE INDEX idx_ai_conn_source ON ai_connections (source_work_id, review_status, confidence_score DESC);
CREATE INDEX idx_ai_conn_target ON ai_connections (target_work_id, review_status, confidence_score DESC);
CREATE UNIQUE INDEX uq_ai_connections_undirected
  ON ai_connections (
    LEAST(source_work_id, target_work_id),
    GREATEST(source_work_id, target_work_id),
    similarity_type
  );

-- ============================================================
-- 10. AUTOMATIC updated_at TRIGGERS
-- ============================================================
CREATE TRIGGER trg_fictional_universes_updated_at
  BEFORE UPDATE ON fictional_universes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_franchises_updated_at
  BEFORE UPDATE ON franchises
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_works_updated_at
  BEFORE UPDATE ON works
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_ingestion_checkpoints_updated_at
  BEFORE UPDATE ON ingestion_checkpoints
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_ai_work_embeddings_updated_at
  BEFORE UPDATE ON ai_work_embeddings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
```

---

## Row Level Security (RLS), Column Grants & Internal Privileges

All 32 tables enable RLS. The 27 public-facing tables expose `SELECT` policies to `anon, authenticated`; the 5 internal tables have zero public policies and explicit `REVOKE ALL` statements. Database owners, administrative/`BYPASSRLS` roles, and appropriately privileged backend roles (e.g., Supabase `service_role`) retain access.

- **Published-work scoping:** `works` (`is_published = TRUE`), `collections` (`is_published = TRUE`), `collection_items` (both collection and work published), all `work_*` join tables, `media_assets` (linked to at least one published work — standalone/unlinked assets intentionally hidden), `external_identifiers` (`work_id IS NULL` or linked work published), `verified_connections` (both endpoints published), and `ai_connections` (`review_status = 'published'` and both endpoints published).
- **Public cultural reference data (`USING (TRUE)`):** `fictional_universes`, `franchises`, `franchise_universes`, `genres`, `tags`, `creators`, `organizations`, `characters`, `character_aliases`, `locations`.
- **Active categories only:** `media_categories` uses `is_active = TRUE`.
- **Column-level `SELECT` restrictions (must revoke table-level `SELECT` first):**
  - `external_identifiers`: revokes table-level `SELECT` from `PUBLIC, anon, authenticated`; grants `SELECT (id, provider, external_id, external_url, last_synced_at, work_id, creator_id, organization_id, character_id, franchise_id, universe_id, location_id)` to `anon, authenticated` (hides `raw_checksum`).
  - `ai_connections`: revokes table-level `SELECT` from `PUBLIC, anon, authenticated`; grants `SELECT (id, source_work_id, target_work_id, similarity_type, confidence_score, explanation, evidence_signals, model_name, review_status, generated_at)` to `anon, authenticated` (hides `pipeline_run_id`).
- **Internal tables (zero public policies + `REVOKE ALL ... FROM PUBLIC, anon, authenticated`):** `ingestion_runs`, `ingestion_checkpoints`, `raw_payload_cache` (plus `REVOKE ALL ON SEQUENCE raw_payload_cache_id_seq`), `ai_pipeline_runs`, `ai_work_embeddings`.

*(See [0001_initial_schema.sql](file:///C:/Users/musam/.gemini/antigravity/scratch/kroma/supabase/migrations/0001_initial_schema.sql#L663-L905) for the exact executable RLS and `REVOKE`/`GRANT` statements.)*

---

## Complete Database Relationship Diagram (Mermaid)

```mermaid
erDiagram
    media_categories ||--o{ works : classifies
    media_categories ||--o{ ingestion_runs : scopes
    media_categories ||--o{ ingestion_checkpoints : tracks

    works ||--o{ work_franchises : belongs_to
    franchises ||--o{ work_franchises : groups
    works ||--o{ work_universes : set_in
    fictional_universes ||--o{ work_universes : hosts
    franchises ||--o{ franchise_universes : spans
    fictional_universes ||--o{ franchise_universes : contains

    works ||--o{ work_media_assets : displays
    media_assets ||--o{ work_media_assets : linked_as

    works ||--o{ work_genres : tagged_with
    genres ||--o{ work_genres : categorizes
    works ||--o{ work_tags : described_by
    tags ||--o{ work_tags : labels

    works ||--o{ work_creators : created_by
    creators ||--o{ work_creators : contributes_to
    works ||--o{ work_organizations : produced_by
    organizations ||--o{ work_organizations : releases

    fictional_universes ||--o{ characters : inhabits
    works ||--o{ work_characters : features
    characters ||--o{ work_characters : appears_in
    characters ||--o{ character_aliases : known_as

    fictional_universes ||--o{ locations : contains
    works ||--o{ work_locations : set_in
    locations ||--o{ work_locations : backdrop_for

    collections ||--o{ collection_items : curates
    works ||--o{ collection_items : included_in

    works ||--o{ external_identifiers : "work_id FK (exclusive arc)"
    creators ||--o{ external_identifiers : "creator_id FK (exclusive arc)"
    organizations ||--o{ external_identifiers : "organization_id FK (exclusive arc)"
    characters ||--o{ external_identifiers : "character_id FK (exclusive arc)"
    franchises ||--o{ external_identifiers : "franchise_id FK (exclusive arc)"
    fictional_universes ||--o{ external_identifiers : "universe_id FK (exclusive arc)"
    locations ||--o{ external_identifiers : "location_id FK (exclusive arc)"

    ingestion_runs ||--o{ ingestion_checkpoints : updates
    ingestion_runs ||--o{ raw_payload_cache : fetches

    works ||--o{ verified_connections : "source/target factual link"
    works ||--o{ ai_connections : "source/target AI similarity"
    works ||--o| ai_work_embeddings : vectorizes
    ai_pipeline_runs ||--o{ ai_work_embeddings : generates
    ai_pipeline_runs ||--o{ ai_connections : generates
```
