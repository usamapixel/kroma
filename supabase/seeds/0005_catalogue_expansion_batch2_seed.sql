-- ============================================================================
-- KROMA — Phase B, Stage 3 (Batch 2): Strategic Catalogue Expansion Seed
-- File:    supabase/seeds/0005_catalogue_expansion_batch2_seed.sql
-- Prereq:  supabase/migrations/0001_initial_schema.sql
--          supabase/seeds/0001_curated_28_works_seed.sql
--          supabase/seeds/0002_curated_verified_connections_seed.sql
--          supabase/seeds/0003_curated_ai_parallels_seed.sql
--          supabase/seeds/0004_entity_graph_backfill_seed.sql
-- Target:  PostgreSQL 15+ (Supabase) — Execute manually in Supabase SQL Editor
--
-- SAFETY & REVIEW NOTES:
--   • Strictly separate from supabase/migrations/ (no schema, RLS, or grant edits).
--   • Wrapped in a single atomic BEGIN ... COMMIT transaction.
--   • ZERO destructive or mutating statements (no UPDATE, DELETE, TRUNCATE,
--     DROP, ALTER, GRANT, REVOKE, or CREATE).
--   • Idempotent: every INSERT uses ON CONFLICT ... DO NOTHING.
--   • Preserves all existing primary credits (additive co-credits on existing
--     works orb-on-the-movements-of-the-earth and elden-ring use is_primary = FALSE).
--   • Does NOT touch works.search_vector (generated column), ai_connections,
--     media_assets, or any of the 5 internal ingestion/AI tables.
--   • Resolves the 16-vs-17 count discrepancy: bullet "Look Back anime and manga"
--     represents 2 distinct works, yielding exactly 17 genuinely new works
--     (total published works: 40 -> 57).
--   • All 17 new works set is_featured = FALSE, is_trending = FALSE, is_published = TRUE.
--   • Connects 3 of 4 previously isolated works:
--       - pachinko               <- pachinko-tv (verified adaptation_of)
--       - in-rainbows            <- kid-a (shared creator: radiohead)
--       - random-access-memories <- interstella-5555 (shared creator: daft-punk)
--     (selected-ambient-works-85-92 remains the sole isolated work: 1/57.)
--
-- EXPECTED NEW ROW COUNTS (13 tables touched = 203 new rows total):
--   1.  public.genres               :  1
--   2.  public.creators             : 15
--   3.  public.organizations        :  2
--   4.  public.fictional_universes  :  1
--   5.  public.works                : 17  (live: 40 -> 57)
--   6.  public.work_creators        : 25  (live: 33 -> 58)
--   7.  public.work_organizations   :  3  (live: 13 -> 16)
--   8.  public.work_genres          : 47
--   9.  public.work_tags            : 51
--   10. public.work_franchises      :  4  (live: 17 -> 21)
--   11. public.work_universes       :  3  (live: 12 -> 15)
--   12. public.verified_connections : 12  (live: 14 -> 26)
--   13. public.external_identifiers : 22  (16 Wikidata + 5 AniList + 1 MusicBrainz)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. NEW GENRE (1 row)
-- ============================================================================
INSERT INTO public.genres (slug, name)
VALUES ('soundtrack', 'Soundtrack')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. NEW CREATORS (15 individual rows)
-- ============================================================================
INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('vangelis', 'Vangelis', 'Βαγγέλης Παπαθανασίου', 'GR', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('hans-zimmer', 'Hans Zimmer', NULL, 'DE', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('evan-call', 'Evan Call', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('george-lucas', 'George Lucas', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('leiji-matsumoto', 'Leiji Matsumoto', '松本零士', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('kiyotaka-oshiyama', 'Kiyotaka Oshiyama', '押山清高', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('uoto', 'Uoto', '魚豊', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('osamu-tezuka', 'Osamu Tezuka', '手塚治虫', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('james-clavell', 'James Clavell', NULL, 'GB', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('eiji-yoshikawa', 'Eiji Yoshikawa', '吉川英治', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('soo-hugh', 'Soo Hugh', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('david-benioff', 'David Benioff', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('d-b-weiss', 'D. B. Weiss', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('alexander-woo', 'Alexander Woo', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('hidetaka-miyazaki', 'Hidetaka Miyazaki', '宮崎英高', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 3. NEW ORGANIZATIONS (2 rows)
-- ============================================================================
INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('toei-animation', 'Toei Animation', '東映アニメーション', 'studio', 'JP')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('studio-durian', 'Studio Durian', 'スタジオドリアン', 'studio', 'JP')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 4. NEW FICTIONAL UNIVERSE (1 row)
-- ============================================================================
INSERT INTO public.fictional_universes (slug, name, description)
VALUES ('hainish-cycle', 'Hainish Cycle', 'Shared interstellar future history across Ursula K. Le Guin''s Hainish novels and stories, including The Left Hand of Darkness and The Dispossessed (Wikidata Q2328396).')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 5. NEW WORKS (17 rows)
-- ============================================================================
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'interstella-5555',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Interstella 5555: The 5tory of the 5ecret 5tar 5ystem',
  'インターステラ5555',
  'Interstella 5555: The 5tory of the 5ecret 5tar 5ystem',
  'ANM · 006',
  2003, NULL, NULL, 'JP', 'ja', 'completed',
  '68 min', 8.6, NULL,
  'An album-length animated space opera told without a line of dialogue.',
  'Produced by Toei Animation under the visual supervision of Leiji Matsumoto, this feature film visualizes Daft Punk''s album Discovery as the story of an abducted alien pop band.',
  'Feature-length anime collaboration uniting Daft Punk''s electronic catalog with classic Leiji Matsumoto sci-fi aesthetics.',
  '{"artwork":{"accentFrom":"#1E3A8A","accentTo":"#0B1120","glow":"#60A5FA","motif":"orbit"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'look-back-anime',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Look Back',
  'ルックバック',
  'Look Back',
  'ANM · 007',
  2024, NULL, NULL, 'JP', 'ja', 'completed',
  '58 min', 8.8, NULL,
  'Two young artists drawn together by obsession, envy, and the act of drawing.',
  'Directed by Kiyotaka Oshiyama at Studio Durian, this animated film adapts Tatsuki Fujimoto''s one-shot manga following classmates Fujino and Kyomoto across years of creative devotion.',
  'Intimate theatrical adaptation translating Fujimoto''s sketchy expressiveness into fluid hand-drawn animation.',
  '{"artwork":{"accentFrom":"#9A3412","accentTo":"#1C1917","glow":"#FDBA74","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'look-back-manga',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Look Back (Manga)',
  'ルックバック',
  'Look Back (Manga)',
  'MNG · 007',
  2021, NULL, NULL, 'JP', 'ja', 'completed',
  'One-Shot · 143 Pages', 8.7, NULL,
  'A quiet tribute to the people who make us keep drawing.',
  'Tatsuki Fujimoto''s 2021 one-shot manga follows fourth-grader Fujino and reclusive illustrator Kyomoto through a shared partnership shaped by ambition and sudden loss.',
  'Original one-shot manga source for Studio Durian''s 2024 animated film.',
  '{"artwork":{"accentFrom":"#7C2D12","accentTo":"#18181B","glow":"#FB923C","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'orb-on-the-movements-of-the-earth-manga',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Orb: On the Movements of the Earth (Manga)',
  'チ。―地球の運動について―',
  'Orb: On the Movements of the Earth (Manga)',
  'MNG · 008',
  2020, NULL, 2022, 'JP', 'ja', 'completed',
  '8 Volumes', 8.9, NULL,
  'Forbidden astronomy passed like a torch across inquisitorial Europe.',
  'Written and illustrated by Uoto across eight volumes, the manga follows successive generations of scholars and outsiders risking heresy charges to preserve heliocentric proof.',
  'Original serialized manga source for Madhouse''s 2024 anime television series.',
  '{"artwork":{"accentFrom":"#1E293B","accentTo":"#020617","glow":"#FDE68A","motif":"constellation"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'astro-boy',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Astro Boy',
  '鉄腕アトム',
  'Astro Boy',
  'MNG · 009',
  1952, NULL, 1968, 'JP', 'ja', 'classic',
  'Serialized 1952–1968', 8.5, NULL,
  'The foundational manga vision of empathy between humans and machines.',
  'Created by Osamu Tezuka, Astro Boy follows Atom, a powerful android boy navigating a futuristic society torn between technological optimism and prejudice against robots.',
  'Source manga whose "The Greatest Robot on Earth" arc was reimagined by Naoki Urasawa in Pluto.',
  '{"artwork":{"accentFrom":"#991B1B","accentTo":"#111827","glow":"#FCA5A5","motif":"orbit"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  '2046',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  '2046',
  '2046',
  '2046',
  'FLM · 008',
  2004, NULL, NULL, 'HK', 'zh', 'completed',
  '129 min', 8.4, NULL,
  'A room number where every memory refuses to stay in the past.',
  'Directed by Wong Kar-wai, the film follows journalist Chow Mo-wan in late-1960s Hong Kong as he writes a speculative story about a train heading to a year where nothing changes.',
  'Companion entry in Wong Kar-wai''s informal Love Trilogy alongside Days of Being Wild and In the Mood for Love.',
  '{"artwork":{"accentFrom":"#7F1D1D","accentTo":"#0C0A09","glow":"#F87171","motif":"prism"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'star-wars-a-new-hope',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Star Wars: Episode IV – A New Hope',
  NULL,
  'Star Wars: Episode IV – A New Hope',
  'FLM · 009',
  1977, NULL, NULL, 'US', 'en', 'classic',
  '121 min', 8.9, NULL,
  'A farm boy, stolen plans, and the opening chord of modern mythmaking.',
  'Written and directed by George Lucas, the original 1977 film follows Luke Skywalker, Han Solo, and Princess Leia as they deliver stolen Death Star schematics to the Rebel Alliance.',
  'Anchor film of the Star Wars franchise directly preceded by Rogue One: A Star Wars Story.',
  '{"artwork":{"accentFrom":"#1E3A5F","accentTo":"#09090B","glow":"#FBBF24","motif":"horizon"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'pachinko-tv',
  (SELECT id FROM public.media_categories WHERE slug = 'tv-series'),
  'Pachinko (TV Series)',
  '파친코',
  'Pachinko (TV Series)',
  'TVS · 005',
  2022, NULL, NULL, 'US', 'ko', 'ongoing',
  '2 Seasons · 16 Episodes', 8.6, NULL,
  'Four generations of endurance braided across Korea, Japan, and memory.',
  'Created by Soo Hugh and adapted from Min Jin Lee''s novel, the multilingual drama traces Sunja''s family across twentieth-century history from occupied Busan to postwar Osaka.',
  'Television adaptation linking directly to Min Jin Lee''s 2017 novel in the KROMA archive.',
  '{"artwork":{"accentFrom":"#134E4A","accentTo":"#0F172A","glow":"#5EEAD4","motif":"wave"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  '3-body-problem-tv',
  (SELECT id FROM public.media_categories WHERE slug = 'tv-series'),
  '3 Body Problem',
  NULL,
  '3 Body Problem',
  'TVS · 006',
  2024, NULL, NULL, 'US', 'en', 'ongoing',
  '1 Season · 8 Episodes', 8.0, NULL,
  'When fundamental physics falters, humanity confronts an interstellar countdown.',
  'Developed by David Benioff, D. B. Weiss, and Alexander Woo, the series adapts Cixin Liu''s Remembrance of Earth''s Past trilogy as scientists uncover a covert first-contact crisis.',
  'English-language television adaptation drawing from Cixin Liu''s trilogy opening with The Three-Body Problem.',
  '{"artwork":{"accentFrom":"#312E81","accentTo":"#030712","glow":"#A5B4FC","motif":"orbit"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'dark-souls',
  (SELECT id FROM public.media_categories WHERE slug = 'video-games'),
  'Dark Souls',
  'ダークソウル',
  'Dark Souls',
  'GME · 008',
  2011, NULL, NULL, 'JP', 'en', 'classic',
  '50–70 Hours', 9.2, NULL,
  'An interlocking ruin of dying fire, stubborn resolve, and silent storytelling.',
  'Directed by Hidetaka Miyazaki and developed by FromSoftware, Dark Souls sends an Undead pilgrim through the fallen kingdom of Lordran in a seamlessly connected world of deliberate combat and cryptic lore.',
  'Landmark action RPG sharing director Hidetaka Miyazaki and developer FromSoftware with Elden Ring.',
  '{"artwork":{"accentFrom":"#44403C","accentTo":"#0C0A09","glow":"#F59E0B","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'shogun-novel',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Shōgun (Novel)',
  NULL,
  'Shōgun (Novel)',
  'BOK · 008',
  1975, NULL, NULL, 'US', 'en', 'classic',
  '1,152 Pages', 8.9, NULL,
  'A shipwrecked navigator caught inside the closing jaws of feudal Japan.',
  'James Clavell''s 1975 historical novel follows English pilot John Blackthorne as he becomes entangled in Lord Toranaga''s political struggle for control of Japan at the dawn of the seventeenth century.',
  'Source novel behind the 2024 television series Shōgun.',
  '{"artwork":{"accentFrom":"#3F6212","accentTo":"#0C0A09","glow":"#BEF264","motif":"wave"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'musashi',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'Musashi',
  '宮本武蔵',
  'Musashi',
  'BOK · 009',
  1935, NULL, 1939, 'JP', 'ja', 'classic',
  '970 Pages', 8.8, NULL,
  'The long pilgrimage from wild swordsmanship to quiet self-mastery.',
  'Serialized by Eiji Yoshikawa between 1935 and 1939, Musashi dramatizes the life of legendary samurai Miyamoto Musashi as he travels early Edo-period Japan pursuing spiritual and martial discipline.',
  'Literary source credited as the basis for Takehiko Inoue''s manga Vagabond.',
  '{"artwork":{"accentFrom":"#57534E","accentTo":"#1C1917","glow":"#E7E5E4","motif":"horizon"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-dispossessed',
  (SELECT id FROM public.media_categories WHERE slug = 'books'),
  'The Dispossessed',
  NULL,
  'The Dispossessed',
  'BOK · 010',
  1974, NULL, NULL, 'US', 'en', 'classic',
  '387 Pages', 9.0, NULL,
  'An ambiguous utopia tested against the gravity of two rival worlds.',
  'Ursula K. Le Guin''s 1974 Hainish Cycle novel follows physicist Shevek from the anarchist moon Anarres to capitalist Urras in an effort to bridge two divided civilizations through science.',
  'Companion Hainish Cycle novel linking directly to The Left Hand of Darkness.',
  '{"artwork":{"accentFrom":"#334155","accentTo":"#0F172A","glow":"#CBD5E1","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'blade-runner-ost',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'Blade Runner (Original Soundtrack)',
  NULL,
  'Blade Runner (Original Soundtrack)',
  'MUS · 005',
  1994, NULL, NULL, 'GR', 'en', 'classic',
  '12 Tracks · 57 min', 9.3, NULL,
  'Rain-soaked synthesizers echoing through neon canyons and fading memory.',
  'Composed and performed by Vangelis for Ridley Scott''s 1982 film and officially issued as an album in 1994, the score defined the sonic vocabulary of modern cyberpunk cinema.',
  'Official soundtrack album for Blade Runner (1982).',
  '{"artwork":{"accentFrom":"#0F172A","accentTo":"#020617","glow":"#38BDF8","motif":"prism"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'dune-ost',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'Dune (Original Motion Picture Soundtrack)',
  NULL,
  'Dune (Original Motion Picture Soundtrack)',
  'MUS · 006',
  2021, NULL, NULL, 'DE', 'en', 'completed',
  '22 Tracks · 74 min', 8.9, NULL,
  'Monumental desert percussion and custom instruments sculpted for Arrakis.',
  'Composed by Hans Zimmer for Denis Villeneuve''s 2021 adaptation of Dune, the Academy Award-winning score blends choral chants, mutated bagpipes, and tectonic sub-bass.',
  'Official soundtrack album for Dune: Part One (2021).',
  '{"artwork":{"accentFrom":"#78350F","accentTo":"#1C1917","glow":"#FBBF24","motif":"horizon"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'frieren-ost',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'Frieren: Beyond Journey''s End (Original Soundtrack)',
  'TVアニメ『葬送のフリーレン』Original Soundtrack',
  'Frieren: Beyond Journey''s End (Original Soundtrack)',
  'MUS · 007',
  2024, NULL, NULL, 'JP', 'ja', 'completed',
  '2 Discs · Original Soundtrack', 9.0, NULL,
  'Pastoral chamber warmth carrying the quiet ache of centuries passing.',
  'Composed by Evan Call for Madhouse''s anime series and released in April 2024 by TOHO animation RECORDS, the double-disc score balances Celtic-inflected folk melodies with solemn orchestral elegies.',
  'Official soundtrack release for the Frieren: Beyond Journey''s End anime series.',
  '{"artwork":{"accentFrom":"#1E3A5F","accentTo":"#0F172A","glow":"#BAE6FD","motif":"constellation"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'kid-a',
  (SELECT id FROM public.media_categories WHERE slug = 'music'),
  'Kid A',
  NULL,
  'Kid A',
  'MUS · 008',
  2000, NULL, NULL, 'GB', 'en', 'classic',
  '10 Tracks · 50 min', 9.4, NULL,
  'Glacial electronics and anxious brass dismantling rock convention.',
  'Radiohead''s fourth studio album broke sharply from guitar-driven rock into modular synthesizers, fragmented vocals, ambient drones, and unsettling jazz arrangements at the turn of the millennium.',
  'Connects directly to In Rainbows through shared artist Radiohead.',
  '{"artwork":{"accentFrom":"#450A0A","accentTo":"#0A0A0A","glow":"#EF4444","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 6. WORK CREDITS (work_creators: 25 rows | work_organizations: 3 rows)
--    Additive co-credits on existing works use is_primary = FALSE.
-- ============================================================================
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-ost'), (SELECT id FROM public.creators WHERE slug = 'vangelis'), 'composer', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'dune-ost'), (SELECT id FROM public.creators WHERE slug = 'hans-zimmer'), 'composer', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-ost'), (SELECT id FROM public.creators WHERE slug = 'evan-call'), 'composer', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'kid-a'), (SELECT id FROM public.creators WHERE slug = 'radiohead'), 'artist', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = '2046'), (SELECT id FROM public.creators WHERE slug = 'wong-kar-wai'), 'director', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'), (SELECT id FROM public.creators WHERE slug = 'george-lucas'), 'director', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'interstella-5555'), (SELECT id FROM public.creators WHERE slug = 'daft-punk'), 'creator', FALSE, 1)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'interstella-5555'), (SELECT id FROM public.creators WHERE slug = 'leiji-matsumoto'), 'supervisor', FALSE, 2)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-anime'), (SELECT id FROM public.creators WHERE slug = 'kiyotaka-oshiyama'), 'director', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-anime'), (SELECT id FROM public.creators WHERE slug = 'tatsuki-fujimoto'), 'original_creator', FALSE, 1)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-manga'), (SELECT id FROM public.creators WHERE slug = 'tatsuki-fujimoto'), 'mangaka', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'), (SELECT id FROM public.creators WHERE slug = 'uoto'), 'mangaka', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.creators WHERE slug = 'uoto'), 'original_creator', FALSE, 1)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'astro-boy'), (SELECT id FROM public.creators WHERE slug = 'osamu-tezuka'), 'mangaka', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'shogun-novel'), (SELECT id FROM public.creators WHERE slug = 'james-clavell'), 'author', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'musashi'), (SELECT id FROM public.creators WHERE slug = 'eiji-yoshikawa'), 'author', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-dispossessed'), (SELECT id FROM public.creators WHERE slug = 'ursula-k-le-guin'), 'author', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko-tv'), (SELECT id FROM public.creators WHERE slug = 'soo-hugh'), 'showrunner', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko-tv'), (SELECT id FROM public.creators WHERE slug = 'min-jin-lee'), 'original_author', FALSE, 1)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.creators WHERE slug = 'david-benioff'), 'showrunner', TRUE, 0)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.creators WHERE slug = 'd-b-weiss'), 'showrunner', FALSE, 1)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.creators WHERE slug = 'alexander-woo'), 'showrunner', FALSE, 2)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.creators WHERE slug = 'cixin-liu'), 'original_author', FALSE, 3)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'dark-souls'), (SELECT id FROM public.creators WHERE slug = 'hidetaka-miyazaki'), 'director', FALSE, 1)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.creators WHERE slug = 'hidetaka-miyazaki'), 'director', FALSE, 1)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'interstella-5555'), (SELECT id FROM public.organizations WHERE slug = 'toei-animation'), 'studio', TRUE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-anime'), (SELECT id FROM public.organizations WHERE slug = 'studio-durian'), 'studio', FALSE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'dark-souls'), (SELECT id FROM public.organizations WHERE slug = 'fromsoftware'), 'developer', TRUE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

-- ============================================================================
-- 7. WORK GENRES (47 rows) & WORK TAGS (51 rows)
-- ============================================================================
-- blade-runner-ost
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-ost'), (SELECT id FROM public.genres WHERE slug = 'soundtrack')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-ost'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-ost'), (SELECT id FROM public.genres WHERE slug = 'ambient')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-ost'), (SELECT id FROM public.tags WHERE slug = 'noir'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-ost'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-ost'), (SELECT id FROM public.tags WHERE slug = 'neon'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- dune-ost
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-ost'), (SELECT id FROM public.genres WHERE slug = 'soundtrack')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-ost'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-ost'), (SELECT id FROM public.genres WHERE slug = 'epic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-ost'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-ost'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-ost'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- frieren-ost
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-ost'), (SELECT id FROM public.genres WHERE slug = 'soundtrack')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-ost'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-ost'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-ost'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-ost'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- kid-a
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'kid-a'), (SELECT id FROM public.genres WHERE slug = 'art-rock')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'kid-a'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'kid-a'), (SELECT id FROM public.genres WHERE slug = 'alternative')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'kid-a'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'kid-a'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'kid-a'), (SELECT id FROM public.tags WHERE slug = 'masterwork'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- 2046
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '2046'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '2046'), (SELECT id FROM public.genres WHERE slug = 'romance')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '2046'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '2046'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '2046'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '2046'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- star-wars-a-new-hope
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'), (SELECT id FROM public.tags WHERE slug = 'classic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- interstella-5555
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'interstella-5555'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'interstella-5555'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'interstella-5555'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'interstella-5555'), (SELECT id FROM public.tags WHERE slug = 'neon'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'interstella-5555'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'interstella-5555'), (SELECT id FROM public.tags WHERE slug = 'kinetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- look-back-anime
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-anime'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-anime'), (SELECT id FROM public.genres WHERE slug = 'slice-of-life')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-anime'), (SELECT id FROM public.tags WHERE slug = 'craft'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-anime'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-anime'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- look-back-manga
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-manga'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-manga'), (SELECT id FROM public.genres WHERE slug = 'slice-of-life')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-manga'), (SELECT id FROM public.tags WHERE slug = 'craft'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-manga'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'look-back-manga'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- orb-on-the-movements-of-the-earth-manga
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'), (SELECT id FROM public.tags WHERE slug = 'astronomy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- astro-boy
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'astro-boy'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'astro-boy'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'astro-boy'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'astro-boy'), (SELECT id FROM public.tags WHERE slug = 'ai'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'astro-boy'), (SELECT id FROM public.tags WHERE slug = 'classic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'astro-boy'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- shogun-novel
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun-novel'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun-novel'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun-novel'), (SELECT id FROM public.genres WHERE slug = 'epic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun-novel'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun-novel'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun-novel'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- musashi
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'musashi'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'musashi'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'musashi'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'musashi'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'musashi'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'musashi'), (SELECT id FROM public.tags WHERE slug = 'classic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- the-dispossessed
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dispossessed'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dispossessed'), (SELECT id FROM public.genres WHERE slug = 'literary')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dispossessed'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dispossessed'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dispossessed'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-dispossessed'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- pachinko-tv
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko-tv'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko-tv'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko-tv'), (SELECT id FROM public.tags WHERE slug = 'legacy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko-tv'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko-tv'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- 3-body-problem-tv
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.genres WHERE slug = 'hard-sf')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.tags WHERE slug = 'astronomy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '3-body-problem-tv'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- dark-souls
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dark-souls'), (SELECT id FROM public.genres WHERE slug = 'action-rpg')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dark-souls'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dark-souls'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dark-souls'), (SELECT id FROM public.tags WHERE slug = 'labyrinth'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dark-souls'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dark-souls'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- ============================================================================
-- 8. FRANCHISE & UNIVERSE LINKS (work_franchises: 4 | work_universes: 3)
-- ============================================================================
INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'),
  (SELECT id FROM public.franchises WHERE slug = 'star-wars'),
  'mainline', 0, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner-ost'),
  (SELECT id FROM public.franchises WHERE slug = 'blade-runner'),
  'tie_in', 3, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-ost'),
  (SELECT id FROM public.franchises WHERE slug = 'dune'),
  'tie_in', 4, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-ost'),
  (SELECT id FROM public.franchises WHERE slug = 'frieren'),
  'tie_in', 3, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'star-wars-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'hainish-cycle'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'the-dispossessed'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'hainish-cycle'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

-- ============================================================================
-- 9. VERIFIED CONNECTIONS (12 rows)
--    Directionality:
--      • source_work_id = derived / child / soundtrack / prequel work
--      • target_work_id = original / parent / film / series work
-- ============================================================================
-- 1. Blade Runner OST -> Blade Runner (soundtrack_for)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner-ost'),
  (SELECT id FROM public.works WHERE slug = 'blade-runner'),
  'soundtrack_for', FALSE,
  'Vangelis''s 1994 soundtrack album compiles his official score for Ridley Scott''s 1982 film Blade Runner (Wikidata P406: soundtrack Q1187341).',
  'wikidata_claim', 'Wikidata (Q184843 / Q1187341)', 'https://www.wikidata.org/wiki/Q1187341'
) ON CONFLICT DO NOTHING;

-- 2. Dune OST -> Dune: Part One (soundtrack_for)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-ost'),
  (SELECT id FROM public.works WHERE slug = 'dune-part-one'),
  'soundtrack_for', FALSE,
  'Hans Zimmer''s 2021 album Dune (Original Motion Picture Soundtrack) is the official soundtrack for Denis Villeneuve''s Dune: Part One (Wikidata P406: soundtrack Q108595383).',
  'wikidata_claim', 'Wikidata (Q60834962 / Q108595383)', 'https://www.wikidata.org/wiki/Q108595383'
) ON CONFLICT DO NOTHING;

-- 3. Frieren OST -> Frieren anime (soundtrack_for)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-ost'),
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'),
  'soundtrack_for', FALSE,
  'Evan Call''s 2024 album TVアニメ『葬送のフリーレン』Original Soundtrack is the official soundtrack for Madhouse''s Frieren: Beyond Journey''s End anime television series.',
  'official_credit', 'MusicBrainz Release Group (Evan Call)', 'https://musicbrainz.org/release-group/f878ce13-430c-4060-a711-372c08530d43'
) ON CONFLICT DO NOTHING;

-- 4. 2046 <-> In the Mood for Love (companion_work, bidirectional)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = '2046'),
  (SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'),
  'companion_work', TRUE,
  'Both films belong to Wong Kar-wai''s informal Love Trilogy (Wikidata P179: Q18124780), continuing Chow Mo-wan''s story in late-1960s Hong Kong.',
  'wikidata_claim', 'Wikidata — Wong Kar-wai Love Trilogy (Q18124780)', 'https://www.wikidata.org/wiki/Q164702'
) ON CONFLICT DO NOTHING;

-- 5. Rogue One -> Star Wars: Episode IV – A New Hope (prequel_to)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'rogue-one'),
  (SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'),
  'prequel_to', FALSE,
  'Rogue One: A Star Wars Story (2016) serves as the direct prequel leading immediately into Star Wars: Episode IV – A New Hope (1977) (Wikidata P156: followed by Q18486021 / franchise Q462).',
  'official_credit', 'Wikidata (Q19590955 / Q17738)', 'https://www.wikidata.org/wiki/Q19590955'
) ON CONFLICT DO NOTHING;

-- 6. Look Back (Anime) -> Look Back (Manga) (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'look-back-anime'),
  (SELECT id FROM public.works WHERE slug = 'look-back-manga'),
  'adaptation_of', FALSE,
  'Kiyotaka Oshiyama''s 2024 animated film adapts Tatsuki Fujimoto''s 2021 one-shot manga Look Back (AniList anime #174788 -> manga #136807).',
  'api_relation', 'AniList Media Relation (Anime #174788 -> Manga #136807)', 'https://anilist.co/anime/174788'
) ON CONFLICT DO NOTHING;

-- 7. Orb (Anime) -> Orb (Manga) (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'),
  (SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'),
  'adaptation_of', FALSE,
  'Madhouse''s 2024 anime television series adapts Uoto''s eight-volume manga Orb: On the Movements of the Earth (AniList anime #151514 -> manga #124139).',
  'api_relation', 'AniList Media Relation (Anime #151514 -> Manga #124139)', 'https://anilist.co/manga/124139'
) ON CONFLICT DO NOTHING;

-- 8. Pluto (Manga) -> Astro Boy (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'pluto-manga'),
  (SELECT id FROM public.works WHERE slug = 'astro-boy'),
  'adaptation_of', FALSE,
  'Naoki Urasawa and Takashi Nagasaki''s Pluto reimagines "The Greatest Robot on Earth" story arc from Osamu Tezuka''s manga Astro Boy (Wikidata P144: Q673036; AniList #30745 -> #30728).',
  'wikidata_claim', 'Wikidata (Q1197216 -> Q673036) & AniList (#30745 -> #30728)', 'https://www.wikidata.org/wiki/Q1197216'
) ON CONFLICT DO NOTHING;

-- 9. Shōgun (TV Series) -> Shōgun (Novel) (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'shogun'),
  (SELECT id FROM public.works WHERE slug = 'shogun-novel'),
  'adaptation_of', FALSE,
  'The 2024 FX television series Shōgun adapts James Clavell''s 1975 historical novel of the same name (Wikidata P144: based on Q1336124).',
  'wikidata_claim', 'Wikidata (Q56276181 -> Q1336124)', 'https://www.wikidata.org/wiki/Q56276181'
) ON CONFLICT DO NOTHING;

-- 10. Vagabond -> Musashi (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'vagabond'),
  (SELECT id FROM public.works WHERE slug = 'musashi'),
  'adaptation_of', FALSE,
  'Takehiko Inoue''s manga series Vagabond is an official adaptation inspired by Eiji Yoshikawa''s serialized novel Musashi.',
  'editorial_citation', 'Official Publication Credit (Takehiko Inoue / Eiji Yoshikawa)', 'https://www.wikidata.org/wiki/Q1244799'
) ON CONFLICT DO NOTHING;

-- 11. Pachinko (TV Series) -> Pachinko (Novel) (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'pachinko-tv'),
  (SELECT id FROM public.works WHERE slug = 'pachinko'),
  'adaptation_of', FALSE,
  'Soo Hugh''s 2022 Apple TV+ series Pachinko adapts Min Jin Lee''s 2017 novel Pachinko (Wikidata P144: based on Q55641363).',
  'wikidata_claim', 'Wikidata (Q105773177 -> Q55641363)', 'https://www.wikidata.org/wiki/Q105773177'
) ON CONFLICT DO NOTHING;

-- 12. 3 Body Problem (TV Series) -> The Three-Body Problem (adaptation_of)
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = '3-body-problem-tv'),
  (SELECT id FROM public.works WHERE slug = 'the-three-body-problem'),
  'adaptation_of', FALSE,
  'The 2024 television series adapts Cixin Liu''s Remembrance of Earth''s Past trilogy (Wikidata P144: Q29841269), opening with The Three-Body Problem.',
  'wikidata_claim', 'Wikidata (Q110652727 -> Q29841269)', 'https://www.wikidata.org/wiki/Q110652727'
) ON CONFLICT DO NOTHING;

-- ============================================================================
-- 10. EXTERNAL IDENTIFIERS (22 rows: 16 Wikidata + 5 AniList + 1 MusicBrainz)
--     Partial unique index: uq_ext_id_work (provider, external_id) WHERE work_id IS NOT NULL
--     Only work_id is populated (satisfies chk_ext_id_exactly_one_target).
-- ============================================================================
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1187341', 'https://www.wikidata.org/wiki/Q1187341', (SELECT id FROM public.works WHERE slug = 'blade-runner-ost'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q108595383', 'https://www.wikidata.org/wiki/Q108595383', (SELECT id FROM public.works WHERE slug = 'dune-ost'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('musicbrainz', 'f878ce13-430c-4060-a711-372c08530d43', 'https://musicbrainz.org/release-group/f878ce13-430c-4060-a711-372c08530d43', (SELECT id FROM public.works WHERE slug = 'frieren-ost'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q220726', 'https://www.wikidata.org/wiki/Q220726', (SELECT id FROM public.works WHERE slug = 'kid-a'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q164702', 'https://www.wikidata.org/wiki/Q164702', (SELECT id FROM public.works WHERE slug = '2046'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q17738', 'https://www.wikidata.org/wiki/Q17738', (SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q901145', 'https://www.wikidata.org/wiki/Q901145', (SELECT id FROM public.works WHERE slug = 'interstella-5555'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '731', 'https://anilist.co/anime/731', (SELECT id FROM public.works WHERE slug = 'interstella-5555'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q127526724', 'https://www.wikidata.org/wiki/Q127526724', (SELECT id FROM public.works WHERE slug = 'look-back-anime'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '174788', 'https://anilist.co/anime/174788', (SELECT id FROM public.works WHERE slug = 'look-back-anime'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q107801214', 'https://www.wikidata.org/wiki/Q107801214', (SELECT id FROM public.works WHERE slug = 'look-back-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '136807', 'https://anilist.co/manga/136807', (SELECT id FROM public.works WHERE slug = 'look-back-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q106575066', 'https://www.wikidata.org/wiki/Q106575066', (SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '124139', 'https://anilist.co/manga/124139', (SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q673036', 'https://www.wikidata.org/wiki/Q673036', (SELECT id FROM public.works WHERE slug = 'astro-boy'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30728', 'https://anilist.co/manga/30728', (SELECT id FROM public.works WHERE slug = 'astro-boy'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1336124', 'https://www.wikidata.org/wiki/Q1336124', (SELECT id FROM public.works WHERE slug = 'shogun-novel'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q537982', 'https://www.wikidata.org/wiki/Q537982', (SELECT id FROM public.works WHERE slug = 'musashi'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q467720', 'https://www.wikidata.org/wiki/Q467720', (SELECT id FROM public.works WHERE slug = 'the-dispossessed'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q105773177', 'https://www.wikidata.org/wiki/Q105773177', (SELECT id FROM public.works WHERE slug = 'pachinko-tv'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q110652727', 'https://www.wikidata.org/wiki/Q110652727', (SELECT id FROM public.works WHERE slug = '3-body-problem-tv'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1166232', 'https://www.wikidata.org/wiki/Q1166232', (SELECT id FROM public.works WHERE slug = 'dark-souls'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

COMMIT;
