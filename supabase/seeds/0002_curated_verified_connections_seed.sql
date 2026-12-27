-- ============================================================================
-- KROMA — Phase B, Stage 1: Counterpart Works & Verified Connections Seed
-- File:    supabase/seeds/0002_curated_verified_connections_seed.sql
-- Prereq:  supabase/migrations/0001_initial_schema.sql
--          supabase/seeds/0001_curated_28_works_seed.sql
-- Target:  PostgreSQL 15+ (Supabase) — Execute manually in Supabase SQL Editor
--
-- SAFETY & REVIEW NOTES:
--   • Strictly separate from supabase/migrations/ (no schema, RLS, or grant edits).
--   • Wrapped in BEGIN ... COMMIT (atomic: all-or-nothing).
--   • ZERO destructive statements (no DROP, TRUNCATE, or DELETE).
--   • Idempotent: uses ON CONFLICT ... DO NOTHING so existing works and rows
--     from 0001_curated_28_works_seed.sql are NEVER overwritten or duplicated.
--   • Does NOT touch generated column works.search_vector.
--   • Does NOT insert into ai_connections, ai_work_embeddings, or any of the
--     5 internal ingestion/AI tables.
--   • Counterpart works intentionally set is_featured = FALSE, is_trending = FALSE
--     so existing homepage featured/trending shelves remain unchanged.
--   • Counterpart works intentionally omit media_assets rows until licensed/CC0
--     artwork is curated; KROMA renders its archival print plate fallback cleanly.
--
-- EXPECTED NEW ROW COUNTS (8 tables touched = 121 new rows total):
--   1. creators             :  7  (reuses denis-villeneuve, naoki-urasawa)
--   2. organizations        :  1  (reuses madhouse, remedy-entertainment)
--   3. works                : 12  (total published works: 28 -> 40)
--   4. work_creators        :  9
--   5. work_organizations   :  4
--   6. work_genres          : 31
--   7. work_tags            : 43
--   8. verified_connections : 14  (11 directed, 3 bidirectional same_universe)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. NEW CREATORS (7 rows) & NEW ORGANIZATION (1 row)
--    Existing creators/orgs reused directly: denis-villeneuve, naoki-urasawa,
--    madhouse, remedy-entertainment
-- ============================================================================
INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('kanehito-yamada', 'Kanehito Yamada', NULL, 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('tsukasa-abe', 'Tsukasa Abe', NULL, 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('frank-herbert', 'Frank Herbert', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('ridley-scott', 'Ridley Scott', NULL, 'GB', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('philip-k-dick', 'Philip K. Dick', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('gareth-edwards', 'Gareth Edwards', NULL, 'GB', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('ted-chiang', 'Ted Chiang', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('cd-projekt-red', 'CD Projekt Red', NULL, 'developer', 'PL')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. COUNTERPART WORKS (12 rows; ON CONFLICT DO NOTHING preserves existing rows)
-- ============================================================================
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'frieren-beyond-journeys-end-manga',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Frieren: Beyond Journey''s End (Manga)',
  '葬送のフリーレン',
  'Frieren: Beyond Journey''s End (Manga)',
  'MNG · 005',
  2020, NULL, NULL, 'JP', 'ja', 'ongoing',
  '13+ Volumes', 9.2, NULL,
  'The quiet aftermath of a completed legend, serialized in ink.',
  'Written by Kanehito Yamada and illustrated by Tsukasa Abe, the manga follows elven mage Frieren as she retraces the route of her former party decades after defeating the Demon King.',
  'Original serialized manga source for Madhouse''s 2023 anime adaptation.',
  '{"artwork":{"accentFrom":"#1E3A5F","accentTo":"#0B1120","glow":"#93C5FD","motif":"constellation"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'dune-novel',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Dune',
  NULL,
  'Dune',
  'BOK · 005',
  1965, NULL, NULL, 'US', 'en', 'classic',
  '658 Pages', 9.4, NULL,
  'Ecology, prophecy, and empire on a single desert world.',
  'Frank Herbert''s landmark science fiction novel chronicles young Paul Atreides as his noble house is drawn into the political and ecological struggle over Arrakis and the spice melange.',
  'Foundational 1965 novel adapted across Denis Villeneuve''s two-part film cycle.',
  '{"artwork":{"accentFrom":"#8C4A1C","accentTo":"#1C1008","glow":"#E5B567","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'dune-part-one',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Dune: Part One',
  NULL,
  'Dune: Part One',
  'FLM · 005',
  2021, NULL, NULL, 'US', 'en', 'completed',
  '2h 35m', 8.9, NULL,
  'A noble house descends onto a world shaped by sand and myth.',
  'Directed by Denis Villeneuve, the first chapter of the two-part adaptation brings House Atreides to the desert planet Arrakis amid Imperial intrigue and betrayal.',
  'First film adaptation entry covering the opening half of Frank Herbert''s 1965 novel.',
  '{"artwork":{"accentFrom":"#7C4A22","accentTo":"#120C07","glow":"#E5B567","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'blade-runner',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Blade Runner',
  NULL,
  'Blade Runner',
  'FLM · 006',
  1982, NULL, NULL, 'US', 'en', 'classic',
  '1h 57m', 9.3, NULL,
  'Neon rain and manufactured memory in 2019 Los Angeles.',
  'Ridley Scott''s neo-noir landmark follows blade runner Rick Deckard as he is ordered to retire four fugitive bioengineered replicants in a rain-drenched future metropolis.',
  'Direct cinematic bridge between Philip K. Dick''s 1968 novel and Denis Villeneuve''s 2017 sequel.',
  '{"artwork":{"accentFrom":"#1B3A4B","accentTo":"#0B0F14","glow":"#60A5FA","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'do-androids-dream-of-electric-sheep',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Do Androids Dream of Electric Sheep?',
  NULL,
  'Do Androids Dream of Electric Sheep?',
  'BOK · 006',
  1968, NULL, NULL, 'US', 'en', 'classic',
  '210 Pages', 8.9, NULL,
  'Empathy tested against the fragile boundary of the artificial.',
  'Set in a dust-choked post-war San Francisco, Philip K. Dick''s novel follows bounty hunter Rick Deckard tracking escaped Nexus-6 androids while questioning what separates human feeling from imitation.',
  'Source novel for Ridley Scott''s 1982 film Blade Runner.',
  '{"artwork":{"accentFrom":"#3A2E47","accentTo":"#0E0B14","glow":"#A5B4FC","motif":"prism"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'cyberpunk-2077',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'Cyberpunk 2077',
  NULL,
  'Cyberpunk 2077',
  'GME · 005',
  2020, NULL, NULL, 'PL', 'en', 'completed',
  '60+ Hours', 8.8, NULL,
  'Night City promises immortality and charges in identity.',
  'CD Projekt Red''s open-world role-playing game casts players as mercenary V navigating corporate warfare, cybernetic obsession, and fractured memory across the sprawling districts of Night City.',
  'Original video game universe anchoring Studio Trigger''s spin-off series Cyberpunk: Edgerunners.',
  '{"artwork":{"accentFrom":"#5A1846","accentTo":"#0B0614","glow":"#F472B6","motif":"prism"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'rogue-one',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Rogue One: A Star Wars Story',
  NULL,
  'Rogue One: A Star Wars Story',
  'FLM · 007',
  2016, NULL, NULL, 'US', 'en', 'completed',
  '2h 13m', 8.6, NULL,
  'Rebellion built from ordinary hands and borrowed time.',
  'Directed by Gareth Edwards, a makeshift Rebel squad—including intelligence officer Cassian Andor—undertakes a desperate mission to steal the architectural plans for the Empire''s Death Star.',
  'Feature film whose events directly follow Tony Gilroy''s prequel series Andor.',
  '{"artwork":{"accentFrom":"#22303C","accentTo":"#0B0F14","glow":"#93C5FD","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'monster-anime',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Monster (Anime)',
  'モンスター',
  'Monster (Anime)',
  'ANM · 005',
  2004, NULL, 2005, 'JP', 'ja', 'classic',
  '74 Episodes', 9.2, NULL,
  'One ethical choice reverberates across post-Cold War Europe.',
  'Madhouse''s faithful 74-episode adaptation follows neurosurgeon Kenzo Tenma as he pursues the enigmatic young man whose life he once chose to save over a prominent politician''s.',
  'Long-form anime adaptation of Naoki Urasawa''s serialized thriller manga.',
  '{"artwork":{"accentFrom":"#2B2825","accentTo":"#0E0D0C","glow":"#D6D3D1","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'pluto-manga',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Pluto (Manga)',
  'プルートウ',
  'Pluto (Manga)',
  'MNG · 006',
  2003, NULL, 2009, 'JP', 'ja', 'classic',
  '8 Volumes', 9.1, NULL,
  'A noir reimagining of machine grief in eight bound volumes.',
  'Created by Naoki Urasawa with Takashi Nagasaki, the manga reimagines Osamu Tezuka''s Astro Boy arc "The Greatest Robot on Earth" as a geopolitical detective mystery starring Europol robot Gesicht.',
  'Original eight-volume manga source for Studio M2''s 2023 anime series.',
  '{"artwork":{"accentFrom":"#27273F","accentTo":"#090A12","glow":"#A5B4FC","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'story-of-your-life',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Story of Your Life',
  NULL,
  'Story of Your Life',
  'BOK · 007',
  1998, NULL, NULL, 'US', 'en', 'classic',
  '56 Pages', 9.1, NULL,
  'Learning an alien language reshapes how memory unfolds.',
  'Ted Chiang''s Nebula Award-winning novella pairs a linguist''s effort to decipher an extraterrestrial written language with intimate reflections on causality, loss, and foreknowledge.',
  'Original 1998 novella adapted into Denis Villeneuve''s 2016 film Arrival.',
  '{"artwork":{"accentFrom":"#2A3A3D","accentTo":"#0B1012","glow":"#93C5FD","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'alan-wake',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'Alan Wake',
  NULL,
  'Alan Wake',
  'GME · 006',
  2010, NULL, NULL, 'FI', 'en', 'classic',
  '12 Hours', 8.5, NULL,
  'A novelist writes his way into the darkness beneath Cauldron Lake.',
  'Remedy Entertainment''s episodic psychological thriller follows bestselling writer Alan Wake searching for his missing wife in Bright Falls as pages of a horror manuscript he cannot remember writing come true.',
  'Original 2010 entry preceding Alan Wake 2 and linked into the Remedy Connected Universe.',
  '{"artwork":{"accentFrom":"#1C2833","accentTo":"#090D12","glow":"#93C5FD","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'control',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'Control',
  NULL,
  'Control',
  'GME · 007',
  2019, NULL, NULL, 'FI', 'en', 'completed',
  '15 Hours', 8.9, NULL,
  'Brutalist corridors concealing anomalies inside the Oldest House.',
  'Remedy Entertainment''s supernatural action-adventure places Jesse Faden inside the shifting brutalist headquarters of the Federal Bureau of Control, where Altered World Events—including Bright Falls—are investigated.',
  'Shares canonical continuity with Alan Wake and Alan Wake 2 within the Remedy Connected Universe.',
  '{"artwork":{"accentFrom":"#4D1F1F","accentTo":"#0F0B0B","glow":"#E57373","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 3. CREATOR & ORGANIZATION CREDITS (9 work_creators, 4 work_organizations)
-- ============================================================================
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'),
  (SELECT id FROM public.creators WHERE slug = 'kanehito-yamada'),
  'author', TRUE, 0
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'),
  (SELECT id FROM public.creators WHERE slug = 'tsukasa-abe'),
  'illustrator', FALSE, 1
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-novel'),
  (SELECT id FROM public.creators WHERE slug = 'frank-herbert'),
  'author', TRUE, 0
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-part-one'),
  (SELECT id FROM public.creators WHERE slug = 'denis-villeneuve'),
  'director', TRUE, 0
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner'),
  (SELECT id FROM public.creators WHERE slug = 'ridley-scott'),
  'director', TRUE, 0
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'do-androids-dream-of-electric-sheep'),
  (SELECT id FROM public.creators WHERE slug = 'philip-k-dick'),
  'author', TRUE, 0
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'rogue-one'),
  (SELECT id FROM public.creators WHERE slug = 'gareth-edwards'),
  'director', TRUE, 0
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'pluto-manga'),
  (SELECT id FROM public.creators WHERE slug = 'naoki-urasawa'),
  'mangaka', TRUE, 0
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'story-of-your-life'),
  (SELECT id FROM public.creators WHERE slug = 'ted-chiang'),
  'author', TRUE, 0
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'),
  (SELECT id FROM public.organizations WHERE slug = 'cd-projekt-red'),
  'developer', TRUE
) ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'monster-anime'),
  (SELECT id FROM public.organizations WHERE slug = 'madhouse'),
  'studio', TRUE
) ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake'),
  (SELECT id FROM public.organizations WHERE slug = 'remedy-entertainment'),
  'developer', TRUE
) ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'control'),
  (SELECT id FROM public.organizations WHERE slug = 'remedy-entertainment'),
  'developer', TRUE
) ON CONFLICT (work_id, organization_id, role) DO NOTHING;

-- ============================================================================
-- 4. GENRES (31 rows) & TAGS (43 rows) — Reuses ONLY existing 0001 slugs
-- ============================================================================
-- frieren-beyond-journeys-end-manga
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'), (SELECT id FROM public.tags WHERE slug = 'nature'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- dune-novel
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-novel'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-novel'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-novel'), (SELECT id FROM public.genres WHERE slug = 'epic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-novel'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-novel'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-novel'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-novel'), (SELECT id FROM public.tags WHERE slug = 'legacy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- dune-part-one
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-one'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-one'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-one'), (SELECT id FROM public.genres WHERE slug = 'epic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-one'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-one'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-one'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-one'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- blade-runner
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner'), (SELECT id FROM public.genres WHERE slug = 'noir')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner'), (SELECT id FROM public.tags WHERE slug = 'neon'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner'), (SELECT id FROM public.tags WHERE slug = 'noir'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner'), (SELECT id FROM public.tags WHERE slug = 'identity'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- do-androids-dream-of-electric-sheep
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'do-androids-dream-of-electric-sheep'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'do-androids-dream-of-electric-sheep'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'do-androids-dream-of-electric-sheep'), (SELECT id FROM public.tags WHERE slug = 'identity'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'do-androids-dream-of-electric-sheep'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'do-androids-dream-of-electric-sheep'), (SELECT id FROM public.tags WHERE slug = 'ai'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- cyberpunk-2077
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'), (SELECT id FROM public.genres WHERE slug = 'rpg')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'), (SELECT id FROM public.genres WHERE slug = 'cyberpunk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'), (SELECT id FROM public.tags WHERE slug = 'neon'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'), (SELECT id FROM public.tags WHERE slug = 'cybernetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'), (SELECT id FROM public.tags WHERE slug = 'urban'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'), (SELECT id FROM public.tags WHERE slug = 'identity'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- rogue-one
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'rogue-one'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'rogue-one'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'rogue-one'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'rogue-one'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'rogue-one'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- monster-anime
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'monster-anime'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'monster-anime'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'monster-anime'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'monster-anime'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'monster-anime'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'monster-anime'), (SELECT id FROM public.tags WHERE slug = 'noir'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'monster-anime'), (SELECT id FROM public.tags WHERE slug = 'classic-feel'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- pluto-manga
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto-manga'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto-manga'), (SELECT id FROM public.genres WHERE slug = 'noir')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto-manga'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto-manga'), (SELECT id FROM public.tags WHERE slug = 'ai'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto-manga'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto-manga'), (SELECT id FROM public.tags WHERE slug = 'noir'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- story-of-your-life
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'story-of-your-life'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'story-of-your-life'), (SELECT id FROM public.genres WHERE slug = 'literary')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'story-of-your-life'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'story-of-your-life'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'story-of-your-life'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- alan-wake
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake'), (SELECT id FROM public.genres WHERE slug = 'horror')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- control
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'control'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'control'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'control'), (SELECT id FROM public.tags WHERE slug = 'architecture'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'control'), (SELECT id FROM public.tags WHERE slug = 'labyrinth'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'control'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'control'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- ============================================================================
-- 5. VERIFIED CONNECTIONS (14 rows)
--    Directionality:
--      • source_work_id = derived / child work   (outgoing label)
--      • target_work_id = original / parent work (incoming label)
--    ON CONFLICT DO NOTHING enforces idempotency across BOTH:
--      • UNIQUE (source_work_id, target_work_id, relation_type)
--      • uq_verified_connections_bidirectional (LEAST/GREATEST WHERE is_bidirectional = TRUE)
-- ============================================================================

-- 1. Frieren anime -> Frieren manga (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'),
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'),
  'adaptation_of', FALSE,
  'The 2023 Madhouse anime television series adapts Kanehito Yamada and Tsukasa Abe''s serialized manga (Wikidata P144: based on Q98642652).',
  'wikidata_claim', 'Wikidata (Q115792176)', 'https://www.wikidata.org/wiki/Q115792176'
) ON CONFLICT DO NOTHING;

-- 2. Dune: Part One -> Dune novel (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-part-one'),
  (SELECT id FROM public.works WHERE slug = 'dune-novel'),
  'adaptation_of', FALSE,
  'Denis Villeneuve''s 2021 film adapts the first half of Frank Herbert''s 1965 novel Dune (Wikidata P144: based on Q190192).',
  'wikidata_claim', 'Wikidata (Q60834962)', 'https://www.wikidata.org/wiki/Q60834962'
) ON CONFLICT DO NOTHING;

-- 3. Dune: Part Two -> Dune novel (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-part-two'),
  (SELECT id FROM public.works WHERE slug = 'dune-novel'),
  'adaptation_of', FALSE,
  'Denis Villeneuve''s 2024 film adapts the second half of Frank Herbert''s 1965 novel Dune (Wikidata P144: based on Q190192).',
  'wikidata_claim', 'Wikidata (Q109228991)', 'https://www.wikidata.org/wiki/Q109228991'
) ON CONFLICT DO NOTHING;

-- 4. Blade Runner (1982) -> Do Androids Dream of Electric Sheep? (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner'),
  (SELECT id FROM public.works WHERE slug = 'do-androids-dream-of-electric-sheep'),
  'adaptation_of', FALSE,
  'Ridley Scott''s 1982 film Blade Runner is adapted from Philip K. Dick''s 1968 novel Do Androids Dream of Electric Sheep? (Wikidata P144: based on Q605249).',
  'wikidata_claim', 'Wikidata (Q184843)', 'https://www.wikidata.org/wiki/Q184843'
) ON CONFLICT DO NOTHING;

-- 5. Blade Runner 2049 -> Blade Runner (1982) (sequel_to)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner-2049'),
  (SELECT id FROM public.works WHERE slug = 'blade-runner'),
  'sequel_to', FALSE,
  'Blade Runner 2049 (2017) is the official sequel to Ridley Scott''s 1982 film Blade Runner (Wikidata P155: follows Q184843).',
  'wikidata_claim', 'Wikidata (Q21500755)', 'https://www.wikidata.org/wiki/Q21500755'
) ON CONFLICT DO NOTHING;

-- 6. Cyberpunk: Edgerunners -> Cyberpunk 2077 (spinoff_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'),
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'),
  'spinoff_of', FALSE,
  'Studio Trigger''s 2022 animated series tells a standalone story based on CD Projekt Red''s video game Cyberpunk 2077 (Wikidata P144: based on Q3182559).',
  'wikidata_claim', 'Wikidata (Q96677963)', 'https://www.wikidata.org/wiki/Q96677963'
) ON CONFLICT DO NOTHING;

-- 7. Cyberpunk: Edgerunners <-> Cyberpunk 2077 (same_universe, bidirectional)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'),
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'),
  'same_universe', TRUE,
  'Both works are set in Night City within the shared Cyberpunk fictional universe (Wikidata P1434: takes place in fictional universe Q96638423).',
  'wikidata_claim', 'Wikidata (Q96638423)', 'https://www.wikidata.org/wiki/Q96638423'
) ON CONFLICT DO NOTHING;

-- 8. Andor -> Rogue One (prequel_to)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'andor'),
  (SELECT id FROM public.works WHERE slug = 'rogue-one'),
  'prequel_to', FALSE,
  'Lucasfilm''s live-action series Andor is an official prequel to Rogue One: A Star Wars Story (2016), charting Cassian Andor''s path into the Rebellion.',
  'official_credit', 'Lucasfilm Official Production Page', 'https://www.lucasfilm.com/productions/andor/'
) ON CONFLICT DO NOTHING;

-- 9. Monster (Anime) -> Monster (Manga) (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'monster-anime'),
  (SELECT id FROM public.works WHERE slug = 'monster'),
  'adaptation_of', FALSE,
  'The 2004–2005 Madhouse anime television series is the official adaptation of Naoki Urasawa''s serialized manga Monster (AniList anime #19 -> manga #30001).',
  'api_relation', 'AniList Media Relation (Anime #19)', 'https://anilist.co/anime/19'
) ON CONFLICT DO NOTHING;

-- 10. Pluto (Anime) -> Pluto (Manga) (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'pluto'),
  (SELECT id FROM public.works WHERE slug = 'pluto-manga'),
  'adaptation_of', FALSE,
  'The 2023 Studio M2 anime series adapts Naoki Urasawa''s eight-volume manga Pluto (AniList anime #99088 -> manga #30745).',
  'api_relation', 'AniList Media Relation (Anime #99088)', 'https://anilist.co/anime/99088'
) ON CONFLICT DO NOTHING;

-- 11. Arrival -> Story of Your Life (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'arrival'),
  (SELECT id FROM public.works WHERE slug = 'story-of-your-life'),
  'adaptation_of', FALSE,
  'Denis Villeneuve''s 2016 film Arrival is adapted from Ted Chiang''s 1998 novella Story of Your Life (Wikidata P144: based on Q7620415).',
  'wikidata_claim', 'Wikidata (Q20382729)', 'https://www.wikidata.org/wiki/Q20382729'
) ON CONFLICT DO NOTHING;

-- 12. Alan Wake 2 -> Alan Wake (sequel_to)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake-2'),
  (SELECT id FROM public.works WHERE slug = 'alan-wake'),
  'sequel_to', FALSE,
  'Alan Wake 2 (2023) is Remedy Entertainment''s official sequel to Alan Wake (2010), continuing Alan Wake''s story thirteen years later in the same series (Wikidata P179: Q108370518).',
  'wikidata_claim', 'Wikidata (Q108417001)', 'https://www.wikidata.org/wiki/Q108417001'
) ON CONFLICT DO NOTHING;

-- 13. Alan Wake 2 <-> Control (same_universe, bidirectional)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake-2'),
  (SELECT id FROM public.works WHERE slug = 'control'),
  'same_universe', TRUE,
  'Both titles take place in the officially established Remedy Connected Universe (Wikidata P1434: takes place in fictional universe Q119846985).',
  'wikidata_claim', 'Wikidata — Remedy Connected Universe (Q119846985)', 'https://www.wikidata.org/wiki/Q119846985'
) ON CONFLICT DO NOTHING;

-- 14. Alan Wake <-> Control (same_universe, bidirectional)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake'),
  (SELECT id FROM public.works WHERE slug = 'control'),
  'same_universe', TRUE,
  'Control''s AWE storyline links the events of Alan Wake (2010) directly into the Federal Bureau of Control within the Remedy Connected Universe (Wikidata P1434: Q119846985).',
  'wikidata_claim', 'Wikidata — Remedy Connected Universe (Q119846985)', 'https://www.wikidata.org/wiki/Q119846985'
) ON CONFLICT DO NOTHING;

COMMIT;
