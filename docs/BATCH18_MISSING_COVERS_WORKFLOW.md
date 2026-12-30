# KROMA — Batch 18 Missing Book Covers Enrichment Workflow (`246` Works)

> **Scope:** The exact **`246`** deduped Batch 18 books in `reports/batch18-books-missing-covers.json` that did not resolve covers via Open Library Work/Editions JSON or the initial Apple Books pass.
> **Current Live Baseline:** `942` published books (`192` pre-existing + `750` from Batch 18) · `10,051` total published works.
> **Target After Full Enrichment:** Up to **`1,188`** books · **`10,297`** total published works (+ additional cross-media edges when `batch-cross-media-connections-v3-staged.sql` is re-run idempotently).
> **Safety Guarantee:** Nothing modifies the live database until every cover passes HTTP/byte/dimension/SHA-256 verification, SQL audit (`13/13`), manual/automated review, and unpublished staging (`is_published = FALSE`).

---

## Step 1 — Delegate Cover Research to Gemini

Attach or reference `reports/batch18-books-missing-covers.json` (`246` items with `research_id`, `proposed_slug`, `title`, `author`, `release_year`, `openlibrary_work_id`, `wikidata_qid`) and paste this exact prompt:

```text
Task: Find authentic, verified HTTPS book cover image URLs for the 246 books in `batch18-books-missing-covers.json`.

Strict Rules:
1. Only return URLs from allowlisted hosts:
   - `is1-ssl.mzstatic.com` (preferred — Apple Books / iTunes Search API high-res portrait covers, e.g. `/1000x1000bb.jpg` or `/600x900bb.jpg`)
   - `covers.openlibrary.org` (only numeric cover IDs or verified ISBN URLs with `?default=false`, never `/b/olid/OL...W-L.jpg`)
2. Never fabricate URLs, never return stock/AI/placeholder/Wikimedia thumbnails, and never guess a cover for a different book or movie adaptation.
3. If a book has no verifiable cover URL, set `"cover_url": null` and explain briefly in `"notes"`.
4. Return ONLY valid JSON (no markdown commentary) matching this exact array schema:
[
  {
    "research_id": "KROMA-BOK-R012",
    "proposed_slug": "animal-farm",
    "cover_url": "https://is1-ssl.mzstatic.com/...",
    "source_name": "Apple Books",
    "notes": "Verified exact title & author match (George Orwell)"
  }
]
```

Save Gemini's JSON output locally to:
```
reports/batch18-books-missing-covers-enriched.json
```
*(Never commit `reports/`.)*

---

## Step 2 — Local In-Memory Verification (Zero DB Writes)

Run the dedicated verifier script:
```powershell
npx.cmd tsx scripts/ingest/prepare-batch18-remainder.ts `
  --enriched reports/batch18-books-missing-covers-enriched.json
```

What it enforces automatically:
- Rejects any `proposed_slug` or `research_id` **not** in `reports/batch18-books-missing-covers.json` (prevents duplicates or overwriting any of the `750` already-live Batch 18 books or `192` earlier books).
- Checks every candidate URL with `isAllowedAuthenticArtworkUrl()` (HTTPS only, allowlisted CDN hosts only, blocked patterns rejected).
- Downloads each image in memory and verifies HTTP `200`, JPEG/PNG/WebP magic bytes, size `>= 1,500` bytes, real `width_px` / `height_px`.
- Deduplicates `sha256_hash` both within the remainder batch **and** against all `750` already-verified hashes in `reports/batch18-books-artwork-verification.json`.
- Writes ONLY local artifacts:
  - `reports/batch18-books-remainder-artwork-verification.json`
  - `reports/batch18-books-remainder-still-missing.json` (any items still unresolved)

---

## Step 3 — Build & Offline-Audit Unpublished SQL (Review Gate)

```powershell
npx.cmd tsx scripts/ingest/universal_batch_sql_builder.ts `
  --batch-name batch18-books-remainder `
  --input staging/gemini-handoff/11_books_1000/books-1000.json `
  --artwork reports/batch18-books-remainder-artwork-verification.json `
  --out-dir scripts/ingest/output/batch18-books-remainder

npx.cmd tsx scripts/ingest/universal_sql_auditor.ts `
  --sql scripts/ingest/output/batch18-books-remainder/batch18-books-remainder-staged.sql `
  --report scripts/ingest/output/batch18-books-remainder/batch18-books-remainder-staging-report.json
```

**Mandatory Review Gate before touching Supabase:**
1. Confirm offline SQL audit prints **`13/13 PASSED`**.
2. Confirm `works_staged` matches the exact number of newly passed covers (`<= 246`) and all statements emit `is_published = FALSE, is_featured = FALSE, is_trending = FALSE` with `ON CONFLICT ... DO NOTHING`.
3. Spot-check 5 sample cover URLs & dimensions in `reports/batch18-books-remainder-artwork-verification.json`.
4. Confirm zero slug / `edition_code` / `sha256_hash` collisions against live Supabase (`public.works` and `public.media_assets`).

---

## Step 4 — Safe Transactional Import, Audit & Guarded Publish

*(Uses existing local `.env.local` `DATABASE_URL` — never expose or commit it.)*

1. Execute `scripts/ingest/output/batch18-books-remainder/batch18-books-remainder-chunk-01.sql` (single `BEGIN; ... COMMIT;` transaction; staged unpublished).
2. Re-run `staging/gemini-handoff/v3_fixes/batch-cross-media-connections-v3-staged.sql` (100% idempotent `ON CONFLICT DO NOTHING` — adds only newly resolvable book edges).
3. Run live audit checks:
   - Exact unpublished `books` count matches `works_staged`.
   - `0` works missing primary cover, `0` duplicate slugs/edition codes, `0` orphan media assets, `0` self-loop connections.
4. Publish inside a guarded transaction asserting `ROW_COUNT = <works_staged>`:
   ```sql
   BEGIN;
   UPDATE public.works w
   SET is_published = TRUE, updated_at = NOW()
   FROM public.media_categories mc
   WHERE w.category_id = mc.id
     AND mc.slug = 'books'
     AND w.is_published = FALSE;
   -- Confirm ROW_COUNT equals exact works_staged before COMMIT; else ROLLBACK.
   COMMIT;
   ```
5. Smoke-test `/explore?category=books`, `/api/works?slugs=<new_slugs>`, and 3 newly published `/media/<slug>` pages on `https://kroma-phi-six.vercel.app`, then update `PROJECT_STATE.md`.

---

## Rollback Guarantee

If any check in Step 4 fails **before publishing**, simply delete `WHERE is_published = FALSE AND category_id = (SELECT id FROM public.media_categories WHERE slug = 'books')` (plus orphan `media_assets` cleanup) — zero impact on the `10,051` already-published works.
