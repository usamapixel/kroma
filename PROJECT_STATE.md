# KROMA — Master Project State & IDE Handover

> **Last Verified:** 2026-12-31 (verified directly against live Supabase `mvfudmofuipntkdowvuv` — **`71,168` published works across 10 active categories**, **`10,204` verified cross-media connections**, **`331 MB`** DB size after 70K scaling migrations `0003`+`0004` — and production Vercel)
> **Purpose:** Complete context handover so any fresh Antigravity IDE chat inside `C:\Users\musam\.gemini\antigravity\scratch\kroma` can resume immediately without re-reading prior history.
> **Starter Prompt for New Chat:** `Continue KROMA from AGENTS.md and PROJECT_STATE.md`

---

## 1. Project Identity, URLs & Integrations

| Item | Value |
|---|---|
| **Project root** | `C:\Users\musam\.gemini\antigravity\scratch\kroma` |
| **Stack** | Next.js 16 (App Router, `cacheComponents: true`, `partialPrefetching: true`), React 19, TypeScript, Tailwind CSS v4, Supabase PostgreSQL |
| **GitHub repo** | `usamapixel/kroma` (branch: `main`) |
| **Production URL** | `https://kroma-phi-six.vercel.app` |
| **Vercel project ID** | `prj_TwtwtV2nK3LyPg9LDSZbxkEbANpg` |
| **Supabase project** | `kroma` — `project_id: mvfudmofuipntkdowvuv` (accessible via `supabase_mcp`) |
| **Signed-in Gemini chat** | `https://gemini.google.com/app/c4cf9e6bcb2a371a` ("Task Execution and Planning - Google Gemini") |
| **Permanent workspace rule** | `C:\Users\musam\.gemini\antigravity\scratch\kroma\AGENTS.md` (`10,413` B — auto-loads when `kroma` is the active workspace) |
| **Handoff archive directory** | `C:\Users\musam\.gemini\antigravity\scratch\kroma\staging\gemini-handoff\` (gitignored + ESLint-ignored) |

### Environment Variables (`.env.local` — Gitignored; NEVER Print or Commit Values)
Keys **present** in `.env.local`:
- `KROMA_DATA_SOURCE` (`supabase` in Vercel)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `TMDB_READ_ACCESS_TOKEN` (Bearer token; used locally by `scripts/ingest/universal_artwork_verifier.ts`)
- `DATABASE_URL` (local Session Pooler URI used strictly by `scripts/ingest/run-staged-batches.ts`; **NOT** stored in Vercel or Git)

Keys **NOT present** in `.env.local`:
- `SUPABASE_SERVICE_ROLE_KEY` / `TMDB_API_KEY` (not stored in Vercel or `.env.local`; keep secrets out of Vercel)

> **Security note:** Raw API keys, tokens, and credentials are intentionally **not** copied into this Markdown file. Keep them exclusively in `.env.local` and your connected MCP/browser sessions.

---

## 2. Operating Rules & User Authorizations

All permanent working rules live in [`AGENTS.md`](AGENTS.md) (`10,413` B, with both Next.js generated blocks preserved). Key points:
- **Gemini-first workflow:** Use the signed-in Gemini browser session (`https://gemini.google.com/app/c4cf9e6bcb2a371a`) as the primary worker for bulk research, metadata collection, curation, SQL/code drafting, and ZIP packaging to minimize Antigravity/ChatGPT quota usage.
- **Antigravity role:** Local execution, live DB verification/dedup, integration, type-check/lint/test/build, GitHub, Vercel, and end-to-end QA. Never trust Gemini's claimed counts/schemas without verifying locally against the real codebase and live DB.
- **Autonomous authority (explicitly approved by user):** Authorized to prepare/execute safe transactional imports, publish curated batches, fix verified data errors, commit/push intended code changes, and deploy verified improvements — while keeping reports concise and stopping only for genuine external blockers.
- **Hard safeguards (never override):**
  - Never expose, print, commit, or transmit secrets/credentials.
  - Never weaken auth, RLS, or security checks.
  - Never fabricate metadata, identifiers, relationships, or artwork licensing claims.
  - Never commit `reports/`, `staging/`, `scripts/artwork/output/`, or `scripts/ingest/output/`.
  - Keep `public.verified_connections` strictly separate from `public.ai_connections`.
  - Always use safe transactions (`BEGIN; ... COMMIT;`), row-count guards, and post-change live verification.

---

## 3. Live Supabase Database State (Verified 2026-12-31)

Project `kroma` (`mvfudmofuipntkdowvuv`):

| Table / Metric | Live Count |
|---|---:|
| `public.works` (total / published / unpublished) | **71,168 / 71,168 / 0** |
| `public.media_assets` | **71,154** (`0` orphans, `0` works without primary cover, `0` duplicate SHA-256; 14 legacy shared Apple Books URLs) |
| `public.work_media_assets` | **71,168** |
| `non-free-editorial` covers remaining | **0** (final 3 Batch 7 game covers replaced with official IGDB `t_cover_big_2x` artwork on 2026-12-31) |
| `public.verified_connections` | **10,204** (`+9,318` auto-linked from AniList GraphQL during 70K expansion; `0` self-loops) |
| `public.ai_connections` | **16** (unchanged) |
| `public.external_identifiers` | **65,874** |
| `public.genres` | **1,494** |
| `public.creators` | **36,946** |
| `public.organizations` | **13,779** |
| `public.characters` | **1,635** |
| Live PostgreSQL DB Size | **331 MB** (`346,724,019` B after migrations `0003`+`0004` covering sort indexes & stats tables — `109 MB` below 440 MB ceiling, `169 MB` below 500 MB Free Tier limit) |

### Active `public.media_categories` (All 10 Active & Populated at ~7,000+ Each!)

| `id` | `slug` | `short_code` | Published Works | Source / Notes |
|---:|---|---|---:|---|
| 7 | `music` | `MUS` | **7,243** | Batch 9 + P3c Gemini synopses + iTunes/Batched Wikipedia expansion |
| 17 | `podcasts` | `POD` | **7,243** | Batch 19 + iTunes/RSS channel description expansion |
| 6 | `books` | `BOK` | **7,164** | Batches 6/8/10/18 (+233 rem.) + iTunes ebooks expansion |
| 5 | `video-games` | `GME` | **7,122** | Batches 7/13 + SteamSpy (`all-page-0..37` + genres/tags) + Steam Store |
| 4 | `tv-series` | `TVS` | **7,106** | Batches 5/12 + TMDB multi-decade/intl discovery |
| 1 | `anime` | `ANM` | **7,091** | Batches 1/15 + AniList 4-sort expansion + auto-linked relations |
| 13 | `comics` | `CMX` | **7,091** | Batch 16 v3 + iTunes Comics/Graphic Novels expansion |
| 2 | `manga` | `MNG` | **7,089** | Batches 2/14 + AniList 4-sort expansion + auto-linked relations |
| 3 | `movies` | `FLM` | **7,072** | Batches 3/11 + TMDB multi-decade/intl discovery |
| 16 | `audiobooks` | `AUD` | **6,947** | Batch 17 + iTunes Audiobooks expansion |

### Critical Live Schema Facts & Constraints (Avoid Past Mismatches!)
- **`public.works`:** `(id, slug, category_id, title, original_title, sort_title, edition_code, release_year, release_date, end_year, origin_country, original_language, status, duration_or_length, rating_score, popularity_rank, tagline, synopsis, editorial_note, attributes, is_featured, is_trending, is_published, search_vector, created_at, updated_at)`
  - There is **NO** `category`, `subtype`, or `short_description` column. Use `category_id`, `synopsis`, and `attributes` JSONB.
- **`public.media_assets`:** `(id, storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position, created_at)`
  - Use `public_url` and `byte_size` (NOT `url` or `file_size_bytes`).
- **`public.work_media_assets`:** `(work_id, asset_id, asset_role, is_primary, display_order)`
  - Primary key is `(work_id, asset_id, asset_role)` — **use `ON CONFLICT (work_id, asset_id, asset_role) DO NOTHING;`**.
  - Partial unique index `uq_work_media_assets_primary` on `(work_id, asset_role) WHERE is_primary = true`.
- **`public.work_organizations`:** `(work_id, organization_id, role, is_primary)`
- **`public.work_creators`:** `(work_id, creator_id, role, is_primary, billing_order)`
- **`public.genres`:** `(id, slug, name)` · **`public.work_genres`:** `(work_id, genre_id)`
- **`public.creators`:** `(id, slug, name, native_name, country, bio, created_at)`
- **`public.organizations`:** `(id, slug, name, native_name, org_type, country, created_at)`
- **`public.external_identifiers`:** `(id, provider, external_id, external_url, raw_checksum, last_synced_at, work_id, creator_id, organization_id, character_id, franchise_id, universe_id, location_id)`
  - **CHECK `chk_ext_id_exactly_one_target`:** exactly one FK column non-null.
  - **CHECK `external_identifiers_provider_check`:** ONLY allows `['anilist','tmdb','igdb','openlibrary','musicbrainz','wikidata','vndb','isbn','imdb','mal']`. *(Does **not** yet allow `'apple_books'`, `'apple_podcast'`, or `'steam'` — widening this CHECK constraint is optional if you want those IDs in `external_identifiers`; currently they remain safely stored inside `works.attributes` JSONB for audiobooks/podcasts.)*
- **`public.verified_connections`:** `(id, source_work_id, target_work_id, relation_type, is_bidirectional, explanation, evidence_type, evidence_source, evidence_url, verified_at)`
  - **CHECK `source_work_id <> target_work_id`**
  - **CHECK `evidence_type`:** `['api_relation','wikidata_claim','editorial_citation','official_credit']`
  - **CHECK `relation_type`:** `['adaptation_of','sequel_to','prequel_to','spinoff_of','same_universe','shared_character','documented_influence','soundtrack_for','remake_of','companion_work']`
  - Unique on `(source_work_id, target_work_id, relation_type)` and bidirectional `(LEAST, GREATEST, relation_type) WHERE is_bidirectional = true`.
- **`next.config.ts` image hosts:** Already allowlists `image.tmdb.org`, `s4.anilist.co`, `covers.openlibrary.org`, `coverartarchive.org`, `**.archive.org`, `is1-ssl.mzstatic.com`, `shared.fastly.steamstatic.com`, `cdn.cloudflare.steamstatic.com`, `image.api.playstation.com`, `cdn1.epicgames.com`, `images.igdb.com`, `upload.wikimedia.org`.

---

## 4. Completed Work History

### Live Production Catalogue Milestones (Do NOT Re-Import!)
- **Batches 1–2 (AniList Anime + Manga):** 174 published works (includes `production-i-g → production-ig` merge & `Yuuto Suzuki` typo fix).
- **Batches 3–4 (TMDB Movies + TV):** +104 works → 278 published works, committed and deployed to Vercel.
- **Batch 5 (TMDB TV Series):** +200 TV series (`TVS · 039`–`238`) → 478 published works, with evidence-backed verified connections (`DS9 ↔ TNG` as `same_universe`).
- **Authentic Artwork Migration (all 478 works):** Replaced synthetic/placeholder imagery with verified authentic covers across TMDB, AniList, Open Library, Steam, PlayStation Store, IGDB, and Cover Art Archive; fixed Explore portrait cropping.
- **Batch 6 (Open Library Books):** +50 books (`BOK · 018`–`067`) + 17-book backfill → 528 published works.
- **Batch 7 (Video Games):** +100 games (`GME · 016`–`115`); later replaced 3 Wikimedia covers (`the-legend-of-zelda-breath-of-the-wild`, `persona-5`, `starcraft`) with IGDB/PlayStation `official-promo` covers, cutting `non-free-editorial` from `6 → 3`.
- **Batch 8 (Books — Claude ZIP):** +25 books (`BOK · 068`–`092`).
- **Batch 9 (Music — Master 1,000):** +1,000 albums (`MUS · 015`–`1014`) → 1,653 published works.
- **Batch 10 (Open Library Books — 100):** +100 books (`BOK · 093`–`192`) imported, cover-linked (`e_media_links_01.sql` fixed PK conflict clause), published, anon-API-verified (`1,753` published / `0` unpublished / `192` books), and production-smoke-tested (HTTP `200`).
  - Fixed `killers-of-the-flower-moon` to book QID `Q42309957` (never film QID `Q66316924`).
  - **Batch 10 Editorial Polish (Live & Verified):** Updated `8/8` synopses (`BOK · 102, 103, 118, 119, 138, 140, 160, 177`), upgraded `6/6` covers to Apple Books portrait JPEGs (`BOK · 118` `750×1000`, `147` `664×1000`, `154` `659×1000`, `177` `668×1000`, `186` `667×1000`, `187` `668×1000`), and merged `vintage-books → vintage` & `faber-faber → faber-and-faber` (`4` links each, `0` dropped orgs remaining).

- **Batches 11–19 + Verified Connections v3 (LIVE & PUBLISHED 2026-12-31):** Executed all **25 validated SQL chunks (`25,882,559` B)** + **`batch-cross-media-connections-v3-staged.sql` (`429,212` B)** in 57s via local transactional runner (`scripts/ingest/run-staged-batches.ts`), passed every integrity gate (`0` missing covers, `0` duplicate slugs/edition codes, `0` orphan media assets, `0` self-loops, `ai_connections = 16`), and published all **8,298** net-new works with guarded per-category `ROW_COUNT` transactions → **`10,051` published works / `0` unpublished** across all **10 active categories** and **`827` verified connections** (`+654` net-new).

### Tooling, UI & Git Commits
- **`6f1790a`** — Remove global `getCachedPublishedSlugs()` 10k-slug fetch from `src/app/layout.tsx` (fixing production `57014 statement timeout` on cold SSR renders and removing ~250 KB/page RSC overhead) and add optional `limit?: number` to `getPublishedSlugs()` so `generateStaticParams()` fetches only `48` rows (static build dropped **`36.8s → 7.6s`**, **4.8× faster**).
  - **Checks on `6f1790a`:** `tsc --noEmit`: `0` errors · `npm.cmd run lint`: `0` errors, `0` warnings · `npm.cmd run test:ingest`: `44/44` pass · `npm.cmd run build`: `55/55` routes in `7.6s`.
  - **Live Deployment:** Vercel production deployment **`dpl_BKTMCyXAjM7pr1dVsXvio9zd74ue`** is **`READY`** (`https://kroma-phi-six.vercel.app`) — **13/13** smoke-tested routes returned HTTP `200` (`/`, `/explore`, `/explore?category=comics`, `/explore?category=audiobooks`, `/explore?category=podcasts`, `/media/v-for-vendetta`, `/media/batman-knightfall`, `/media/neuromancer-audiobook`, `/media/20-20`, `/media/grand-theft-auto-san-andreas`, `/media/doraemon`, `/media/princess-mononoke`, and `/api/works?slugs=...`).
- **`73a28e2`** — Add zero-token transactional local runner `scripts/ingest/run-staged-batches.ts` (`pg`/`@types/pg`) and update `PROJECT_STATE.md` for `10,051` live published works.
- **`9ce4d61`** — Namespace MAL IDs (`anime-`/`manga-`), add `--exclude-slugs` flag, exclude 4 live anime/manga SHA-256 duplicates (`hunter-hunter`, `spy-family`, `uzumaki`, `your-name-anime`).
- **`cb640f8`** — Fix Explore server-side pagination and PostgREST 1000-row limits
- **`f43fb51`** — Allow Apple Music CDN artwork host for music catalogue expansion
- **`a88a35f`** — Add Open Library book ingestion adapter and Batch 5-6 pipeline updates
- **`abbff39`** — Allow historical BCE/early-CE release years for books (`scripts/ingest/validate.ts`, `scripts/ingest/openlibrary.test.ts`; `44/44` ingest tests pass)
- **`305e29d`** — Add KROMA master rules (`AGENTS.md`), universal ingest toolkit v2 (`scripts/ingest/universal_*.ts`), UI components (`src/lib/kroma-categories.ts`, `src/components/kroma/*.tsx`), `eslint.config.mjs` (`staging/**` ignored), and `.gitignore` (`/staging/`)
- **`280d745`** — Wire `AudioPreviewPlayer` (editorial + dark variants) & RSS link onto `/media/[slug]`, add `audiobooks`/`podcasts` to `ALL_CATEGORIES` + `MediaItem` + `CategoryIcon`, fix `/works/` → `/media/` links and replace `<img>` with `next/image` in `KromaWorkCard`, expand `CrossMediaGraph` to all 10 live relation types, fix live-schema SQL builder (`origin_country` ISO-2, CHECK-allowed `external_identifiers`, `media_assets.credit_line`, `end_year`/positive-int guards, `research_id` collision recovery, slug/SHA-256 dedup), and add Open Library work/editions numeric cover ID resolver to `universal_artwork_verifier.ts`.
  - **Checks on `280d745`:** `tsc --noEmit`: `0` errors · `npm.cmd run lint`: `0` errors, **`0` warnings** · `npm.cmd run test:ingest`: `44/44` pass · `npm.cmd run build`: `55/55` routes clean
  - **Deployment:** Pushed to `origin/main` (`cb640f8..280d745`). Vercel production deployment `dpl_EZsttY1EroHRUgJfkiczMnAbiydR` is **READY** (`/` 200, `/explore` 200, `/media/arrival` 200, `/media/severance` 200, `/api/works?slugs=arrival,severance` 2 records).

---

## 5. Imported Expansion Batches (Batches 11–19 — LIVE 2026-12-31; Do NOT Re-Import!)

All 25 SQL chunks under `scripts/ingest/output/<batch>/` (gitignored) and `batch-cross-media-connections-v3-staged.sql` have been **executed, audited, and published** via `scripts/ingest/run-staged-batches.ts`.

| Batch | Cat | Works | INSERTs | Ext IDs | Orgs | SQL Bytes | Chunks | Artwork Verified | Exact Master SQL Path |
|---|---|---:|---:|---:|---:|---:|---:|---|---|
| `batch11-movies` | `movies` | **1,000** | 12,564 | 3,000 | 931 | 3,461,719 | 3 | 1,000/1,000 (`image.tmdb.org`) | `scripts/ingest/output/batch11-movies/batch11-movies-staged.sql` |
| `batch12-tv-series` | `tv-series` | **987** | 10,893 | 2,961 | 931 | 3,126,853 | 3 | 987/992 (`image.tmdb.org`) | `scripts/ingest/output/batch12-tv-series/batch12-tv-series-staged.sql` |
| `batch13-video-games` | `video-games` | **972** | 9,040 | 1,944 | 709 | 2,952,052 | 3 | 972/997 (`shared.fastly.steamstatic.com`) | `scripts/ingest/output/batch13-video-games/batch13-video-games-staged.sql` |
| `batch14-manga` | `manga` | **991** | 9,195 | 1,982 | 611 | 2,868,920 | 3 | 991/996 (`s4.anilist.co` 990, `mzstatic` 1) | `scripts/ingest/output/batch14-manga/batch14-manga-staged.sql` |
| `batch15-anime` | `anime` | **998** | 9,323 | 1,996 | 770 | 2,988,739 | 3 | 998/999 (`s4.anilist.co`) | `scripts/ingest/output/batch15-anime/batch15-anime-staged.sql` |
| `batch16-comics` | `comics` | **600** | 5,201 | 24 | 600 | 1,982,114 | 2 | 600/600 (`mzstatic` 593, `openlibrary` 7) | `scripts/ingest/output/batch16-comics/batch16-comics-staged.sql` |
| `batch17-audiobooks` | `audiobooks` | **1,000** | 7,069 | 0 | 998 | 3,445,299 | 3 | 1,000/1,000 (`is1-ssl.mzstatic.com`) | `scripts/ingest/output/batch17-audiobooks/batch17-audiobooks-staged.sql` |
| `batch18-books` | `books` | **750** | 6,964 | 1,500 | 315 | 2,108,052 | 2 | 750/996 (`covers.openlibrary.org` 736, `mzstatic` 14) | `scripts/ingest/output/batch18-books/batch18-books-staged.sql` |
| `batch19-podcasts` | `podcasts` | **1,000** | 7,177 | 0 | 0 | 2,948,811 | 3 | 1,000/1,000 (`is1-ssl.mzstatic.com`) | `scripts/ingest/output/batch19-podcasts/batch19-podcasts-staged.sql` |
| **Total Imported & Live** | **9 cats** | **8,298** | **77,426** | **13,407** | **5,865** | **25,882,559** | **25** | **8,298 unique works** | **Live total: `10,051` published / `0` unpublished** |

### Verified Cross-Media Connections v3 (LIVE & VERIFIED 2026-12-31)
- **Path:** `staging/gemini-handoff/v3_fixes/batch-cross-media-connections-v3-staged.sql` (`429,212` B)
- **Report:** `staging/gemini-handoff/v3_fixes/connections-v3-report.md` (`2,113` B)
- **Result:** Executed cleanly in `717ms`. Added **`+654` net-new verified edges** (`verified_connections`: `173` → **`827`**, `0` self-loops; `ai_connections` unchanged at `16`). Remaining edges referenced the `246` missing-cover books or excluded titles and safely inserted 0 rows.

### Remainder (`batch18-books-remainder` — COMPLETED 2026-12-31: `+233 / 246` Live, `13` Still Missing)
- Researched all `246` missing books via the connected Gemini browser session (`50+50+50+50+46`), audited edition/aspect-ratio strictness, ran `scripts/ingest/prepare-batch18-remainder.ts` untouched, passed `13/13` SQL audit (`2,307` INSERTs, `1` chunk), imported/published **`233`** verified Apple Books portrait covers (`is1-ssl.mzstatic.com`, `400–901 × 600–1000`), and re-ran `batch-cross-media-connections-v3-staged.sql` (**`+59`** net-new verified edges → **`886`** total).
- Remaining **`13`** (`6` rejected: `5` unlinked Open Library IDs + `1` landscape `the-very-hungry-caterpillar`; `7` unresolved `null`s incl. unreleased `the-winds-of-winter`) are tracked in `reports/batch18-books-remainder-still-missing.json` and [`docs/BATCH18_MISSING_COVERS_WORKFLOW.md`](docs/BATCH18_MISSING_COVERS_WORKFLOW.md).

### Exclusions / Notes from Live Dedup
- `batch11-movies`: `0` dupes, `30` cross-category slugs renamed to `*-film`.
- `batch12-tv-series`: `5` live IMDb dupes (`house-m-d`, `daredevil`, `moon-lovers-scarlet-heart-ryeo`, `the-punisher`, `el-internado`), `3` intra-batch dupes (`the-killing-tv`, `mission-impossible-tv`, `dracula-tv`), `5` failed covers (`sherlock-holmes-tv`, `mighty-morphin-power-rangers`, `power-rangers-mystic-force`, `weakest-link`, `power-rangers-s-p-d`), `35` cross-category slugs renamed to `*-tv`.
- `batch13-video-games`: `3` dupes, `25` failed covers, `8` renamed.
- `batch14-manga`: `4` dupes + `3` live SHA-256 dupes excluded (`hunter-hunter`, `spy-family`, `uzumaki`), `2` failed covers, `9` renamed; `mal_manga_id` namespaced as `manga-<id>` (zero collisions with anime).
- `batch15-anime`: `1` dupe + `1` live SHA-256 dupe excluded (`your-name-anime`), `0` failed covers, `16` renamed; `mal_anime_id` namespaced as `anime-<id>` (zero collisions with manga).
- `batch16-comics` (v3): replaced broken `09_comics_1000` (927 null covers + character stubs like `Hulk`) with `staging/gemini-handoff/v3_fixes/comics-curated-verified.json` (`600/600` verified, zero stubs, `8` renamed).

### Local Working Tree Notes
- `docs/BATCH18_MISSING_COVERS_WORKFLOW.md` — reviewable enrichment runbook for the `246` missing Batch 18 book covers.
- `docs/SYNOPSIS_QUALITY_AUDIT_REPORT.md` — live 10-category synopsis quality audit (`10,051` works, `0` empty) and prioritized P0–P3 remediation plan.
- `scripts/ingest/prepare-batch18-remainder.ts` — read-only-against-DB local cover verifier & staging helper for the `246` missing books.
- `?? reports/` (artwork verification & missing-covers reports — do NOT commit)
- `?? scripts/artwork/output/` (do NOT commit)
- `AGENTS.md` (leave untouched if modified in editor)

### Key Downloaded Archive Locations (Reference)
- `staging/gemini-handoff/` — extracted from `kroma-antigravity-all-in-one-handoff.zip` (all 13 numbered packs)
- `staging/gemini-handoff/02_03_v2/` — extracted from `kroma-toolkit-ui-v2.zip` (already installed into `scripts/ingest/` and `src/`)
- `staging/gemini-handoff/v3_fixes/` — extracted from `kroma-comics-and-connections-v3.zip` (`batch-cross-media-connections-v3-staged.sql`, `comics-curated-verified.json`, `connections-v3-report.md`)
- Note: `scripts/ingest/output/openlibrary-books-batch10-media-assets-staged.sql` conflict clause was also fixed (`(work_id, asset_id, asset_role)`).

---

## 6. Known Issues, Errors Encountered & Resolutions

1. **`work_media_assets` ON CONFLICT error (`42P10`):** PK is `(work_id, asset_id, asset_role)`. Fixed in both `e_media_links_01.sql`, `openlibrary-books-batch10-media-assets-staged.sql`, and `universal_batch_sql_builder.ts`.
2. **`external_identifiers_provider_check`:** Live DB rejects providers outside `['anilist','tmdb','igdb','openlibrary','musicbrainz','wikidata','vndb','isbn','imdb','mal']`. `universal_batch_sql_builder.ts` now maps/drops unsupported providers cleanly, which is why `batch13`–`15` dropped `steam`/`ann` and `batch16`/`17`/`19` emit `24`/`0`/`0` `external_identifiers`. Optional: widen CHECK constraint to add `'apple_books'`, `'apple_podcast'`, `'steam'` if desired.
3. **`batch18-books` artwork 404s (RESOLVED 2026-12-31):** Initial pass resolved `750/996` covers (`736` Open Library + `14` Apple Books). Remainder pass via Gemini resolved **`+233 / 246`** (`is1-ssl.mzstatic.com` portrait JPEGs, `13/13` SQL audit, `+59` verified connections) → **`983 / 996`** live (**`1,175`** total published books). Only **`13`** (`6` rejected + `7` unresolved incl. unreleased `the-winds-of-winter`) remain in `reports/batch18-books-remainder-still-missing.json`.
4. **Synopses quality audit, P0, P1 (incl. Steam retry), P2a+P2b+P2c Books, P3 Music cleanup & P3b Non-Music Gemini completion COMPLETED (2026-12-31):** See [`docs/SYNOPSIS_QUALITY_AUDIT_REPORT.md`](docs/SYNOPSIS_QUALITY_AUDIT_REPORT.md). **P0** fixed `161` repeated-clause defects. **P1** enriched **`3,955 / 4,042`** official API descriptions (`movies` `980/981`, `tv-series` `571/573`, `anime` `758/772`, `manga` `918/927`, `video-games` `728/789` after `+57` Steam retry). **P2a+P2b Books** enriched `516` (Open Library) + `175` (Gemini). **P2c+P3b Non-Music** (`enrich-synopsis-p2-books.ts` + `apply-synopsis-gemini-batch.ts`) enriched `6` Batch 18 remainder books via Open Library and **`308 / 313`** remaining non-music stubs via Gemini (`books` `210`, `video-games` `61`, `comics` `20`, `anime` `10`, `manga` `4`, `tv-series` `2`, `movies` `1`; `5` honest niche-manga nulls). **P3 Music** stripped **`699 / 722`** redundant boilerplate suffixes (`23` preserved). Across all **`10,284`** live works: **8/9 non-music categories have `0` `<60`-char stubs** (`manga` `5` honest nulls); `empty=0`, `raw_urls=0`, `html_or_entity_noise=0`, `spoiler_markers=0`, `repeated_clauses=0`; rich (`120+` chars) **`7,087` (`68.9%`)**, `60–119` **`2,394`**, `<60` **`803`** (`music` `798`, `manga` `5`).
5. **Minor ESLint warning (RESOLVED in `280d745`):** `KromaWorkCard.tsx` now uses `next/image` (`0` errors, `0` warnings).
6. **3 remaining `non-free-editorial` covers (RESOLVED 2026-12-31):** Replaced `castlevania-symphony-of-the-night` (`co53m8.jpg`), `silent-hill-2` (`co2vyg.jpg`), and `super-metroid` (`co5osy.jpg`) with official IGDB `t_cover_big_2x` covers (`license_code='official-promo'`; before-snapshot: `reports/batch7-nonfree-covers-before.json`). Live check: **`non_free_editorial = 0`**, `0` orphans, `0` SHA duplicates, all 3 `/media/<slug>` routes HTTP `200`.
7. **Music Batch 9 follow-ups (VERIFIED CLEAN 2026-12-30):** `Billie Eilish` & `ENHYPEN` spelled correctly; `not on label` absent; 5 unambiguous soundtrack credits already applied; remaining 26 music works without creators are true Various Artists compilations.
8. **`AudioPreviewPlayer` wired onto `/media/[slug]` (shipped in `280d745`).** `CategoryDiscoveryBar`, `CrossMediaGraph`, and `KromaWorkCard` are route-fixed (`/media/`), lint-clean, and ready to integrate into Explore/detail views when desired.
9. **Bulk SQL import blocker (RESOLVED 2026-12-31):** Added `DATABASE_URL` locally in gitignored `.env.local`, installed `pg` + `@types/pg`, built `scripts/ingest/run-staged-batches.ts`, and executed all **25 chunks + Connections v3** with zero AI tokens and full transactional audit gates. *(Security recommendation: rotate the Supabase DB password once convenient since it was pasted in chat.)*

---

## 7. Recommended Next Steps (Priority Order)

1. **Rotate the Supabase database password** in Dashboard → Project Settings → Database and update local `.env.local` (security hygiene after sharing it in chat).
2. **Batch 18 missing book covers (`+233 / 246` live → `10,284` published, `886` verified connections) — COMPLETED 2026-12-31.** Only **`13`** remain (`6` rejected + `7` unresolved incl. unreleased `the-winds-of-winter`) in `reports/batch18-books-remainder-still-missing.json`. See [`docs/BATCH18_MISSING_COVERS_WORKFLOW.md`](docs/BATCH18_MISSING_COVERS_WORKFLOW.md).
3. **Synopsis P0 (`161`), P1 (`3,955`), P2a/b/c Books (`697`), P3 Music Cleanup (`699`), P3b Non-Music (`308 / 313`), & P3c Music (`816 / 821`) — COMPLETED 2026-12-31.** `9/10` categories now have **`0`** `<60`-char stubs (`manga` `5` + `music` `5` honest nulls; `released_in_tpl = 0`; baseline `120+` chars: **`7,903 / 10,284` = `76.8%`**).
4. **Final `3` `non-free-editorial` Batch 7 game covers — COMPLETED 2026-12-31 (`non_free_editorial = 0`).**
5. **70,000+ Catalogue Expansion Goal — COMPLETED 2026-12-31 (`71,168` published works, `10,204` verified connections, `297 MB` DB size):**
   - Built reusable resilient expansion toolkit (`scripts/ingest/expand-70k-common.ts`, `expand-tmdb-70k.ts`, `expand-anilist-70k.ts`, `expand-itunes-70k.ts`, `expand-steam-70k.ts`, `expand-music-wiki-70k.ts`) using short-lived `withFreshDbClient` connections, bulk `jsonb_to_recordset` SQL, sorted deadlock-safe upserts, HTTP-200 verified artwork + SHA-256 dedup, and a `440 MB` DB hard-stop guard.
   - Deployed `CrossMediaGraph` editorial interactive lineage map and `get_category_genres` RPC (`supabase/migrations/0002_get_category_genres_rpc.sql`, commit `c4bc46c`).
   - All integrity gates passed: `unpublished=0`, `missing_primary_cover=0`, `orphan_media_assets=0`, `duplicate_slugs=0`, `duplicate_sha256=0`, `empty_synopses=0`, `non_free_editorial=0`, `self_loop_connections=0`, `ai_connections=16`, `works_slug_key` `EXPLAIN ANALYZE` `4.26 ms`.
6. **Production 71K Query Timeout & Caching Fix — COMPLETED 2026-12-31 (Migrations `0003` + `0004`, DB `331 MB`):**
   - Root cause: Supabase `anon` role enforces `statement_timeout = 3s`; at 71,168 works unindexed featured/trending/sort queries (`3.8s–17.4s`), live `get_category_genres(NULL)` (`21.7s` cold), non-`LEAKPROOF` RLS blocking GIN search (`6.0s`), and unbounded sibling joins caused React `#441` / `Archive Unavailable` error screens inside HTTP `200` shells.
   - Applied [`supabase/migrations/0003_scale_70k_indexes_and_stats.sql`](supabase/migrations/0003_scale_70k_indexes_and_stats.sql) (partial featured/trending indexes + composite explore sort indexes) and [`supabase/migrations/0004_stats_tables_and_filtered_search_rpc.sql`](supabase/migrations/0004_stats_tables_and_filtered_search_rpc.sql) (RLS-protected `category_stats` + `category_genre_stats` summary tables, `INCLUDE (id)` covering sort indexes, `SECURITY INVOKER` `get_category_counts()`/`get_category_genres()`, privileged `refresh_catalogue_stats()`, and `SECURITY DEFINER` `query_work_ids_filtered()` pushing `@@` into GIN `idx_works_search_vector`).
   - Updated `src/lib/repositories/supabase-media-repository.ts` (RPC counts/total, paginated `getGenres` fixing 1,000-row truncation → all `1,494` genres, `queryWorks` via `query_work_ids_filtered` for genre/search and `category_id` without `{ count: "exact" }` for browse, `getRelatedWorks` by `category_id`, `getSharedEntityWorks` bounded at `max(limit*4, 24)`).
   - Added Next.js `"use cache"` (`cacheLife("hours")`) wrappers (`getCachedCategoryCounts`, `getCachedGenres`, `getCachedHomeData`, `getCachedWorkPageData`) across `request-cache.ts`, `index.ts`, `src/app/page.tsx`, `src/app/explore/page.tsx`, and `src/app/media/[slug]/page.tsx`.
   - Verified post-migration live REST `anon` RPC timings: `get_category_counts` `811 ms` (cold), `get_category_genres(null)` paginated `1,494` rows, `genre=Drama` `1,085 ms` (`10,054`), `movies+Drama` `485 ms` (`2,553`), `search=batman` `567 ms` (`625`), `search=love` `843 ms` (`1,000` cap), `movies+batman` `246 ms` (`30`). `tsc` `0`, `eslint` `0/0`, `test:ingest` `44/44`, `next build` `55/55` (`/` static `1h/1d`, `/explore` PPR `1h/1d`).
7. **71K UI Polish & Stats Auto-Refresh — COMPLETED 2026-12-31:**
   - Replaced misleading `0.0 /10` ratings on the `41,088` unrated works (`rating_score IS NULL`) with `NR Unrated` on `/media/[slug]` and clean omitted/dash ratings on `MediaCard`, `HeroShowcase`, and `/explore` index view.
   - Hid empty cobalt `Critical Note` boxes (`71,061` works lack `editorial_note`), floating `“` pull-quote glyphs (`62,410` lack `tagline`), and dangling `//` / `·` / `0` metadata separators; added synopsis fallback excerpts on `MediaCard`.
   - Fixed `/explore` 5-digit counter spacing (`71,168` comma-formatted in `lg:col-span-5` box), tightened desktop tab strip so all 12 tabs incl. `Saved` fit cleanly, extended `CategoryBento` Roman numerals to `I–XV`, and formatted counts with `toLocaleString("en-US")` across Home & Explore.
   - Added non-fatal `refreshCatalogueStats()` call in `scripts/ingest/expand-70k-common.ts` after publishing chunks so `category_stats` and `category_genre_stats` stay synced automatically.
8. **Production Efficiency & Latency Upgrade — COMPLETED 2026-12-31 (Migration `0005`, `vercel.json`):**
   - Co-located Vercel Fluid Compute in Tokyo via [`vercel.json`](vercel.json) (`"regions": ["hnd1"]`) next to Supabase `ap-northeast-1` (eliminating ~200 ms US-East → Tokyo DB RTT per query).
   - Applied [`supabase/migrations/0005_top_category_genres_rpc.sql`](supabase/migrations/0005_top_category_genres_rpc.sql) capping `get_category_genres()` at the top 120 populated genres per category/globally (drops ~110 KB `<option>` HTML bloat; direct rare-genre deep links preserved in `explore/page.tsx`).
   - Added slim `WORK_LIST_CARD_SELECT` + `MEDIA_ASSET_CARD_SELECT` for `queryWorks()`, added `getCachedExploreWorks()` (`"use cache"; cacheLife("hours")`) for non-search `/explore` browsing, compacted serialized card props via `compactExploreItem()`, set `images.minimumCacheTTL: 2678400` (31 days), and trimmed `Syne` font weights to `["700","800"]` with `display: "swap"`.
