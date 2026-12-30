# KROMA — Live Synopsis Quality Audit & Prioritized Correction Report

> **Audited:** 2026-12-31 (read-only SQL audit against live Supabase `mvfudmofuipntkdowvuv`)
> **Scope:** All **`10,051`** published works across all **10 active categories** (`0` unpublished, **`0` empty synopses**).
> **No live data was modified during this audit.**

---

## 1. Live Category Metrics

| Category | Total | Empty | `<60` chars | `60–119` chars | `120+` chars | Avg Len | Exact Repeated Clause | Template Stub (`<90`) | Primary Defect Pattern |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `tv-series` | 1,225 | 0 | **573** | 438 | 214 | 87 | 1 (`created by`) | 6 | `"2016 American television series."` |
| `movies` | 1,096 | 0 | **971** | 32 | 93 | 55 | 7 (`directed by`) | **921** | `"2008 film directed by Roland Emmerich."` |
| `video-games` | 1,087 | 0 | **773** | 202 | 112 | 66 | 12 (`developed by`) | **580** | `"2015 video game developed by Robot Gentleman."` |
| `anime` | 1,047 | 0 | **584** | 414 | 49 | 79 | 4 (`produced by`) | **322** | `"2007 anime film directed by Makoto Shinkai."` |
| `manga` | 1,040 | 0 | **889** | 102 | 49 | 61 | **138** (`by X by X`) | 5 | `"Japanese manga series by Yuzo Takada by Yuzo Takada."` |
| `music` | 1,014 | 0 | 107 | 885 | 22 | 82 | 0 | 26 | `722` append redundant `"Released in YYYY by ..."` suffix |
| `audiobooks` | 1,000 | 0 | 0 | 0 | **1,000** | **279** | 0 | 0 | Clean — **100% rich** |
| `podcasts` | 1,000 | 0 | 0 | 980 | 20 | 82 | 0 | 0 | Clean short Apple Podcasts summaries (`995` have RSS) |
| `books` | 942 | 0 | **686** | 56 | 200 | 163 | 0* | 264 | `"1968 novel by Arthur C. Clarke."` |
| `comics` | 600 | 0 | 19 | 11 | **570** | **291** | 7 (`by X by X`) | 0 | **95% rich**; only `7` dup clauses + `13` short stubs |
| **Total** | **10,051** | **0** | **4,602** | **3,120** | **2,329** | — | **169** *(+1 near-dup)* | **2,124** | — |

*\*1 transliteration near-duplicate in `books`: `one-day-in-the-life-of-ivan-denisovich` (`"1962 novel by Alexander Solzhenitsyn by Aleksandr Solzhenitsyn."`).*

### False-Positive / Benign Signal Notes
- **`spy-x-family-manga` (`<Twilight>`):** Triggered the `<[^>]+>` HTML regex solely because `"codenamed <Twilight>"` is an in-story character alias. **NOT an HTML defect — leave untouched.**
- **Broad `double_by` regex (`\mby\M...\mby\M`):** Matches `571` rows (`anime` 287, `manga` 177, `books` 37, `video-games` 22, `comics` 15, `audiobooks` 13, `movies` 10, `tv-series` 7, `music` 2, `podcasts` 1). Most anime/audiobook/book hits are valid prose (e.g., `"film by X produced by Y"`, `"narrated by X, written by Y"`). Only the **169 exact repeated clauses + 1 transliteration duplicate** are guaranteed defects.

---

## 2. Prioritized Correction Plan (P0 → P3)

### P0 — Guaranteed Defects (**COMPLETED 2026-12-31**: `161` Fixed, `10` Deferred to P1)
Visible typos that looked broken on live `/media/<slug>` pages — **executed safely via `scripts/ingest/fix-synopsis-p0.ts`** (before-snapshot saved to `reports/synopsis-backups/p0-before-snapshot.json`, parameterized guarded `UPDATE ... WHERE slug = ... AND synopsis = ...` inside one transaction; `doraemon` caught during independent spot-check because of middle-initial period `F.` and fixed in the same pass):
- **Fixed (`161` rows verified, `0` exact `"by X by X"` remaining even with periods):**
  - `manga` (`139` rows): exact `"by <Author> by <Author>"` (incl. `doraemon`, `hirayasumi`, `33-eyes`, `a-bride-s-story`, `a-distant-neighborhood`).
  - `comics` (`7` rows): exact `"by <Author> by <Author>"` (incl. `garfield`, `bea-wolf`, `sin-city`, `strangers-in-paradise`).
  - `video-games` (`6` rows): same-entity/corporate-suffix duplicates (`guardians-of-the-galaxy`, `minecraft-dungeons`, `palworld`, `sea-of-thieves`, `super-bomberman-r`, `tales-of-berseria`).
  - `movies` (`5` rows): subset/diacritic/abbreviation duplicates (`avengers-endgame-film`, `captain-america-civil-war`, `chinatown`, `the-impossible`, `the-secret-in-their-eyes`).
  - `anime` (`2` rows): exact `"produced by ..."` duplicates (`my-oni-girl`, `yu-gi-oh-vrains`).
  - `tv-series` (`1` row): subset creator duplicate (`thunderbirds`).
  - `books` (`1` row): transliteration duplicate (`one-day-in-the-life-of-ivan-denisovich`).
- **Intentionally Skipped & Deferred to P1 (`10` distinct-entity / conflicting-credit rows):**
  - `anime` (`2`): `fairy-tail-the-movie-dragon-cry` (`A-1 Pictures` vs `Kodansha`), `fairy-tail-the-movie-phoenix-priestess` (`A-1 Pictures` vs `Shochiku`).
  - `movies` (`2`): `a-minecraft-movie` (`Jared Hess` vs `Peter Sollett`), `venom-the-last-dance` (`Lin Ziola` vs `Kelly Marcel`).
  - `video-games` (`6`): `beneath-a-steel-sky`, `knights-of-honor`, `need-for-speed-heat`, `quake-4`, `ristar`, `team-sonic-racing`.

---

### P1 — API-Backed Short Stubs (**COMPLETED 2026-12-31**: `3,898 / 4,042` Updated, `144` Skipped, `0` Failed)
Executed via [scripts/ingest/enrich-synopsis-p1.ts](file:///c:/Users/musam/.gemini/antigravity/scratch/kroma/scripts/ingest/enrich-synopsis-p1.ts) with immutable before-snapshots (`reports/synopsis-backups/p1-<category>-before.json`), HTML/entity/spoiler sanitization, single-transaction guarded `UPDATE`s, and zero LLM tokens. All **10** deferred P0 repeated-role rows were resolved cleanly (`repeated_role_remaining = 0`).

| Category | Source API | Attempted | Updated | Skipped | Failed | `<60` Before → After | `120+` Before → After | Avg Len Before → After |
|---|---|---:|---:|---:|---:|---|---|---|
| `movies` | TMDB | 981 | **980** | 1 | 0 | `971` → **`1`** | `93` → **`1,025`** | `55` → **`270`** |
| `tv-series` | TMDB | 573 | **571** | 2 | 0 | `573` → **`2`** | `214` → **`741`** | `87` → **`201`** |
| `anime` | AniList | 772 | **758** | 14 | 0 | `584` → **`10`** | `49` → **`794`** | `79` → **`404`** |
| `manga` | AniList | 927 | **918** | 9 | 0 | `889` → **`9`** | `49` → **`953`** | `61` → **`448`** |
| `video-games` | Steam Store | 789 | **728** | 61* | 0 | `773` → **`61`** | `112` → **`766`** | `66` → **`187`** |
| **Total** | — | **4,042** | **3,955** | **87** | **0** | **`3,790` → `83`** | **`517` → `4,279`** | — |

*\*Initial pass updated `671` (`61` hit Steam's 200-req/5-min rate limit). Disk-cached retry fetched only those `61` uncached IDs in 40s (`rate_limited=0`), adding **`+57`** → **`728 / 789` (`92.3%`)** total (`61` skipped with no usable Steam English description).*

**Post-P1, Post-P2 (Open Library + Gemini) & Post-P3 (Music) Catalogue-Wide Live Verification (`10,051` Published Works):**
- `empty_synopsis`: **`0`** · `spoiler_markers`: **`0`** · `raw_urls`: **`0`** · `html_or_entity_noise`: **`0`** (excluding benign `<Twilight>` on `spy-x-family-manga`) · `exact_by_dup`: **`0`** · `repeated_role_remaining`: **`0`** · `unpublished`: **`0`**.
- Rich (`120+` chars): **`2,329` → `6,770` (`67.4%`, `+4,441`)** · `60–119` chars: **`3,120` → `2,380`** · Short (`<60` chars): **`4,602` → `901`** *(including `books`: **`0`**, `audiobooks`: **`0`**, `podcasts`: **`0`**; concise `music` stubs make up `798` of `901` after removing redundant boilerplate suffixes).*

*(Post-run optimization: `enrich-synopsis-p1.ts` uses bulk `unnest()` updates inside `BEGIN; ... COMMIT;` and preserves original `before.json` snapshots on retries.)*

---

### P2 — Books Official Descriptions (**COMPLETED 2026-12-31**: `516 / 691` Updated via Open Library)
Executed via [scripts/ingest/enrich-synopsis-p2-books.ts](file:///c:/Users/musam/.gemini/antigravity/scratch/kroma/scripts/ingest/enrich-synopsis-p2-books.ts) using Open Library `/works/{olid}.json` official descriptions (immutable before-snapshot: `reports/synopsis-backups/p2-books-before.json`, disk cache: `reports/synopsis-backups/p2-openlibrary-cache.json`, zero fabricated prose).
- **`books` metrics (P2a):** `<60` chars **`687` → `173`** · `120+` chars **`200` → `704`** · Avg len **`163` → `404` chars**.
- **Exported for Gemini research (`175` unresolved books):** `reports/synopsis-backups/p2-books-for-gemini.json` (`no_description_field`: `149`, `too_short_after_clean`: `16`, `bibliographic_noise`: `4`, `contains_raw_url`: `4`, `non_english_or_non_latin`: `2`).
- **Existing rich descriptions untouched:** `0` rows `≥90` chars were targeted or modified.

### P2b — Books Gemini Research Enrichment (**COMPLETED 2026-12-31**: `175 / 175` Updated, `0` Skipped, `0` Failed)
Delegated to the signed-in Gemini browser session in 3 compact TSV batches (`60 + 60 + 55 = 175`), merged to `reports/synopsis-backups/p2-books-gemini-enriched.json`, strictly validated (plain text, `261–347` chars, spoiler-free, zero HTML/Markdown/URLs/duplicates/stubs), and applied atomically via [scripts/ingest/apply-synopsis-p2-books-gemini.ts](file:///c:/Users/musam/.gemini/antigravity/scratch/kroma/scripts/ingest/apply-synopsis-p2-books-gemini.ts) (`reports/synopsis-backups/p2-books-gemini-before.json`, `p2-books-gemini-after-verification.json`, guarded SQL mirror `scripts/ingest/output/synopsis-p2-books-gemini-guarded.sql`).
- **`books` metrics post-P2b (`942` published works):** `empty_synopsis`: **`0`** · `<60` chars: **`686` → `173` → `0`** · `60–119` chars: **`63`** · `120+` chars: **`200` → `704` → `879` (`93.3%`)** · Avg len: **`163` → `404` → `454` chars**.
- **Independent verification:** `updated_last_3m` showed ONLY `books` (`175` rows); `mismatches = 0`.

---

### P2c + P3b — Batch 18 Remainder Books & All Non-Music Stubs (**COMPLETED 2026-12-31**: `+6` Open Library, `+308 / 313` Gemini, `5` Honest Nulls)
1. **P2c (Open Library official pass on `216` newly imported Batch 18 remainder books):** Executed `scripts/ingest/enrich-synopsis-p2-books.ts --apply` (before-snapshot: `reports/synopsis-backups/p2c-books-remainder-before.json`) → updated **`6 / 216`** (`matilda`, `natural-history`, `oliver-twist`, `the-murder-at-the-vicarage`, `the-white-guard`, +1); **`210`** exported with no Open Library description.
2. **P3b (Connected Gemini multi-category completion across `313` remaining non-music stubs):** Delegated in 6 compact TSV chunks (`53+53+53+53+53+48`), merged to `reports/synopsis-backups/p3b-nonmusic-gemini-enriched.json`, validated (`273–446` chars, zero HTML/Markdown/URLs/spoilers/duplicates/stubs), and applied atomically via [scripts/ingest/apply-synopsis-gemini-batch.ts](file:///c:/Users/musam/.gemini/antigravity/scratch/kroma/scripts/ingest/apply-synopsis-gemini-batch.ts) (`reports/synopsis-backups/p3b-nonmusic-before.json`, `p3b-nonmusic-after-verification.json`, `p3b-nonmusic-still-unresolved.json`, guarded SQL mirror `scripts/ingest/output/synopsis-p3b-nonmusic-guarded.sql`).
   - **Updated (`308 / 313`, `mismatches = 0`):** `books` **`210`**, `video-games` **`61`**, `comics` **`20`**, `anime` **`10`**, `manga` **`4`**, `tv-series` **`2`**, `movies` **`1`**.
   - **Honest `null`s skipped (`5`, niche manga):** `home-at-the-horizon`, `minna-agechau`, `nijitte-monogatari`, `platanus-no-mi`, `tsuwamonogatari`.
   - **Write-scope check (`updated_last_3m`):** `0` `music`, `audiobooks`, or `podcasts` rows touched.

### Current Verified Live Synopsis Table (All `10,284` Published Works, 2026-12-31)

| Category | Total | `<60` chars | `60–119` chars | `120+` chars | Avg Len | `dup_by` |
|---|---:|---:|---:|---:|---:|---:|
| `anime` | 1,047 | **0** | 243 | **804** | 407 | 0 |
| `audiobooks` | 1,000 | **0** | 0 | **1,000** | 279 | 0 |
| `books` | 1,175 | **0** | 77 | **1,098** | 433 | 0 |
| `comics` | 600 | **0** | 10 | **590** | 302 | 0 |
| `movies` | 1,096 | **0** | 70 | **1,026** | 270 | 0 |
| `podcasts` | 1,000 | **0** | 980 | **20** | 82 | 0 |
| `tv-series` | 1,225 | **0** | 482 | **743** | 202 | 0 |
| `video-games` | 1,087 | **0** | 260 | **827** | 205 | 0 |
| `manga` | 1,040 | **5** | 78 | **957** | 449 | 0 |
| `music` | 1,014 | **5** | 171 | **838** | **246** | 0 |
| **Total** | **10,284** | **10** | **2,371** | **7,903 (`76.8%`)** | — | **0** |

*Hygiene: `unpublished=0` · `empty_synopsis=0` · `spoiler_markers=0` · `raw_urls=0` · `html_or_entity_noise=0` (excluding benign `<Twilight>` on `spy-x-family-manga`) · `exact_by_dup=0` · `repeated_role_remaining=0`.*

---

### P3 (Music) — Redundant Suffix Cleanup (**COMPLETED 2026-12-31**: `699 / 722` Updated, `23` Preserved, `0` Failed)
Executed via [scripts/ingest/fix-synopsis-p3-music.ts](file:///c:/Users/musam/.gemini/antigravity/scratch/kroma/scripts/ingest/fix-synopsis-p3-music.ts) with an immutable before-snapshot (`reports/synopsis-backups/p3-music-before.json`), row-by-row report (`reports/synopsis-backups/p3-music-report.json`), post-commit readback (`reports/synopsis-backups/p3-music-after-verification.json`), reviewable guarded SQL mirror (`scripts/ingest/output/synopsis-p3-music-cleanup-guarded.sql`), and a single atomic `BEGIN; ... COMMIT;` bulk `unnest()` transaction asserting exact `rowCount = 699`.

- **Classification across all `722` matching `music` works (`Released in YYYY by ...`):**
  - **Updated (`699`):** `exact_year_and_artist` **`664`**, `verified_alias_or_typo` **`29`** *(also removed suffix typos such as `Billie Eillish` ×2 and `Enhypens` ×2)*, `diff_year_same_artist` **`6`** *(removed conflicting reissue/mismatched suffix years while preserving historical release year in prefix)*.
  - **Intentionally skipped & preserved (`23`):** `prefix_missing_artist` **`15`**, `prefix_missing_year` **`4`**, `prefix_missing_year_and_artist` **`3`**, `distinct_composer_credit` **`1`** (`amy`: `Amy Winehouse` vs `Antonio Pinto`).
- **`music` before → after metrics (`1,014` published works):**
  - `Released in YYYY by` suffixes: **`722` → `23`** (exact skipped count)
  - Empty synopses: **`0` → `0`**
  - `<60` chars: **`107` → `798`** · `60–119` chars: **`885` → `194`** · `120+` chars: **`22` → `22`**
  - Avg len: **`82` → `49` chars** *(avg **`48`** chars of redundant boilerplate removed per updated row; updated length range `13–40` chars)*.
  - *Note: Lower avg length and higher `<60` count reflect removal of artificial duplicated boilerplate rather than loss of meaningful description text.*
- **Independent verification:** Row-by-row snapshot parity check passed (`722/722`, `699` exact updates, `23` byte-for-byte unchanged skips, `0` empty/corrupted/residual). Only `music` rows (`699`) were updated in the run window.

---

### P3c — Music Gemini Synopsis Completion (**COMPLETED 2026-12-31**: `816 / 821` Updated, `5` Honest Nulls, `0` Failed)
Delegated all **`821`** remaining `music` stubs (`798` `<60`-char + `23` preserved `Released in YYYY by ...` rows) to the signed-in Gemini browser session in 14 compact TSV chunks (`13 × 60 + 41`), rotating to a fresh Gemini tab every 3 chunks. Merged to `reports/synopsis-backups/p3c-music-gemini-enriched.json` (`821/821` unique slugs, `0` missing/extra; remapped 1 minor slug typo at Chunk 11 index 45: `staying-alive-the-original-movie-soundtrack` → `staying-alive-the-original-motion-picture-soundtrack`).
- **Applied atomically** via [scripts/ingest/apply-synopsis-gemini-batch.ts](file:///c:/Users/musam/.gemini/antigravity/scratch/kroma/scripts/ingest/apply-synopsis-gemini-batch.ts) (`--allow-music`; immutable before-snapshot `reports/synopsis-backups/p3c-music-before.json`, guarded SQL mirror `scripts/ingest/output/synopsis-p3c-music-guarded.sql`): **`updated = 816`**, **`verified_updated = 816`**, **`verified_skipped = 5`**, **`mismatches = 0`**.
- **Honest `null`s skipped (`5`, unverified/2026 releases):** `a-mentaridade`, `arirang`, `bully`, `deadline`, `you-seem-pretty-sad-for-a-girl-so-in-love`.
- **Verified live `music` metrics (`1,014` published works):** `empty_syn = 0` · `released_in_tpl = 0` · `<60` chars: `798` → **`5`** · `60–119` chars: `194` → **`171`** · `120+` chars: `22` → **`838` (`82.6%`)** · avg len: `49` → **`246` chars**.
- **Catalogue-wide milestone (`10,284` baseline before 70K expansion):** **9/10 categories now have `0` `<60`-char stubs** (`manga` `5`, `music` `5` honest nulls); rich (`120+` chars) rose to **`7,903 / 10,284` (`76.8%`)**.

---

### P3 — Remaining Optional Polish (Not Started)
- **`podcasts` (`980` rows `60–119` chars):** Already readable Apple Podcasts summaries; optionally enrich from each work's `attributes.rss_feed_url` `<description>` where clean and non-promotional.
- **`music` (`5` honest nulls) & `manga` (`5` honest nulls):** Leave unverified/unreleased titles untouched until verifiable sources exist.
- **`audiobooks` (`1,000` rows, avg `279` chars):** No action needed.

---

## 3. Mandatory Safeguards for Every Future Synopsis Update

1. **Before-snapshot first:** Export `{ slug, old_synopsis }` to `reports/synopsis-backups/<batch>-before.json` before applying any update (enables instant rollback).
2. **Never overwrite curated rich synopses:** Only target rows matching the exact `old_synopsis` (and skip any existing synopsis `>= 120` chars unless fixing a verified P0 duplication defect).
3. **Guarded transactions:** Wrap updates in `BEGIN; ... COMMIT;` using:
   ```sql
   UPDATE public.works
   SET synopsis = '<cleaned_text>', updated_at = NOW()
   WHERE slug = '<slug>' AND synopsis = '<expected_old_synopsis>';
   ```
   and assert exact affected `ROW_COUNT` before `COMMIT`.
4. **Sanitization checks:** Strip HTML tags/entities, AniList spoilers/Markdown, trailing truncation artifacts, and verify no newly introduced `"by X by X"` duplications before committing.
5. **Post-update spot checks:** Verify 5 updated `/media/<slug>` pages per category on `https://kroma-phi-six.vercel.app`.
