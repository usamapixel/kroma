-- ============================================================================
-- KROMA — Phase B, Stage 3 (Batch 3B): TV, Games, Books & Music Expansion Seed
-- File:    supabase/seeds/0007_batch3b_tv_games_books_music_seed.sql
-- Prereq:  supabase/migrations/0001_initial_schema.sql
--          supabase/seeds/0001_curated_28_works_seed.sql
--          supabase/seeds/0002_curated_verified_connections_seed.sql
--          supabase/seeds/0003_curated_ai_parallels_seed.sql
--          supabase/seeds/0004_entity_graph_backfill_seed.sql
--          supabase/seeds/0005_catalogue_expansion_batch2_seed.sql
--          supabase/seeds/0006_batch3a_anime_manga_movies_seed.sql  <-- REQUIRED FIRST
-- Target:  PostgreSQL 15+ (Supabase) — Execute manually in Supabase SQL Editor
--
-- SAFETY & REVIEW NOTES:
--   • Strictly separate from supabase/migrations/ (no schema, RLS, or grant edits).
--   • Wrapped in a single atomic BEGIN ... COMMIT transaction.
--   • ZERO destructive or mutating statements (no UPDATE, DELETE, TRUNCATE,
--     DROP, ALTER, GRANT, REVOKE, or CREATE).
--   • Idempotent: every INSERT uses ON CONFLICT ... DO NOTHING.
--   • Does NOT insert into media_assets, work_media_assets, ai_connections,
--     or any of the 5 internal ingestion/AI tables. Unrelated CC0 editorial
--     imagery is deliberately excluded so nothing is misrepresented as official
--     posters or covers; new works render with KROMA's typographic fallback plate.
--   • Does NOT touch works.search_vector (generated column).
--   • All 27 new works set is_featured = FALSE, is_trending = FALSE, is_published = TRUE.
--   • Uses only valid ArtworkMotif values ('eclipse','grid','waves','prism',
--     'constellation','monolith','vinyl','arch').
--   • Explicit editorial corrections applied:
--       1. The Witcher 3: Wild Hunt <-> The Last Wish uses same_universe
--          (is_bidirectional = TRUE, Wikidata Q1989642) — NOT adaptation_of.
--       2. Better Call Saul -> Breaking Bad uses spinoff_of as the primary
--          relationship and prequel_to as a secondary relationship.
--   • Connects the sole remaining previously isolated work:
--       - selected-ambient-works-85-92 <- selected-ambient-works-volume-ii
--         (shared creator: aphex-twin)
--   • Execution order: MUST run 0006 BEFORE 0007 (links stalker, solaris-film,
--     cowboy-bebop, franchise cowboy-bebop, and genres crime / dark-fantasy).
--
-- EXPECTED NEW ROW COUNTS (15 tables touched = 315 new rows total):
--   1.  public.genres               :  1
--   2.  public.creators             : 20
--   3.  public.organizations        :  4
--   4.  public.franchises           :  4
--   5.  public.fictional_universes  :  2
--   6.  public.franchise_universes  :  2
--   7.  public.works                : 27  (after 0006: 80 -> 107)
--   8.  public.work_creators        : 33  (TV 10 + Games 8 + Books 8 + Music 7)
--   9.  public.work_organizations   :  7  (all game developers, is_primary = TRUE)
--   10. public.work_genres          : 81  (3 per work)
--   11. public.work_tags            : 81  (3 per work, existing 32 tags only)
--   12. public.work_franchises      : 10
--   13. public.work_universes       :  5
--   14. public.verified_connections : 11  (after 0006: 31 -> 42)
--   15. public.external_identifiers : 27  (27 Wikidata)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. NEW GENRE (1 row)
-- ============================================================================
INSERT INTO public.genres (slug, name)
VALUES ('jazz', 'Jazz')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. NEW CREATORS (20 individual rows)
--    Reuses existing: hidetaka-miyazaki, cixin-liu, frank-herbert,
--                     susanna-clarke, aphex-twin, daft-punk, radiohead, frank-ocean
-- ============================================================================
INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('david-lynch', 'David Lynch', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('mark-frost', 'Mark Frost', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('craig-mazin', 'Craig Mazin', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('neil-druckmann', 'Neil Druckmann', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('david-simon', 'David Simon', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('david-chase', 'David Chase', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('vince-gilligan', 'Vince Gilligan', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('peter-gould', 'Peter Gould', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('bruce-straley', 'Bruce Straley', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('fumito-ueda', 'Fumito Ueda', '上田文人', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('yoko-taro', 'Yoko Taro', 'ヨコオタロウ', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('alex-beachum', 'Alex Beachum', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('william-gibson', 'William Gibson', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('arkady-strugatsky', 'Arkady Strugatsky', 'Аркадий Стругацкий', 'RU', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('boris-strugatsky', 'Boris Strugatsky', 'Борис Стругацкий', 'RU', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('stanislaw-lem', 'Stanisław Lem', 'Stanisław Lem', 'PL', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('andrzej-sapkowski', 'Andrzej Sapkowski', 'Andrzej Sapkowski', 'PL', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('seatbelts', 'Seatbelts', 'シートベルツ', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('yoko-kanno', 'Yoko Kanno', '菅野よう子', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('angelo-badalamenti', 'Angelo Badalamenti', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 3. NEW ORGANIZATIONS (4 developer rows)
--    Reuses existing: fromsoftware, cd-projekt-red
-- ============================================================================
INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('naughty-dog', 'Naughty Dog', NULL, 'developer', 'US')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('team-ico', 'Team Ico', 'チームICO', 'developer', 'JP')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('platinumgames', 'PlatinumGames', 'プラチナゲームズ', 'developer', 'JP')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('mobius-digital', 'Mobius Digital', NULL, 'developer', 'US')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 4. NEW FRANCHISES (4 rows)
--    Reuses existing: dune, cowboy-bebop (from 0006)
-- ============================================================================
INSERT INTO public.franchises (slug, name, description)
VALUES ('breaking-bad', 'Breaking Bad', 'Crime drama television franchise created by Vince Gilligan and Peter Gould, anchored by Breaking Bad and Better Call Saul.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('the-last-of-us', 'The Last of Us', 'Post-apocalyptic action-drama franchise originating with Naughty Dog''s 2013 video game and adapted for television.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('the-witcher', 'The Witcher', 'Dark-fantasy franchise originating in Andrzej Sapkowski''s books and expanded by CD Projekt Red''s role-playing games.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('twin-peaks', 'Twin Peaks', 'Surrealist mystery television series created by David Lynch and Mark Frost, accompanied by Angelo Badalamenti''s soundtrack.')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 5. NEW FICTIONAL UNIVERSES (2 rows)
--    Reuses existing: dune-universe
-- ============================================================================
INSERT INTO public.fictional_universes (slug, name, description)
VALUES ('the-witcher-universe', 'The Witcher Universe', 'Shared dark-fantasy fictional universe spanning Andrzej Sapkowski''s Witcher stories and CD Projekt Red''s Witcher games (Wikidata Q1989642).')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.fictional_universes (slug, name, description)
VALUES ('breaking-bad-universe', 'Breaking Bad Universe', 'Shared crime-drama continuity spanning Breaking Bad and Better Call Saul (Wikidata Q113650881).')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 6. FRANCHISE_UNIVERSES (2 rows)
-- ============================================================================
INSERT INTO public.franchise_universes (franchise_id, universe_id, relation, is_primary)
VALUES (
  (SELECT id FROM public.franchises WHERE slug = 'the-witcher'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'the-witcher-universe'),
  'canon', TRUE
) ON CONFLICT (franchise_id, universe_id) DO NOTHING;

INSERT INTO public.franchise_universes (franchise_id, universe_id, relation, is_primary)
VALUES (
  (SELECT id FROM public.franchises WHERE slug = 'breaking-bad'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'breaking-bad-universe'),
  'canon', TRUE
) ON CONFLICT (franchise_id, universe_id) DO NOTHING;

-- ============================================================================
-- 7. NEW WORKS (27 rows: TV 7, Video Games 7, Books 7, Music 6)
-- ============================================================================

-- --- TV SERIES (TVS · 007 to TVS · 013) ---
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'twin-peaks',
  (SELECT id FROM public.media_categories WHERE slug = 'tv-series'),
  'Twin Peaks',
  NULL,
  'Twin Peaks',
  'TVS · 007',
  1990, NULL, 1991, 'US', 'en', 'classic',
  '2 Seasons · 30 Episodes', 9.2, NULL,
  'A murder in a logging town peels back the quiet surface of the Pacific Northwest.',
  'When homecoming queen Laura Palmer is found dead, eccentric FBI Special Agent Dale Cooper arrives in Twin Peaks—unspooling a mystery that drifts from small-town melodrama into dream logic and cosmic dread.',
  'Created by David Lynch and Mark Frost; permanently altered the tonal ambition of serialized television.',
  '{"artwork":{"accentFrom":"#14532D","accentTo":"#09090B","glow":"#86EFAC","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-last-of-us-tv',
  (SELECT id FROM public.media_categories WHERE slug = 'tv-series'),
  'The Last of Us (TV Series)',
  NULL,
  'Last of Us (TV Series), The',
  'TVS · 008',
  2023, NULL, NULL, 'US', 'en', 'ongoing',
  '2 Seasons', 8.8, NULL,
  'Across a ruined America, a hardened smuggler escorts an immune teenager west.',
  'Twenty years after a fungal pandemic fractures civilization, survivor Joel accepts the task of guiding fourteen-year-old Ellie out of a quarantine zone across perilous terrain inhabited by infected hosts and desperate human factions.',
  'Created by Craig Mazin and Neil Druckmann as a faithful television adaptation of Naughty Dog''s 2013 game.',
  '{"artwork":{"accentFrom":"#3F6212","accentTo":"#0C0A09","glow":"#BEF264","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-wire',
  (SELECT id FROM public.media_categories WHERE slug = 'tv-series'),
  'The Wire',
  NULL,
  'Wire, The',
  'TVS · 009',
  2002, NULL, 2008, 'US', 'en', 'classic',
  '5 Seasons · 60 Episodes', 9.6, NULL,
  'Five seasons anatomy of an American city told through the institutions that fail it.',
  'Set in Baltimore, David Simon''s ensemble drama shifts its lens across each season—from narcotics policing and shipping docks to City Hall, public schools, and the print newsroom—tracing how systemic incentives shape individual lives.',
  'Widely regarded as a benchmark of novelistic realism in television drama.',
  '{"artwork":{"accentFrom":"#334155","accentTo":"#09090B","glow":"#94A3B8","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'chernobyl',
  (SELECT id FROM public.media_categories WHERE slug = 'tv-series'),
  'Chernobyl',
  NULL,
  'Chernobyl',
  'TVS · 010',
  2019, NULL, NULL, 'US', 'en', 'completed',
  'Miniseries · 5 Episodes', 9.4, NULL,
  'The cost of lies measured in graphite, silence, and human endurance.',
  'Following the April 1986 explosion at Reactor No. 4 in Soviet Ukraine, scientist Valery Legasov, deputy chairman Boris Shcherbina, and countless responders confront bureaucratic denial to contain a catastrophic release of radiation.',
  'Five-part historical miniseries created by Craig Mazin, praised for austere tension and forensic atmosphere.',
  '{"artwork":{"accentFrom":"#1E293B","accentTo":"#020617","glow":"#E2E8F0","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-sopranos',
  (SELECT id FROM public.media_categories WHERE slug = 'tv-series'),
  'The Sopranos',
  NULL,
  'Sopranos, The',
  'TVS · 011',
  1999, NULL, 2007, 'US', 'en', 'classic',
  '6 Seasons · 86 Episodes', 9.5, NULL,
  'A New Jersey mob boss balances suburban family life, panic attacks, and therapy.',
  'Torn between the violent obligations of a declining crime family and the mundane anxieties of raising two children, Tony Soprano enters secret sessions with psychiatrist Dr. Jennifer Melfi, exposing the contradictions of modern American ambition.',
  'Created by David Chase; inaugurated the modern era of psychologically complex serialized television.',
  '{"artwork":{"accentFrom":"#450A0A","accentTo":"#09090B","glow":"#FCA5A5","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'breaking-bad',
  (SELECT id FROM public.media_categories WHERE slug = 'tv-series'),
  'Breaking Bad',
  NULL,
  'Breaking Bad',
  'TVS · 012',
  2008, NULL, 2013, 'US', 'en', 'classic',
  '5 Seasons · 62 Episodes', 9.5, NULL,
  'A terminally ill chemistry teacher turns desperation into a ruthless empire.',
  'Diagnosed with lung cancer in Albuquerque, mild-mannered high-school teacher Walter White partners with former student Jesse Pinkman to manufacture methamphetamine—gradually shedding every restraint as pride eclipses necessity.',
  'Created by Vince Gilligan; celebrated for disciplined visual storytelling and relentless moral escalation.',
  '{"artwork":{"accentFrom":"#14532D","accentTo":"#0C0A09","glow":"#FDE047","motif":"prism"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'better-call-saul',
  (SELECT id FROM public.media_categories WHERE slug = 'tv-series'),
  'Better Call Saul',
  NULL,
  'Better Call Saul',
  'TVS · 013',
  2015, NULL, 2022, 'US', 'en', 'completed',
  '6 Seasons · 63 Episodes', 9.4, NULL,
  'Six years before Heisenberg, a small-time hustler struggles to stay honest.',
  'Beginning six years before the events of Breaking Bad, public defender Jimmy McGill strives to earn his brother''s respect and build a legitimate practice—only for resentment, charm, and cartel entanglements to forge the persona of Saul Goodman.',
  'Spin-off created by Vince Gilligan and Peter Gould; primarily set before Breaking Bad, framed by flash-forward epilogue scenes.',
  '{"artwork":{"accentFrom":"#7C2D12","accentTo":"#09090B","glow":"#FDBA74","motif":"prism"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

-- --- VIDEO GAMES (GME · 009 to GME · 015) ---
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'bloodborne',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'Bloodborne',
  'ブラッドボーン',
  'Bloodborne',
  'GME · 009',
  2015, NULL, NULL, 'JP', 'en', 'completed',
  '40–60 Hours', 9.5, NULL,
  'A Gothic plague city slowly peels back into cosmic nightmare.',
  'Arriving in the cursed metropolis of Yharnam seeking cure through blood ministration, a lone Hunter battles beasts and zealots across endless night—gradually discovering the eldritch truth hidden behind the church''s rituals.',
  'Directed by Hidetaka Miyazaki at FromSoftware; acclaimed for aggressive combat and Victorian-to-cosmic environmental storytelling.',
  '{"artwork":{"accentFrom":"#450A0A","accentTo":"#020617","glow":"#FCA5A5","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'sekiro-shadows-die-twice',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'Sekiro: Shadows Die Twice',
  '隻狼',
  'Sekiro: Shadows Die Twice',
  'GME · 010',
  2019, NULL, NULL, 'JP', 'ja', 'completed',
  '35–50 Hours', 9.3, NULL,
  'Steel clashes with steel in a dying Sengoku clan''s final winter.',
  'Disgraced shinobi Wolf—equipped with a lethal prosthetic arm—fights across snow-draped castles and misty valleys of fictionalized Sengoku Japan to rescue his young lord and confront the curse of immortal blood.',
  'Directed by Hidetaka Miyazaki at FromSoftware; distills action combat to rhythmic posture and precision deflection.',
  '{"artwork":{"accentFrom":"#991B1B","accentTo":"#1C1917","glow":"#FED7AA","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-witcher-3-wild-hunt',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'The Witcher 3: Wild Hunt',
  'Wiedźmin 3: Dziki Gon',
  'Witcher 3: Wild Hunt, The',
  'GME · 011',
  2015, NULL, NULL, 'PL', 'pl', 'completed',
  '80–120 Hours', 9.4, NULL,
  'A wandering monster hunter tracks his missing ward across a war-torn continent.',
  'Continuing after Andrzej Sapkowski''s novel saga, Geralt of Rivia scours the swamps of Velen, the streets of Novigrad, and the Skellige Isles searching for his adopted daughter Ciri while pursued by the spectral Wild Hunt.',
  'Developed by CD Projekt Red within Andrzej Sapkowski''s Witcher universe; renowned for morally nuanced quests and worldbuilding.',
  '{"artwork":{"accentFrom":"#1E293B","accentTo":"#09090B","glow":"#93C5FD","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-last-of-us',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'The Last of Us',
  NULL,
  'Last of Us, The',
  'GME · 012',
  2013, NULL, NULL, 'US', 'en', 'classic',
  '15–20 Hours', 9.3, NULL,
  'A quiet, devastating journey across a reclaimed American ruin.',
  'Two decades after a Cordyceps outbreak devastates civilization, hardened smuggler Joel is tasked with escorting teenager Ellie across collapsed cities and changing seasons in search of a vaccine.',
  'Developed by Naughty Dog and directed by Neil Druckmann and Bruce Straley; source game for the 2023 television series.',
  '{"artwork":{"accentFrom":"#365314","accentTo":"#09090B","glow":"#D9F99D","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'shadow-of-the-colossus',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'Shadow of the Colossus',
  'ワンダと巨像',
  'Shadow of the Colossus',
  'GME · 013',
  2005, NULL, NULL, 'JP', 'ja', 'classic',
  '8–12 Hours', 9.3, NULL,
  'Sixteen silent giants stand between a grieving rider and an impossible bargain.',
  'Entering a forbidden wasteland with his horse Agro, a young warrior named Wander agrees to topple sixteen towering colossi to resurrect a lifeless girl—each victory quietly hollowing the landscape and himself.',
  'Directed by Fumito Ueda at Team Ico; a minimalist touchstone for atmospheric scale and interactive tragedy.',
  '{"artwork":{"accentFrom":"#57534E","accentTo":"#0C0A09","glow":"#E7E5E4","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'nier-automata',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'NieR: Automata',
  'ニーア オートマタ',
  'NieR: Automata',
  'GME · 014',
  2017, NULL, NULL, 'JP', 'ja', 'completed',
  '35–50 Hours', 9.2, NULL,
  'Androids wage an endless proxy war and stumble into questions of meaning.',
  'In the distant future, android soldiers 2B and 9S descend to an overgrown Earth overrun by alien machines. Across shifting perspectives and multiple endings, their mission fractures into an existential meditation on memory and purpose.',
  'Directed by Yoko Taro and developed by PlatinumGames; famed for using game structure itself as philosophical drama.',
  '{"artwork":{"accentFrom":"#3F3F46","accentTo":"#09090B","glow":"#F5F5F4","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'outer-wilds',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'Outer Wilds',
  NULL,
  'Outer Wilds',
  'GME · 015',
  2019, NULL, NULL, 'US', 'en', 'completed',
  '18–25 Hours', 9.4, NULL,
  'Twenty-two minutes to explore a living solar system before the sun goes out.',
  'On the day of your first spaceflight, you discover the solar system is trapped in a twenty-two-minute loop ending in a supernova. Armed only with curiosity and ancient Nomai inscriptions, knowledge itself becomes your sole progression.',
  'Directed by Alex Beachum at Mobius Digital; a singular masterpiece of cosmic mystery and systemic exploration.',
  '{"artwork":{"accentFrom":"#C2410C","accentTo":"#020617","glow":"#FDBA74","motif":"constellation"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

-- --- BOOKS (BOK · 011 to BOK · 017) ---
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'neuromancer',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Neuromancer',
  NULL,
  'Neuromancer',
  'BOK · 011',
  1984, NULL, NULL, 'US', 'en', 'classic',
  '271 Pages', 9.0, NULL,
  'The sky above the port was the color of television, tuned to a dead channel.',
  'Washed-up console cowboy Case is hired by a mysterious patron to pull off an impossible hack against an orbiting corporate AI, plunging him alongside street samurai Molly into Chiba City, orbital stations, and the matrix.',
  'William Gibson''s debut novel; crystallized the vocabulary and aesthetic of cyberpunk literature.',
  '{"artwork":{"accentFrom":"#0F766E","accentTo":"#020617","glow":"#5EEAD4","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-dark-forest',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'The Dark Forest',
  '黑暗森林',
  'Dark Forest, The',
  'BOK · 012',
  2008, NULL, NULL, 'CN', 'zh', 'completed',
  '512 Pages', 9.2, NULL,
  'With humanity''s plans watched by alien eyes, four Wallfacers scheme in silence.',
  'As the Trisolaran fleet journeys toward Earth four centuries away, the United Nations appoints four individuals whose true strategic defenses exist strictly inside their own minds—culminating in Luo Ji''s chilling theory of cosmic sociology.',
  'Second novel in Cixin Liu''s Remembrance of Earth''s Past trilogy, direct sequel to The Three-Body Problem.',
  '{"artwork":{"accentFrom":"#0F172A","accentTo":"#000000","glow":"#93C5FD","motif":"constellation"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'dune-messiah',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Dune Messiah',
  NULL,
  'Dune Messiah',
  'BOK · 013',
  1969, NULL, NULL, 'US', 'en', 'classic',
  '256 Pages', 8.8, NULL,
  'Twelve years after victory, Paul Atreides is trapped inside his own jihad.',
  'Ruling from Arrakis as Emperor and living prophet, Paul Atreides contends with the staggering human cost of the galactic jihad unleashed in his name—while a quiet conspiracy of old enemies plots to topple him through prescience and grief.',
  'Frank Herbert''s immediate sequel to Dune, sharpening the original novel''s critique of charismatic power.',
  '{"artwork":{"accentFrom":"#9A3412","accentTo":"#0C0A09","glow":"#FDE68A","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'roadside-picnic',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Roadside Picnic',
  'Пикник на обочине',
  'Roadside Picnic',
  'BOK · 014',
  1972, NULL, NULL, 'RU', 'ru', 'classic',
  '224 Pages', 9.1, NULL,
  'Aliens stopped by Earth like picnickers and left baffling, lethal litter behind.',
  'In the aftermath of a brief extraterrestrial Visitation, rogue smuggler Redrick Schuhart risks invisible traps inside the restricted Zone to salvage enigmatic artifacts—pondering whether humanity can ever grasp what passed through.',
  'Written by Arkady and Boris Strugatsky; source novel loosely adapted into Andrei Tarkovsky''s 1979 film Stalker.',
  '{"artwork":{"accentFrom":"#3F6212","accentTo":"#09090B","glow":"#A3E635","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'solaris-novel',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Solaris (Novel)',
  'Solaris',
  'Solaris (Novel)',
  'BOK · 015',
  1961, NULL, NULL, 'PL', 'pl', 'classic',
  '204 Pages', 9.1, NULL,
  'We only want other worlds to be mirrors of ourselves.',
  'Arriving aboard a research station hovering above the vast oceanic planet Solaris, psychologist Kris Kelvin encounters physically real manifestations drawn from the crew''s buried memories—testing humanity''s dream of cosmic contact.',
  'Stanisław Lem''s philosophical masterwork; source novel for Andrei Tarkovsky''s 1972 film.',
  '{"artwork":{"accentFrom":"#1E40AF","accentTo":"#020617","glow":"#93C5FD","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'jonathan-strange-and-mr-norrell',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Jonathan Strange & Mr Norrell',
  NULL,
  'Jonathan Strange & Mr Norrell',
  'BOK · 016',
  2004, NULL, NULL, 'GB', 'en', 'completed',
  '782 Pages', 9.0, NULL,
  'Two rival magicians return practical magic to Napoleonic England.',
  'In an alternate early-nineteenth-century Britain where magic survives only as dusty theory, cautious recluse Gilbert Norrell and his impulsive pupil Jonathan Strange revive real sorcery—awakening the ancient, perilous bargain of the Raven King.',
  'Susanna Clarke''s richly footnoted debut novel preceding her shorter labyrinth tale Piranesi.',
  '{"artwork":{"accentFrom":"#27272A","accentTo":"#09090B","glow":"#E4E4E7","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-last-wish',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'The Last Wish',
  'Ostatnie życzenie',
  'Last Wish, The',
  'BOK · 017',
  1993, NULL, NULL, 'PL', 'pl', 'completed',
  '288 Pages', 8.8, NULL,
  'Twisted fairy tales, cynical bargains, and the first legends of Geralt of Rivia.',
  'Framed around Geralt recovering in a temple sanctuary, Andrzej Sapkowski''s foundational collection gathers sharp, morally ambiguous short stories introducing Yennefer, Jaskier, and the grim rules of monster hunting on the Continent.',
  'Opening book of Andrzej Sapkowski''s Witcher universe, sharing continuity with CD Projekt Red''s games.',
  '{"artwork":{"accentFrom":"#334155","accentTo":"#09090B","glow":"#CBD5E1","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

-- --- MUSIC (MUS · 009 to MUS · 014) ---
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'selected-ambient-works-volume-ii',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'Selected Ambient Works Volume II',
  NULL,
  'Selected Ambient Works Volume II',
  'MUS · 009',
  1994, NULL, NULL, 'GB', 'en', 'classic',
  '24 Tracks · 158 min', 9.2, NULL,
  'Beatless lucid-dream architecture suspended across nearly three hours of tape.',
  'Stepping away from the melodic pulse of Volume I, Richard D. James builds vast, nearly percussion-free soundscapes inspired by lucid dreaming—alternating serene warmth with eerie industrial stillness.',
  'Aphex Twin''s monumental 1994 ambient double album on Warp Records; links directly to Selected Ambient Works 85–92.',
  '{"artwork":{"accentFrom":"#78350F","accentTo":"#0C0A09","glow":"#FCD34D","motif":"vinyl"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'discovery',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'Discovery',
  NULL,
  'Discovery',
  'MUS · 010',
  2001, NULL, NULL, 'FR', 'en', 'classic',
  '14 Tracks · 61 min', 9.4, NULL,
  'Kaleidoscopic French house, vintage funk samples, and the score to Interstella 5555.',
  'Daft Punk''s exuberant second studio album channels childhood radio nostalgia, vocoder pop, and disco euphoria into fourteen seamlessly sequenced tracks—forming the complete wordless soundtrack for the animated film Interstella 5555.',
  'Companion album to Toei Animation and Leiji Matsumoto''s 2003 animated feature Interstella 5555.',
  '{"artwork":{"accentFrom":"#1D4ED8","accentTo":"#09090B","glow":"#93C5FD","motif":"vinyl"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'ok-computer',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'OK Computer',
  NULL,
  'OK Computer',
  'MUS · 011',
  1997, NULL, NULL, 'GB', 'en', 'classic',
  '12 Tracks · 53 min', 9.5, NULL,
  'Motorways, consumer alienation, and soaring guitar melancholy on the eve of Y2K.',
  'Recorded in a historic Somerset mansion, Radiohead''s third album braids jagged rock guitars, Mellotron choirs, and fractured electronics into an anxious portrait of modern transit, technology, and loneliness.',
  'Precursor to Kid A and In Rainbows in Radiohead''s catalogue; inducted into the Library of Congress National Recording Registry.',
  '{"artwork":{"accentFrom":"#0284C7","accentTo":"#09090B","glow":"#BAE6FD","motif":"vinyl"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'channel-orange',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'Channel Orange',
  NULL,
  'Channel Orange',
  'MUS · 012',
  2012, NULL, NULL, 'US', 'en', 'completed',
  '17 Tracks · 62 min', 9.2, NULL,
  'Channel-surfing vignettes of unrequited longing, excess, and hazy California dusk.',
  'Frank Ocean''s debut studio album weaves short-story character sketches across elastic soul, R&B, and funk—turning television static, luxury hotel rooms, and late-night drives into aching coming-of-age cinema.',
  'Debut studio album by Frank Ocean preceding Blonde.',
  '{"artwork":{"accentFrom":"#EA580C","accentTo":"#1C1917","glow":"#FDBA74","motif":"vinyl"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'cowboy-bebop-ost',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'Cowboy Bebop (Original Soundtrack)',
  'カウボーイビバップ',
  'Cowboy Bebop (Original Soundtrack)',
  'MUS · 013',
  1998, NULL, NULL, 'JP', 'ja', 'classic',
  '17 Tracks · 53 min', 9.3, NULL,
  'Big-band bebop, harmonica blues, and noir brass roaring straight out of the cockpit.',
  'Composed by Yoko Kanno and performed by the Seatbelts, the first soundtrack album for Cowboy Bebop explodes across frantic horn charts, tender acoustic ballads, and smoky late-night jazz.',
  'Official soundtrack album for Sunrise''s 1998 anime series Cowboy Bebop (Wikidata Q1947606).',
  '{"artwork":{"accentFrom":"#991B1B","accentTo":"#09090B","glow":"#FDE047","motif":"vinyl"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'soundtrack-from-twin-peaks',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'Soundtrack from Twin Peaks',
  NULL,
  'Soundtrack from Twin Peaks',
  'MUS · 014',
  1990, NULL, NULL, 'US', 'en', 'classic',
  '11 Tracks · 50 min', 9.2, NULL,
  'Brushed snare drums, lonely saxophone, and pine-forest dread after midnight.',
  'Angelo Badalamenti''s haunting score pairs languid noir jazz and shimmering synth pads with ethereal vocals by Julee Cruise, defining the nocturnal emotional architecture of Twin Peaks.',
  'Official soundtrack album for David Lynch and Mark Frost''s 1990 television series Twin Peaks (Wikidata Q3683573).',
  '{"artwork":{"accentFrom":"#3B0764","accentTo":"#09090B","glow":"#D8B4FE","motif":"vinyl"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 8. WORK_CREATORS (33 rows: TV 10 + Games 8 + Books 8 + Music 7)
-- ============================================================================

-- TV Series (10 rows)
INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'twin-peaks'), (SELECT id FROM public.creators WHERE slug = 'david-lynch'), 'showrunner', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'twin-peaks'), (SELECT id FROM public.creators WHERE slug = 'mark-frost'), 'showrunner', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'), (SELECT id FROM public.creators WHERE slug = 'craig-mazin'), 'showrunner', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'), (SELECT id FROM public.creators WHERE slug = 'neil-druckmann'), 'showrunner', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-wire'), (SELECT id FROM public.creators WHERE slug = 'david-simon'), 'showrunner', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'chernobyl'), (SELECT id FROM public.creators WHERE slug = 'craig-mazin'), 'showrunner', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-sopranos'), (SELECT id FROM public.creators WHERE slug = 'david-chase'), 'showrunner', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'breaking-bad'), (SELECT id FROM public.creators WHERE slug = 'vince-gilligan'), 'showrunner', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.creators WHERE slug = 'vince-gilligan'), 'showrunner', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.creators WHERE slug = 'peter-gould'), 'showrunner', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

-- Video Games (8 rows, all is_primary = FALSE; developers are primary in work_organizations)
INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'bloodborne'), (SELECT id FROM public.creators WHERE slug = 'hidetaka-miyazaki'), 'director', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'sekiro-shadows-die-twice'), (SELECT id FROM public.creators WHERE slug = 'hidetaka-miyazaki'), 'director', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.creators WHERE slug = 'andrzej-sapkowski'), 'original_author', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.creators WHERE slug = 'neil-druckmann'), 'director', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.creators WHERE slug = 'bruce-straley'), 'director', 2, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'shadow-of-the-colossus'), (SELECT id FROM public.creators WHERE slug = 'fumito-ueda'), 'director', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'nier-automata'), (SELECT id FROM public.creators WHERE slug = 'yoko-taro'), 'director', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'outer-wilds'), (SELECT id FROM public.creators WHERE slug = 'alex-beachum'), 'director', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

-- Books (8 rows)
INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'neuromancer'), (SELECT id FROM public.creators WHERE slug = 'william-gibson'), 'author', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-dark-forest'), (SELECT id FROM public.creators WHERE slug = 'cixin-liu'), 'author', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'dune-messiah'), (SELECT id FROM public.creators WHERE slug = 'frank-herbert'), 'author', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'roadside-picnic'), (SELECT id FROM public.creators WHERE slug = 'arkady-strugatsky'), 'author', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'roadside-picnic'), (SELECT id FROM public.creators WHERE slug = 'boris-strugatsky'), 'author', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-novel'), (SELECT id FROM public.creators WHERE slug = 'stanislaw-lem'), 'author', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'jonathan-strange-and-mr-norrell'), (SELECT id FROM public.creators WHERE slug = 'susanna-clarke'), 'author', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-wish'), (SELECT id FROM public.creators WHERE slug = 'andrzej-sapkowski'), 'author', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

-- Music (7 rows)
INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-volume-ii'), (SELECT id FROM public.creators WHERE slug = 'aphex-twin'), 'artist', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'discovery'), (SELECT id FROM public.creators WHERE slug = 'daft-punk'), 'artist', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'ok-computer'), (SELECT id FROM public.creators WHERE slug = 'radiohead'), 'artist', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'channel-orange'), (SELECT id FROM public.creators WHERE slug = 'frank-ocean'), 'artist', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'), (SELECT id FROM public.creators WHERE slug = 'seatbelts'), 'artist', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'), (SELECT id FROM public.creators WHERE slug = 'yoko-kanno'), 'composer', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'), (SELECT id FROM public.creators WHERE slug = 'angelo-badalamenti'), 'composer', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

-- ============================================================================
-- 9. WORK_ORGANIZATIONS (7 rows: all game developers, is_primary = TRUE)
-- ============================================================================
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'bloodborne'), (SELECT id FROM public.organizations WHERE slug = 'fromsoftware'), 'developer', TRUE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'sekiro-shadows-die-twice'), (SELECT id FROM public.organizations WHERE slug = 'fromsoftware'), 'developer', TRUE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.organizations WHERE slug = 'cd-projekt-red'), 'developer', TRUE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.organizations WHERE slug = 'naughty-dog'), 'developer', TRUE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'shadow-of-the-colossus'), (SELECT id FROM public.organizations WHERE slug = 'team-ico'), 'developer', TRUE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'nier-automata'), (SELECT id FROM public.organizations WHERE slug = 'platinumgames'), 'developer', TRUE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'outer-wilds'), (SELECT id FROM public.organizations WHERE slug = 'mobius-digital'), 'developer', TRUE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

-- ============================================================================
-- 10. WORK_GENRES (81 rows: 3 per work)
-- ============================================================================
-- twin-peaks
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'twin-peaks'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'twin-peaks'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'twin-peaks'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- the-last-of-us-tv
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- the-wire
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-wire'), (SELECT id FROM public.genres WHERE slug = 'crime')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-wire'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-wire'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- chernobyl
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'chernobyl'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'chernobyl'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'chernobyl'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- the-sopranos
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-sopranos'), (SELECT id FROM public.genres WHERE slug = 'crime')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-sopranos'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-sopranos'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- breaking-bad
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'breaking-bad'), (SELECT id FROM public.genres WHERE slug = 'crime')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'breaking-bad'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'breaking-bad'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- better-call-saul
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.genres WHERE slug = 'crime')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- bloodborne
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'bloodborne'), (SELECT id FROM public.genres WHERE slug = 'action-rpg')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'bloodborne'), (SELECT id FROM public.genres WHERE slug = 'dark-fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'bloodborne'), (SELECT id FROM public.genres WHERE slug = 'horror')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- sekiro-shadows-die-twice
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'sekiro-shadows-die-twice'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'sekiro-shadows-die-twice'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'sekiro-shadows-die-twice'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- the-witcher-3-wild-hunt
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.genres WHERE slug = 'action-rpg')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.genres WHERE slug = 'rpg')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- the-last-of-us
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- shadow-of-the-colossus
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'shadow-of-the-colossus'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'shadow-of-the-colossus'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'shadow-of-the-colossus'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- nier-automata
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'nier-automata'), (SELECT id FROM public.genres WHERE slug = 'action-rpg')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'nier-automata'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'nier-automata'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- outer-wilds
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'outer-wilds'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'outer-wilds'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'outer-wilds'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- neuromancer
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'neuromancer'), (SELECT id FROM public.genres WHERE slug = 'cyberpunk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'neuromancer'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'neuromancer'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- the-dark-forest
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dark-forest'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dark-forest'), (SELECT id FROM public.genres WHERE slug = 'hard-sf')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dark-forest'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- dune-messiah
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-messiah'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-messiah'), (SELECT id FROM public.genres WHERE slug = 'epic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-messiah'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- roadside-picnic
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'roadside-picnic'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'roadside-picnic'), (SELECT id FROM public.genres WHERE slug = 'literary')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'roadside-picnic'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- solaris-novel
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-novel'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-novel'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-novel'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- jonathan-strange-and-mr-norrell
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'jonathan-strange-and-mr-norrell'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'jonathan-strange-and-mr-norrell'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'jonathan-strange-and-mr-norrell'), (SELECT id FROM public.genres WHERE slug = 'literary')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- the-last-wish
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-wish'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-wish'), (SELECT id FROM public.genres WHERE slug = 'dark-fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-wish'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- selected-ambient-works-volume-ii
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-volume-ii'), (SELECT id FROM public.genres WHERE slug = 'ambient')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-volume-ii'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-volume-ii'), (SELECT id FROM public.genres WHERE slug = 'idm')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- discovery
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'discovery'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'discovery'), (SELECT id FROM public.genres WHERE slug = 'disco')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'discovery'), (SELECT id FROM public.genres WHERE slug = 'funk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- ok-computer
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'ok-computer'), (SELECT id FROM public.genres WHERE slug = 'art-rock')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'ok-computer'), (SELECT id FROM public.genres WHERE slug = 'alternative')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'ok-computer'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- channel-orange
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'channel-orange'), (SELECT id FROM public.genres WHERE slug = 'r-and-b')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'channel-orange'), (SELECT id FROM public.genres WHERE slug = 'soul')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'channel-orange'), (SELECT id FROM public.genres WHERE slug = 'art-pop')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- cowboy-bebop-ost
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'), (SELECT id FROM public.genres WHERE slug = 'soundtrack')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'), (SELECT id FROM public.genres WHERE slug = 'jazz')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- soundtrack-from-twin-peaks
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'), (SELECT id FROM public.genres WHERE slug = 'soundtrack')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'), (SELECT id FROM public.genres WHERE slug = 'jazz')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'), (SELECT id FROM public.genres WHERE slug = 'ambient')) ON CONFLICT (work_id, genre_id) DO NOTHING;

-- ============================================================================
-- 11. WORK_TAGS (81 rows: 3 per work, existing 32 tags only)
-- ============================================================================
-- twin-peaks
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'twin-peaks'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'twin-peaks'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'twin-peaks'), (SELECT id FROM public.tags WHERE slug = 'noir'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- the-last-of-us-tv
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- the-wire
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-wire'), (SELECT id FROM public.tags WHERE slug = 'urban'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-wire'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-wire'), (SELECT id FROM public.tags WHERE slug = 'masterwork'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- chernobyl
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'chernobyl'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'chernobyl'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'chernobyl'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- the-sopranos
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-sopranos'), (SELECT id FROM public.tags WHERE slug = 'identity'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-sopranos'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-sopranos'), (SELECT id FROM public.tags WHERE slug = 'masterwork'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- breaking-bad
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'breaking-bad'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'breaking-bad'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'breaking-bad'), (SELECT id FROM public.tags WHERE slug = 'identity'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- better-call-saul
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.tags WHERE slug = 'craft'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.tags WHERE slug = 'identity'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- bloodborne
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'bloodborne'), (SELECT id FROM public.tags WHERE slug = 'architecture'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'bloodborne'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'bloodborne'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- sekiro-shadows-die-twice
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'sekiro-shadows-die-twice'), (SELECT id FROM public.tags WHERE slug = 'kinetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'sekiro-shadows-die-twice'), (SELECT id FROM public.tags WHERE slug = 'craft'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'sekiro-shadows-die-twice'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- the-witcher-3-wild-hunt
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- the-last-of-us
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.tags WHERE slug = 'nature'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- shadow-of-the-colossus
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shadow-of-the-colossus'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shadow-of-the-colossus'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shadow-of-the-colossus'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- nier-automata
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'nier-automata'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'nier-automata'), (SELECT id FROM public.tags WHERE slug = 'ai'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'nier-automata'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- outer-wilds
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'outer-wilds'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'outer-wilds'), (SELECT id FROM public.tags WHERE slug = 'astronomy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'outer-wilds'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- neuromancer
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'neuromancer'), (SELECT id FROM public.tags WHERE slug = 'cybernetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'neuromancer'), (SELECT id FROM public.tags WHERE slug = 'neon'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'neuromancer'), (SELECT id FROM public.tags WHERE slug = 'future'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- the-dark-forest
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dark-forest'), (SELECT id FROM public.tags WHERE slug = 'astronomy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dark-forest'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dark-forest'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- dune-messiah
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-messiah'), (SELECT id FROM public.tags WHERE slug = 'legacy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-messiah'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-messiah'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- roadside-picnic
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'roadside-picnic'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'roadside-picnic'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'roadside-picnic'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- solaris-novel
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-novel'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-novel'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-novel'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- jonathan-strange-and-mr-norrell
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'jonathan-strange-and-mr-norrell'), (SELECT id FROM public.tags WHERE slug = 'labyrinth'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'jonathan-strange-and-mr-norrell'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'jonathan-strange-and-mr-norrell'), (SELECT id FROM public.tags WHERE slug = 'classic-feel'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- the-last-wish
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-wish'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-wish'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-wish'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- selected-ambient-works-volume-ii
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-volume-ii'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-volume-ii'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-volume-ii'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- discovery
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'discovery'), (SELECT id FROM public.tags WHERE slug = 'kinetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'discovery'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'discovery'), (SELECT id FROM public.tags WHERE slug = 'future'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- ok-computer
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'ok-computer'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'ok-computer'), (SELECT id FROM public.tags WHERE slug = 'urban'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'ok-computer'), (SELECT id FROM public.tags WHERE slug = 'masterwork'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- channel-orange
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'channel-orange'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'channel-orange'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'channel-orange'), (SELECT id FROM public.tags WHERE slug = 'cinema'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- cowboy-bebop-ost
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'), (SELECT id FROM public.tags WHERE slug = 'noir'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'), (SELECT id FROM public.tags WHERE slug = 'kinetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'), (SELECT id FROM public.tags WHERE slug = 'craft'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- soundtrack-from-twin-peaks
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'), (SELECT id FROM public.tags WHERE slug = 'noir'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- ============================================================================
-- 12. WORK_FRANCHISES (10 rows)
-- ============================================================================
INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'breaking-bad'), (SELECT id FROM public.franchises WHERE slug = 'breaking-bad'), 'mainline', 1, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.franchises WHERE slug = 'breaking-bad'), 'spinoff', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us'), (SELECT id FROM public.franchises WHERE slug = 'the-last-of-us'), 'mainline', 1, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'), (SELECT id FROM public.franchises WHERE slug = 'the-last-of-us'), 'mainline', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-wish'), (SELECT id FROM public.franchises WHERE slug = 'the-witcher'), 'mainline', 1, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.franchises WHERE slug = 'the-witcher'), 'mainline', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'twin-peaks'), (SELECT id FROM public.franchises WHERE slug = 'twin-peaks'), 'mainline', 1, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'), (SELECT id FROM public.franchises WHERE slug = 'twin-peaks'), 'tie_in', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'dune-messiah'), (SELECT id FROM public.franchises WHERE slug = 'dune'), 'mainline', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'), (SELECT id FROM public.franchises WHERE slug = 'cowboy-bebop'), 'tie_in', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

-- ============================================================================
-- 13. WORK_UNIVERSES (5 rows)
-- ============================================================================
INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-last-wish'), (SELECT id FROM public.fictional_universes WHERE slug = 'the-witcher-universe'), 'canon', TRUE)
ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'), (SELECT id FROM public.fictional_universes WHERE slug = 'the-witcher-universe'), 'canon', TRUE)
ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'breaking-bad'), (SELECT id FROM public.fictional_universes WHERE slug = 'breaking-bad-universe'), 'canon', TRUE)
ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'better-call-saul'), (SELECT id FROM public.fictional_universes WHERE slug = 'breaking-bad-universe'), 'canon', TRUE)
ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'dune-messiah'), (SELECT id FROM public.fictional_universes WHERE slug = 'dune-universe'), 'canon', TRUE)
ON CONFLICT (work_id, universe_id) DO NOTHING;

-- ============================================================================
-- 14. VERIFIED CONNECTIONS (11 rows)
--     Directionality: source_work_id = derived / child / soundtrack / prequel work,
--                     target_work_id = original / parent / film / series work.
-- ============================================================================
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'stalker'),
  (SELECT id FROM public.works WHERE slug = 'roadside-picnic'),
  'adaptation_of', FALSE,
  'Andrei Tarkovsky''s 1979 film Stalker is loosely adapted from Arkady and Boris Strugatsky''s 1972 novel Roadside Picnic, co-written by the Strugatsky brothers (Wikidata Q200437 -> Q848517).',
  'wikidata_claim', 'Wikidata (Q200437 -> Q848517)', 'https://www.wikidata.org/wiki/Q200437'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'solaris-film'),
  (SELECT id FROM public.works WHERE slug = 'solaris-novel'),
  'adaptation_of', FALSE,
  'Andrei Tarkovsky''s 1972 film Solaris adapts Stanisław Lem''s 1961 science-fiction novel of the same name (Wikidata Q125772 -> Q261281).',
  'wikidata_claim', 'Wikidata (Q125772 -> Q261281)', 'https://www.wikidata.org/wiki/Q125772'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'),
  (SELECT id FROM public.works WHERE slug = 'the-last-of-us'),
  'adaptation_of', FALSE,
  'The 2023 HBO television series The Last of Us adapts Naughty Dog''s 2013 video game of the same name (Wikidata Q87131973 -> Q1986744).',
  'wikidata_claim', 'Wikidata (Q87131973 -> Q1986744)', 'https://www.wikidata.org/wiki/Q87131973'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'better-call-saul'),
  (SELECT id FROM public.works WHERE slug = 'breaking-bad'),
  'spinoff_of', FALSE,
  'Better Call Saul is an official television spin-off of Breaking Bad centered on lawyer Jimmy McGill / Saul Goodman (Wikidata Q14925221 -> Q1079).',
  'wikidata_claim', 'Wikidata (Q14925221 -> Q1079)', 'https://www.wikidata.org/wiki/Q14925221'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'better-call-saul'),
  (SELECT id FROM public.works WHERE slug = 'breaking-bad'),
  'prequel_to', FALSE,
  'Better Call Saul''s primary storyline is set six years before Breaking Bad, tracing Jimmy McGill''s transformation into Saul Goodman alongside later flash-forward epilogue scenes.',
  'editorial_citation', 'AMC / Sony Pictures Television Series Premise (Wikidata Q14925221)', 'https://www.wikidata.org/wiki/Q14925221'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'),
  (SELECT id FROM public.works WHERE slug = 'the-last-wish'),
  'same_universe', TRUE,
  'Both works inhabit Andrzej Sapkowski''s The Witcher fictional universe (Wikidata Q1989642). The Witcher 3 continues after the novel saga rather than directly adapting The Last Wish.',
  'wikidata_claim', 'Wikidata — The Witcher universe (Q1989642)', 'https://www.wikidata.org/wiki/Q1989642'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'the-dark-forest'),
  (SELECT id FROM public.works WHERE slug = 'the-three-body-problem'),
  'sequel_to', FALSE,
  'Cixin Liu''s 2008 novel The Dark Forest is the second volume in the Remembrance of Earth''s Past trilogy, directly following The Three-Body Problem (Wikidata Q607276).',
  'wikidata_claim', 'Wikidata (Q607276)', 'https://www.wikidata.org/wiki/Q607276'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-messiah'),
  (SELECT id FROM public.works WHERE slug = 'dune-novel'),
  'sequel_to', FALSE,
  'Frank Herbert''s 1969 novel Dune Messiah is the direct sequel to Dune (1965) (Wikidata Q437383 -> Q190192).',
  'wikidata_claim', 'Wikidata (Q437383 -> Q190192)', 'https://www.wikidata.org/wiki/Q437383'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'discovery'),
  (SELECT id FROM public.works WHERE slug = 'interstella-5555'),
  'soundtrack_for', FALSE,
  'Daft Punk''s 2001 album Discovery serves as the complete, dialogue-free soundtrack visualized by the 2003 animated feature Interstella 5555 (Wikidata Q1901313 / Q901145).',
  'official_credit', 'Wikidata (Q1901313 / Q901145)', 'https://www.wikidata.org/wiki/Q1901313'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'),
  (SELECT id FROM public.works WHERE slug = 'cowboy-bebop'),
  'soundtrack_for', FALSE,
  'The 1998 album Cowboy Bebop by Seatbelts (composed by Yoko Kanno) is the official soundtrack for the 1998 anime television series Cowboy Bebop (Wikidata Q1947606 / Q101244908).',
  'wikidata_claim', 'Wikidata (Q1947606 / Q101244908)', 'https://www.wikidata.org/wiki/Q1947606'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'),
  (SELECT id FROM public.works WHERE slug = 'twin-peaks'),
  'soundtrack_for', FALSE,
  'Angelo Badalamenti''s 1990 album Soundtrack from Twin Peaks is the official soundtrack for David Lynch and Mark Frost''s television series Twin Peaks (Wikidata Q3683573 / Q2085).',
  'wikidata_claim', 'Wikidata (Q3683573 / Q2085)', 'https://www.wikidata.org/wiki/Q3683573'
) ON CONFLICT DO NOTHING;

-- ============================================================================
-- 15. EXTERNAL IDENTIFIERS (27 Wikidata rows)
--     Partial unique index: uq_ext_id_work (provider, external_id) WHERE work_id IS NOT NULL
-- ============================================================================
-- TV Series (7)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q2085', 'https://www.wikidata.org/wiki/Q2085', (SELECT id FROM public.works WHERE slug = 'twin-peaks'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q87131973', 'https://www.wikidata.org/wiki/Q87131973', (SELECT id FROM public.works WHERE slug = 'the-last-of-us-tv'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q478360', 'https://www.wikidata.org/wiki/Q478360', (SELECT id FROM public.works WHERE slug = 'the-wire'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q48741246', 'https://www.wikidata.org/wiki/Q48741246', (SELECT id FROM public.works WHERE slug = 'chernobyl'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q23628', 'https://www.wikidata.org/wiki/Q23628', (SELECT id FROM public.works WHERE slug = 'the-sopranos'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1079', 'https://www.wikidata.org/wiki/Q1079', (SELECT id FROM public.works WHERE slug = 'breaking-bad'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q14925221', 'https://www.wikidata.org/wiki/Q14925221', (SELECT id FROM public.works WHERE slug = 'better-call-saul'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Video Games (7)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q17154554', 'https://www.wikidata.org/wiki/Q17154554', (SELECT id FROM public.works WHERE slug = 'bloodborne'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q54906424', 'https://www.wikidata.org/wiki/Q54906424', (SELECT id FROM public.works WHERE slug = 'sekiro-shadows-die-twice'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q4267401', 'https://www.wikidata.org/wiki/Q4267401', (SELECT id FROM public.works WHERE slug = 'the-witcher-3-wild-hunt'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1986744', 'https://www.wikidata.org/wiki/Q1986744', (SELECT id FROM public.works WHERE slug = 'the-last-of-us'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q846051', 'https://www.wikidata.org/wiki/Q846051', (SELECT id FROM public.works WHERE slug = 'shadow-of-the-colossus'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q21078985', 'https://www.wikidata.org/wiki/Q21078985', (SELECT id FROM public.works WHERE slug = 'nier-automata'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q19631660', 'https://www.wikidata.org/wiki/Q19631660', (SELECT id FROM public.works WHERE slug = 'outer-wilds'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Books (7)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q662029', 'https://www.wikidata.org/wiki/Q662029', (SELECT id FROM public.works WHERE slug = 'neuromancer'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q607276', 'https://www.wikidata.org/wiki/Q607276', (SELECT id FROM public.works WHERE slug = 'the-dark-forest'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q437383', 'https://www.wikidata.org/wiki/Q437383', (SELECT id FROM public.works WHERE slug = 'dune-messiah'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q848517', 'https://www.wikidata.org/wiki/Q848517', (SELECT id FROM public.works WHERE slug = 'roadside-picnic'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q261281', 'https://www.wikidata.org/wiki/Q261281', (SELECT id FROM public.works WHERE slug = 'solaris-novel'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1474920', 'https://www.wikidata.org/wiki/Q1474920', (SELECT id FROM public.works WHERE slug = 'jonathan-strange-and-mr-norrell'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q2414756', 'https://www.wikidata.org/wiki/Q2414756', (SELECT id FROM public.works WHERE slug = 'the-last-wish'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Music (6)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1933629', 'https://www.wikidata.org/wiki/Q1933629', (SELECT id FROM public.works WHERE slug = 'selected-ambient-works-volume-ii'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1901313', 'https://www.wikidata.org/wiki/Q1901313', (SELECT id FROM public.works WHERE slug = 'discovery'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q202996', 'https://www.wikidata.org/wiki/Q202996', (SELECT id FROM public.works WHERE slug = 'ok-computer'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q402035', 'https://www.wikidata.org/wiki/Q402035', (SELECT id FROM public.works WHERE slug = 'channel-orange'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1947606', 'https://www.wikidata.org/wiki/Q1947606', (SELECT id FROM public.works WHERE slug = 'cowboy-bebop-ost'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q3683573', 'https://www.wikidata.org/wiki/Q3683573', (SELECT id FROM public.works WHERE slug = 'soundtrack-from-twin-peaks'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

COMMIT;
