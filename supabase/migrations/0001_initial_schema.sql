-- ============================================================================
-- KROMA — Initial PostgreSQL / Supabase Schema Migration (Stage 1)
-- File:    supabase/migrations/0001_initial_schema.sql
-- Source:  docs/DATABASE_ARCHITECTURE.md (Authoritative Blueprint)
-- Target:  PostgreSQL 15+ (Supabase)
--
-- SAFETY NOTES:
--   • Strictly additive / non-destructive (NO DROP, TRUNCATE, or DELETE statements).
--   • No credentials, secrets, API keys, or seed data included in this migration.
--   • All 32 tables enable Row Level Security (RLS).
--   • The 5 internal ingestion & AI tables have ZERO public RLS policies and
--     revoke direct privileges from PUBLIC, anon, and authenticated.
--     Table owners, administrative/BYPASSRLS roles, and appropriately
--     privileged backend roles (e.g. Supabase `service_role`) retain access.
--
-- APPLIED HARDENING IMPROVEMENTS (beyond base blueprint):
--   1. Extensions (`pgcrypto`, `pg_trgm`, `vector`) installed explicitly in the
--      `extensions` schema with a non-destructive pre-flight check and
--      schema-qualified types/operator classes (`extensions.vector`,
--      `extensions.gin_trgm_ops`, `extensions.vector_cosine_ops`).
--      NOTE: `CREATE EXTENSION IF NOT EXISTS ... WITH SCHEMA extensions` does
--      NOT relocate an extension already installed in another schema (e.g.
--      `public`). If the pre-flight check raises an error, inspect both schema
--      placement and relocatability first:
--        SELECT e.extname, n.nspname, e.extrelocatable
--        FROM pg_catalog.pg_extension e
--        JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
--        WHERE e.extname IN ('pgcrypto', 'pg_trgm', 'vector');
--      `ALTER EXTENSION <extname> SET SCHEMA extensions;` is ONLY supported
--      when `extrelocatable = true` (check dependencies before relocating).
--      If `extrelocatable = false`, relocation via ALTER EXTENSION is NOT
--      supported and manual review/handling is required.
--      (Note: Supabase keeps `extensions` on default `search_path`.)
--   2. `media_assets` RLS policy restricts public reads strictly to assets
--      linked to at least one published work (non-recursive, zero draft leak).
--   3. `external_identifiers` RLS policy restricts work-linked identifiers to
--      published works only (`works.is_published = TRUE`).
--   4. Explicit least-privilege grants across all 32 tables, 6 sequences, and
--      `public.set_updated_at()` (Section 12):
--      • Revokes ALL privileges (SELECT, INSERT, UPDATE, DELETE, TRUNCATE,
--        REFERENCES, TRIGGER, and PG17+ MAINTAIN) from `PUBLIC`, `anon`, and
--        `authenticated` on every table, sequence, and helper function created
--        by this migration.
--      • Re-grants ONLY `SELECT` to `anon, authenticated` on the 25 full-row
--        public catalog/reference tables (RLS policies continue to apply).
--      • Re-grants ONLY column-level `SELECT` on the 2 restricted tables:
--          - `external_identifiers` (12 public columns; omits `raw_checksum`)
--          - `ai_connections`       (10 public columns; omits `pipeline_run_id`)
--      • Grants ZERO privileges on the 5 internal ingestion/AI tables or any
--        of the 6 serial sequences (`*_id_seq`).
--      • Sets global `ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS
--        FROM PUBLIC` (cancelling PostgreSQL's built-in global default) plus
--        schema-scoped `ALTER DEFAULT PRIVILEGES IN SCHEMA public` for
--        `CURRENT_USER` only (does NOT alter Supabase-managed roles such as
--        `service_role`, `supabase_admin`, or `authenticator`).
--      • Database owners, administrative roles, and privileged backend roles
--        (such as `service_role`) retain access.
--   5. Canonical undirected unique indexes prevent reversed duplicate pairs on
--      `ai_connections` and bidirectional `verified_connections` while keeping
--      directed `verified_connections` intact.
--   6. Provider CHECK constraints on `ingestion_runs`, `ingestion_checkpoints`,
--      and `raw_payload_cache`; non-negative counters and chronological range
--      CHECK constraints on `works`, `ingestion_runs`, `ingestion_checkpoints`,
--      and `ai_pipeline_runs`.
--   7. Automatic `public.set_updated_at()` trigger (`SET search_path = ''`,
--      explicit `pg_catalog.now()`) attached to every table with `updated_at`.
--   8. Additional FK lookup indexes for cascade/join efficiency on
--      `collection_items(work_id)`, `characters(universe_id)`, and
--      `locations(universe_id)`.
-- ============================================================================

-- ============================================================================
-- 0. EXTENSIONS & SHARED TRIGGER FUNCTION
-- ============================================================================
CREATE SCHEMA IF NOT EXISTS extensions;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm  WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS vector   WITH SCHEMA extensions;

-- Non-destructive pre-flight check: fails loudly with instructions if any
-- required extension was previously installed outside the `extensions` schema.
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

-- ============================================================================
-- 1. MEDIA CATEGORIES (15 planned + unlimited future)
-- ============================================================================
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

-- ============================================================================
-- 2. FICTIONAL UNIVERSES & FRANCHISES (Many-to-Many)
-- ============================================================================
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

-- ============================================================================
-- 3. WORKS (Canonical Cross-Media Catalog)
-- ============================================================================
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
  editorial_note     TEXT, -- Hand-curated by KROMA; NEVER overwritten by ingestion

  -- Medium-specific structured fields (ISBN, episodes, track_count, platforms, etc.)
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

-- ============================================================================
-- 4. DEDICATED MEDIA ASSETS & ATTRIBUTION SYSTEM
-- ============================================================================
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

-- ============================================================================
-- 5. GENRES, TAGS, CREATORS, ORGANIZATIONS, CHARACTERS, LOCATIONS
-- ============================================================================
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

-- ============================================================================
-- 6. CURATED EXHIBITION COLLECTIONS
-- ============================================================================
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

-- ============================================================================
-- 7. REFERENTIALLY-INTACT EXTERNAL IDENTIFIERS (Exclusive-Arc FKs)
-- ============================================================================
CREATE TABLE external_identifiers (
  id              BIGSERIAL PRIMARY KEY,
  provider        TEXT NOT NULL
                  CHECK (provider IN (
                    'anilist', 'tmdb', 'igdb', 'openlibrary',
                    'musicbrainz', 'wikidata', 'vndb', 'isbn', 'imdb', 'mal'
                  )),
  external_id     TEXT NOT NULL,
  external_url    TEXT,
  raw_checksum    TEXT,
  last_synced_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Exactly ONE typed foreign key must be non-null (real FK integrity + CASCADE)
  work_id         UUID REFERENCES works(id) ON DELETE CASCADE,
  creator_id      UUID REFERENCES creators(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  character_id    UUID REFERENCES characters(id) ON DELETE CASCADE,
  franchise_id    UUID REFERENCES franchises(id) ON DELETE CASCADE,
  universe_id     UUID REFERENCES fictional_universes(id) ON DELETE CASCADE,
  location_id     UUID REFERENCES locations(id) ON DELETE CASCADE,

  CONSTRAINT chk_ext_id_exactly_one_target CHECK (
    num_nonnulls(
      work_id,
      creator_id,
      organization_id,
      character_id,
      franchise_id,
      universe_id,
      location_id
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

-- ============================================================================
-- 8. INGESTION OBSERVABILITY, CHECKPOINTS & RAW PAYLOAD CACHE (INTERNAL)
-- ============================================================================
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

-- ============================================================================
-- 9. VERIFIED CONNECTIONS vs. AI CONNECTIONS & PIPELINE
-- ============================================================================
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

-- Prevents reversed duplicates ONLY for symmetric bidirectional edges,
-- while preserving legitimate directed relationships (e.g. sequel_to / adaptation_of).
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
  pipeline_run_id  UUID REFERENCES ai_pipeline_runs(id) ON DELETE SET NULL,
  review_status    TEXT NOT NULL DEFAULT 'published'
                   CHECK (review_status IN ('pending', 'published', 'rejected')),
  generated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (source_work_id <> target_work_id),
  UNIQUE (source_work_id, target_work_id, similarity_type)
);
CREATE INDEX idx_ai_conn_source ON ai_connections (source_work_id, review_status, confidence_score DESC);
CREATE INDEX idx_ai_conn_target ON ai_connections (target_work_id, review_status, confidence_score DESC);

-- Prevents reversed duplicate similarity pairs (A, B, T) and (B, A, T)
CREATE UNIQUE INDEX uq_ai_connections_undirected
  ON ai_connections (
    LEAST(source_work_id, target_work_id),
    GREATEST(source_work_id, target_work_id),
    similarity_type
  );

-- ============================================================================
-- 10. AUTOMATIC updated_at TRIGGERS
-- ============================================================================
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

-- ============================================================================
-- 11. ROW LEVEL SECURITY (ALL 32 TABLES)
-- ============================================================================

-- 1. media_categories
ALTER TABLE media_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media_categories_public_read"
  ON media_categories FOR SELECT TO anon, authenticated USING (is_active = TRUE);

-- 2. fictional_universes
ALTER TABLE fictional_universes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fictional_universes_public_read"
  ON fictional_universes FOR SELECT TO anon, authenticated USING (TRUE);

-- 3. franchises
ALTER TABLE franchises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "franchises_public_read"
  ON franchises FOR SELECT TO anon, authenticated USING (TRUE);

-- 4. franchise_universes
ALTER TABLE franchise_universes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "franchise_universes_public_read"
  ON franchise_universes FOR SELECT TO anon, authenticated USING (TRUE);

-- 5. works (only published works are publicly readable)
ALTER TABLE works ENABLE ROW LEVEL SECURITY;
CREATE POLICY "works_public_read_published"
  ON works FOR SELECT TO anon, authenticated USING (is_published = TRUE);

-- 6. work_franchises (scoped to published works)
ALTER TABLE work_franchises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "work_franchises_public_read"
  ON work_franchises FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE));

-- 7. work_universes (scoped to published works)
ALTER TABLE work_universes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "work_universes_public_read"
  ON work_universes FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE));

-- 8. media_assets
-- Scoped strictly to assets linked to at least one published work (non-recursive).
-- Note: An `OR NOT EXISTS (work_media_assets)` branch is intentionally omitted
-- because RLS on `work_media_assets` hides unpublished links from anon/authenticated,
-- which would cause draft-only assets to falsely match `NOT EXISTS` and leak metadata.
-- If standalone non-work assets are introduced later, add an explicit boolean column
-- (e.g. `is_standalone_public`) rather than using `NOT EXISTS` across an RLS table.
ALTER TABLE media_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media_assets_public_read"
  ON media_assets FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM work_media_assets wma
      JOIN works w ON w.id = wma.work_id
      WHERE wma.asset_id = media_assets.id
        AND w.is_published = TRUE
    )
  );

-- 9. work_media_assets (scoped to published works)
ALTER TABLE work_media_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "work_media_assets_public_read"
  ON work_media_assets FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE));

-- 10. genres
ALTER TABLE genres ENABLE ROW LEVEL SECURITY;
CREATE POLICY "genres_public_read"
  ON genres FOR SELECT TO anon, authenticated USING (TRUE);

-- 11. work_genres (scoped to published works)
ALTER TABLE work_genres ENABLE ROW LEVEL SECURITY;
CREATE POLICY "work_genres_public_read"
  ON work_genres FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE));

-- 12. tags
ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tags_public_read"
  ON tags FOR SELECT TO anon, authenticated USING (TRUE);

-- 13. work_tags (scoped to published works)
ALTER TABLE work_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "work_tags_public_read"
  ON work_tags FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE));

-- 14. creators
ALTER TABLE creators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "creators_public_read"
  ON creators FOR SELECT TO anon, authenticated USING (TRUE);

-- 15. organizations
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "organizations_public_read"
  ON organizations FOR SELECT TO anon, authenticated USING (TRUE);

-- 16. characters
ALTER TABLE characters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "characters_public_read"
  ON characters FOR SELECT TO anon, authenticated USING (TRUE);

-- 17. character_aliases
ALTER TABLE character_aliases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "character_aliases_public_read"
  ON character_aliases FOR SELECT TO anon, authenticated USING (TRUE);

-- 18. locations
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "locations_public_read"
  ON locations FOR SELECT TO anon, authenticated USING (TRUE);

-- 19. work_creators (scoped to published works)
ALTER TABLE work_creators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "work_creators_public_read"
  ON work_creators FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE));

-- 20. work_organizations (scoped to published works)
ALTER TABLE work_organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "work_organizations_public_read"
  ON work_organizations FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE));

-- 21. work_characters (scoped to published works)
ALTER TABLE work_characters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "work_characters_public_read"
  ON work_characters FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE));

-- 22. work_locations (scoped to published works)
ALTER TABLE work_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "work_locations_public_read"
  ON work_locations FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE));

-- 23. collections (only published collections)
ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "collections_public_read_published"
  ON collections FOR SELECT TO anon, authenticated USING (is_published = TRUE);

-- 24. collection_items (only items in published collections & published works)
ALTER TABLE collection_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "collection_items_public_read"
  ON collection_items FOR SELECT TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM collections c WHERE c.id = collection_id AND c.is_published = TRUE)
    AND EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE)
  );

-- 25. external_identifiers (restrict work-linked IDs to published works only)
-- Note: column-level SELECT restriction hiding `raw_checksum` is in Section 12C.
ALTER TABLE external_identifiers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "external_identifiers_public_read"
  ON external_identifiers FOR SELECT TO anon, authenticated
  USING (
    work_id IS NULL
    OR EXISTS (SELECT 1 FROM works w WHERE w.id = work_id AND w.is_published = TRUE)
  );

-- 26. verified_connections (only between two published works)
ALTER TABLE verified_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "verified_connections_public_read"
  ON verified_connections FOR SELECT TO anon, authenticated
  USING (
    EXISTS (SELECT 1 FROM works s WHERE s.id = source_work_id AND s.is_published = TRUE)
    AND EXISTS (SELECT 1 FROM works t WHERE t.id = target_work_id AND t.is_published = TRUE)
  );

-- 27. ai_connections (only published AI suggestions between two published works)
-- Note: column-level SELECT restriction hiding `pipeline_run_id` is in Section 12C.
ALTER TABLE ai_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_connections_public_read_published"
  ON ai_connections FOR SELECT TO anon, authenticated
  USING (
    review_status = 'published'
    AND EXISTS (SELECT 1 FROM works s WHERE s.id = source_work_id AND s.is_published = TRUE)
    AND EXISTS (SELECT 1 FROM works t WHERE t.id = target_work_id AND t.is_published = TRUE)
  );

-- 28–32. INTERNAL TABLES — ZERO public RLS policies (privileges revoked in Section 12).
ALTER TABLE ingestion_runs        ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingestion_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE raw_payload_cache     ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_pipeline_runs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_work_embeddings    ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 12. EXPLICIT LEAST-PRIVILEGE GRANTS & FUTURE DEFAULT PRIVILEGES
-- ============================================================================
-- Background: Live Supabase Query 14 revealed broad default privileges granting
-- `anon` and `authenticated` table/sequence/function privileges in `public`.
-- Here we explicitly strip all broad privileges from `PUBLIC`, `anon`, and
-- `authenticated` on objects created by this migration, then re-grant ONLY
-- minimal read access required by the public application.
--
-- `REVOKE ALL` removes SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES,
-- TRIGGER, and (on PostgreSQL 17+) MAINTAIN in a version-safe statement.
-- Database owners, administrative/BYPASSRLS roles, and appropriately
-- privileged backend roles (e.g. Supabase `service_role`) retain access.

-- 12A. Revoke ALL inherited/default privileges on all 32 tables, 6 sequences,
--      and the shared trigger function from PUBLIC, anon, and authenticated.
REVOKE ALL ON TABLE media_categories       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE fictional_universes    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE franchises             FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE franchise_universes    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE works                  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE work_franchises        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE work_universes         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE media_assets           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE work_media_assets      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE genres                 FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE work_genres            FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE tags                   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE work_tags              FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE creators               FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE organizations          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE characters             FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE character_aliases      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE locations              FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE work_creators          FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE work_organizations     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE work_characters        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE work_locations         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE collections            FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE collection_items       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE external_identifiers   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE verified_connections   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE ai_connections         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE ingestion_runs         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE ingestion_checkpoints  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE raw_payload_cache      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE ai_pipeline_runs       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE ai_work_embeddings     FROM PUBLIC, anon, authenticated;

-- Revoke ALL privileges on all 6 serial sequences (including internal
-- `raw_payload_cache_id_seq`); public roles never insert into catalog tables.
REVOKE ALL ON SEQUENCE media_categories_id_seq     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE genres_id_seq               FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE tags_id_seq                 FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE character_aliases_id_seq    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE external_identifiers_id_seq FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE raw_payload_cache_id_seq    FROM PUBLIC, anon, authenticated;

-- Trigger helper function is executed only by triggers on table writes;
-- public roles have no need to execute it directly.
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 12B. Grant SELECT ONLY to `anon, authenticated` on the 25 full-row public
--      catalog/reference tables (RLS policies in Section 11 remain enforced).
GRANT SELECT ON TABLE media_categories     TO anon, authenticated;
GRANT SELECT ON TABLE fictional_universes  TO anon, authenticated;
GRANT SELECT ON TABLE franchises           TO anon, authenticated;
GRANT SELECT ON TABLE franchise_universes  TO anon, authenticated;
GRANT SELECT ON TABLE works                TO anon, authenticated;
GRANT SELECT ON TABLE work_franchises      TO anon, authenticated;
GRANT SELECT ON TABLE work_universes       TO anon, authenticated;
GRANT SELECT ON TABLE media_assets         TO anon, authenticated;
GRANT SELECT ON TABLE work_media_assets    TO anon, authenticated;
GRANT SELECT ON TABLE genres               TO anon, authenticated;
GRANT SELECT ON TABLE work_genres          TO anon, authenticated;
GRANT SELECT ON TABLE tags                 TO anon, authenticated;
GRANT SELECT ON TABLE work_tags            TO anon, authenticated;
GRANT SELECT ON TABLE creators             TO anon, authenticated;
GRANT SELECT ON TABLE organizations        TO anon, authenticated;
GRANT SELECT ON TABLE characters           TO anon, authenticated;
GRANT SELECT ON TABLE character_aliases    TO anon, authenticated;
GRANT SELECT ON TABLE locations            TO anon, authenticated;
GRANT SELECT ON TABLE work_creators        TO anon, authenticated;
GRANT SELECT ON TABLE work_organizations   TO anon, authenticated;
GRANT SELECT ON TABLE work_characters      TO anon, authenticated;
GRANT SELECT ON TABLE work_locations       TO anon, authenticated;
GRANT SELECT ON TABLE collections          TO anon, authenticated;
GRANT SELECT ON TABLE collection_items     TO anon, authenticated;
GRANT SELECT ON TABLE verified_connections TO anon, authenticated;

-- 12C. Column-level SELECT grants on the 2 restricted public tables.
--      Table-level SELECT was revoked in Section 12A above, so public roles
--      cannot read `external_identifiers.raw_checksum` or
--      `ai_connections.pipeline_run_id`. Callers must select explicit column
--      lists (not `SELECT *`). RLS policies remain enforced.
GRANT SELECT (
  id,
  provider,
  external_id,
  external_url,
  last_synced_at,
  work_id,
  creator_id,
  organization_id,
  character_id,
  franchise_id,
  universe_id,
  location_id
) ON TABLE external_identifiers TO anon, authenticated;

GRANT SELECT (
  id,
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  review_status,
  generated_at
) ON TABLE ai_connections TO anon, authenticated;

-- 12D. Internal tables (ZERO grants to PUBLIC, anon, or authenticated):
--      ingestion_runs, ingestion_checkpoints, raw_payload_cache,
--      ai_pipeline_runs, ai_work_embeddings (and all 6 serial sequences).

-- 12E. Default privileges for FUTURE objects created by the migration
--      execution role (`CURRENT_USER`, typically `postgres` on Supabase).
--      NOTE:
--        • PostgreSQL's built-in default grants EXECUTE on new functions to
--          PUBLIC globally (not per-schema); a schema-scoped REVOKE cannot
--          remove it. The global statement below removes that default for
--          future functions created by `CURRENT_USER` across all schemas.
--        • The `IN SCHEMA public` statements below remove Supabase's default
--          `public`-schema grants to `anon` and `authenticated` (and any
--          schema-scoped PUBLIC grants on tables/sequences) for future objects
--          created by `CURRENT_USER`.
--        • Does NOT modify Supabase-managed role permissions (`service_role`,
--          `supabase_admin`, `authenticator`).
--        • Does NOT retroactively alter existing objects (handled in 12A–12C).
--        • Future migrations adding public-readable tables, sequences, or RPC
--          functions MUST include explicit least-privilege GRANT statements.
--        • If another privileged role (e.g. `supabase_admin`) creates future
--          objects in `public`, those objects inherit that role's own defaults
--          unless explicitly revoked inside that migration.
ALTER DEFAULT PRIVILEGES
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon, authenticated;
