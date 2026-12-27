-- ============================================================================
-- KROMA — Phase B, Stage 3 (Batch 3A): Anime, Manga & Movies Expansion Seed
-- File:    supabase/seeds/0006_batch3a_anime_manga_movies_seed.sql
-- Prereq:  supabase/migrations/0001_initial_schema.sql
--          supabase/seeds/0001_curated_28_works_seed.sql
--          supabase/seeds/0002_curated_verified_connections_seed.sql
--          supabase/seeds/0003_curated_ai_parallels_seed.sql
--          supabase/seeds/0004_entity_graph_backfill_seed.sql
--          supabase/seeds/0005_catalogue_expansion_batch2_seed.sql
-- Next:    supabase/seeds/0007_batch3b_tv_games_books_music_seed.sql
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
--   • All 23 new works set is_featured = FALSE, is_trending = FALSE, is_published = TRUE.
--   • Uses only valid ArtworkMotif values ('eclipse','grid','waves','prism',
--     'constellation','monolith','vinyl','arch').
--   • Execution order: run 0006 BEFORE 0007 (0007 links stalker, solaris-film,
--     cowboy-bebop, franchise cowboy-bebop, and genres crime / dark-fantasy).
--
-- EXPECTED NEW ROW COUNTS (13 tables touched = 284 new rows total):
--   1.  public.genres               :  3
--   2.  public.creators             : 18
--   3.  public.organizations        :  7
--   4.  public.franchises           :  5
--   5.  public.works                : 23  (live: 57 -> 80)
--   6.  public.work_creators        : 28  (23 primary + 5 secondary co-credits)
--   7.  public.work_organizations   :  8  (all anime studios, is_primary = FALSE)
--   8.  public.work_genres          : 69  (3 per work)
--   9.  public.work_tags            : 69  (3 per work, existing 32 tags only)
--   10. public.work_franchises      : 10
--   11. public.work_universes       :  1
--   12. public.verified_connections :  5  (live: 26 -> 31)
--   13. public.external_identifiers : 38  (23 Wikidata + 15 AniList)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. NEW GENRES (3 rows)
-- ============================================================================
INSERT INTO public.genres (slug, name)
VALUES ('crime', 'Crime')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.genres (slug, name)
VALUES ('mecha', 'Mecha')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.genres (slug, name)
VALUES ('dark-fantasy', 'Dark Fantasy')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. NEW CREATORS (18 individual rows)
--    Reuses existing: tatsuki-fujimoto, naoki-urasawa, george-lucas, ridley-scott
-- ============================================================================
INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('hayao-miyazaki', 'Hayao Miyazaki', '宮崎駿', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('katsuhiro-otomo', 'Katsuhiro Otomo', '大友克洋', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('mamoru-oshii', 'Mamoru Oshii', '押井守', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('masamune-shirow', 'Masamune Shirow', '士郎正宗', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('hideaki-anno', 'Hideaki Anno', '庵野秀明', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('shinichiro-watanabe', 'Shinichirō Watanabe', '渡辺信一郎', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('satoshi-kon', 'Satoshi Kon', '今敏', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('yasuhiro-irie', 'Yasuhiro Irie', '入江泰浩', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('hiromu-arakawa', 'Hiromu Arakawa', '荒川弘', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('kentaro-miura', 'Kentaro Miura', '三浦建太郎', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('stanley-kubrick', 'Stanley Kubrick', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('arthur-c-clarke', 'Arthur C. Clarke', NULL, 'GB', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('andrei-tarkovsky', 'Andrei Tarkovsky', 'Андрей Тарковский', 'RU', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('akira-kurosawa', 'Akira Kurosawa', '黒澤明', 'JP', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('lana-wachowski', 'Lana Wachowski', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('lilly-wachowski', 'Lilly Wachowski', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('bong-joon-ho', 'Bong Joon-ho', '봉준호', 'KR', NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.creators (slug, name, native_name, country, bio)
VALUES ('irvin-kershner', 'Irvin Kershner', NULL, 'US', NULL)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 3. NEW ORGANIZATIONS (7 studio rows)
--    Reuses existing: madhouse
-- ============================================================================
INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('studio-ghibli', 'Studio Ghibli', 'スタジオジブリ', 'studio', 'JP')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('topcraft', 'Topcraft', 'トップクラフト', 'studio', 'JP')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('tokyo-movie-shinsha', 'Tokyo Movie Shinsha', '東京ムービー新社', 'studio', 'JP')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('production-ig', 'Production I.G', 'プロダクション・アイジー', 'studio', 'JP')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('gainax', 'Gainax', 'ガイナックス', 'studio', 'JP')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('sunrise', 'Sunrise', 'サンライズ', 'studio', 'JP')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organizations (slug, name, native_name, org_type, country)
VALUES ('bones', 'Bones', 'ボンズ', 'studio', 'JP')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 4. NEW FRANCHISES (5 multi-work rows)
--    Reuses existing: star-wars
-- ============================================================================
INSERT INTO public.franchises (slug, name, description)
VALUES ('akira', 'Akira', 'Cyberpunk manga and landmark 1988 animated film franchise created by Katsuhiro Otomo.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('nausicaa', 'Nausicaä of the Valley of the Wind', 'Post-apocalyptic fantasy manga and 1984 animated film by Hayao Miyazaki.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('ghost-in-the-shell', 'Ghost in the Shell', 'Cyberpunk manga and animated film franchise originating from Masamune Shirow''s 1989 manga.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('fullmetal-alchemist', 'Fullmetal Alchemist', 'Fantasy manga by Hiromu Arakawa and its animated adaptations including Fullmetal Alchemist: Brotherhood.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('cowboy-bebop', 'Cowboy Bebop', 'Sci-fi neo-noir anime television series and soundtrack franchise created by Sunrise and Shinichirō Watanabe (Wikidata Q232246).')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 5. NEW WORKS (23 rows: Anime 8, Manga 7, Movies 8)
-- ============================================================================

-- --- ANIME (ANM · 008 to ANM · 015) ---
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'spirited-away',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Spirited Away',
  '千と千尋の神隠し',
  'Spirited Away',
  'ANM · 008',
  2001, NULL, NULL, 'JP', 'ja', 'classic',
  '125 min', 9.4, NULL,
  'A ten-year-old girl enters a bathhouse for spirits to reclaim her parents and her name.',
  'During a move to the suburbs, Chihiro wanders into an abandoned amusement park that awakens at dusk as a bustling realm of spirits, gods, and witches. Forced to work in Yubaba''s bathhouse, she learns courage and empathy to save her transformed parents.',
  'Academy Award-winning Studio Ghibli feature directed by Hayao Miyazaki, celebrated for its hand-drawn craft and liminal folklore.',
  '{"artwork":{"accentFrom":"#7F1D1D","accentTo":"#1C1917","glow":"#FCA5A5","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'nausicaa-anime',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Nausicaä of the Valley of the Wind',
  '風の谷のナウシカ',
  'Nausicaa of the Valley of the Wind',
  'ANM · 009',
  1984, NULL, NULL, 'JP', 'ja', 'classic',
  '117 min', 9.0, NULL,
  'Between a toxic jungle and warring empires, one princess listens to the wind.',
  'A thousand years after apocalyptic war, humanity clings to isolated kingdoms beside the spreading Sea of Decay. Nausicaä, princess of the Valley of the Wind, seeks coexistence with the jungle''s giant insects while rival nations attempt to weaponize ancient titans.',
  'Directed by Hayao Miyazaki at Topcraft, adapting the opening movements of his own serialized manga.',
  '{"artwork":{"accentFrom":"#0C4A6E","accentTo":"#0F172A","glow":"#7DD3FC","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'akira-anime',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Akira',
  'アキラ',
  'Akira',
  'ANM · 010',
  1988, NULL, NULL, 'JP', 'ja', 'classic',
  '124 min', 9.2, NULL,
  'Neo-Tokyo burns under neon, psychic power, and the ghosts of 1988.',
  'In the sprawling post-war metropolis of Neo-Tokyo in 2019, biker gang leader Shōtarō Kaneda struggles to reach his childhood friend Tetsuo after a military experiment awakens uncontrollable telekinetic power linked to the legendary project Akira.',
  'Landmark cel-animated feature directed by Katsuhiro Otomo at Tokyo Movie Shinsha, redefining global cyberpunk cinema.',
  '{"artwork":{"accentFrom":"#991B1B","accentTo":"#09090B","glow":"#F87171","motif":"prism"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'ghost-in-the-shell-anime',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Ghost in the Shell',
  '攻殻機動隊',
  'Ghost in the Shell',
  'ANM · 011',
  1995, NULL, NULL, 'JP', 'ja', 'classic',
  '83 min', 9.1, NULL,
  'In a wired city, a cyborg detective hunts a consciousness born inside the network.',
  'Major Motoko Kusanagi, a full-body cybernetic operative of Public Security Section 9, pursues an elusive hacker known as the Puppet Master capable of rewriting human memories—forcing her to question what distinguishes identity from code.',
  'Directed by Mamoru Oshii at Production I.G from Masamune Shirow''s 1989 manga.',
  '{"artwork":{"accentFrom":"#115E59","accentTo":"#09090B","glow":"#5EEAD4","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'neon-genesis-evangelion',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Neon Genesis Evangelion',
  '新世紀エヴァンゲリオン',
  'Neon Genesis Evangelion',
  'ANM · 012',
  1995, NULL, 1996, 'JP', 'ja', 'classic',
  '26 Episodes', 9.3, NULL,
  'Teenage pilots confront monstrous Angels and the fragile walls of their own minds.',
  'Summoned to the fortified city of Tokyo-3 by his estranged father, fourteen-year-old Shinji Ikari is ordered to pilot a biomechanical giant against invading Angels while the adults around him pursue a secretive design for humanity''s future.',
  'Directed by Hideaki Anno at Gainax; an enduring deconstruction of mecha tropes and psychological isolation.',
  '{"artwork":{"accentFrom":"#581C87","accentTo":"#09090B","glow":"#C084FC","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'cowboy-bebop',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Cowboy Bebop',
  'カウボーイビバップ',
  'Cowboy Bebop',
  'ANM · 013',
  1998, NULL, 1999, 'JP', 'ja', 'classic',
  '26 Episodes', 9.3, NULL,
  'Four drifters chase bounties across the solar system to the beat of midnight jazz.',
  'In 2071, ex-syndicate hitman Spike Spiegel and former cop Jet Black pilot the spaceship Bebop across colonized planets and moons, picking up con artist Faye Valentine, hacker Ed, and a brilliant corgi while outrunning their own pasts.',
  'Directed by Shinichirō Watanabe at Sunrise with Yoko Kanno''s genre-spanning score.',
  '{"artwork":{"accentFrom":"#1E3A8A","accentTo":"#09090B","glow":"#93C5FD","motif":"constellation"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'perfect-blue',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Perfect Blue',
  'パーフェクトブルー',
  'Perfect Blue',
  'ANM · 014',
  1997, NULL, NULL, 'JP', 'ja', 'classic',
  '81 min', 9.0, NULL,
  'A pop idol reinvents herself as an actress—and watches her double steal her life.',
  'Leaving her idol group CHAM! to pursue dramatic acting, Mima Kirigoe finds herself plagued by an obsessive stalker, an eerily accurate online diary written in her voice, and a fractured reality where staged roles bleed into paranoia.',
  'Satoshi Kon''s razor-sharp directorial debut at Madhouse, famed for seamless psychological match cuts.',
  '{"artwork":{"accentFrom":"#831843","accentTo":"#09090B","glow":"#F472B6","motif":"prism"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'fullmetal-alchemist-brotherhood',
  (SELECT id FROM public.media_categories WHERE slug = 'anime'),
  'Fullmetal Alchemist: Brotherhood',
  '鋼の錬金術師 FULLMETAL ALCHEMIST',
  'Fullmetal Alchemist: Brotherhood',
  'ANM · 015',
  2009, NULL, 2010, 'JP', 'ja', 'completed',
  '64 Episodes', 9.4, NULL,
  'Two brothers pay the ultimate price for forbidden alchemy and search for a way back.',
  'After a failed attempt to resurrect their mother costs Edward Elric his limbs and Alphonse his entire body, the brothers become State Alchemists pursuing the Philosopher''s Stone—uncovering a vast military conspiracy rooted in their nation''s founding.',
  'Directed by Yasuhiro Irie at Bones as a faithful full-length adaptation of Hiromu Arakawa''s manga.',
  '{"artwork":{"accentFrom":"#92400E","accentTo":"#1C1917","glow":"#FCD34D","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

-- --- MANGA (MNG · 010 to MNG · 016) ---
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'akira-manga',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Akira (Manga)',
  'アキラ',
  'Akira (Manga)',
  'MNG · 010',
  1982, NULL, 1990, 'JP', 'ja', 'classic',
  '6 Volumes', 9.3, NULL,
  'Six volumes of architectural devastation, gang warfare, and psychic revolution.',
  'Serialized in Weekly Young Magazine across eight years, Katsuhiro Otomo''s sprawling cyberpunk epic follows Kaneda, Tetsuo, Kei, and the Colonel through the rise, collapse, and rebirth of Neo-Tokyo under the waking power of Akira.',
  'Original manga source for Otomo''s 1988 feature film, encompassing a far wider political aftermath.',
  '{"artwork":{"accentFrom":"#7F1D1D","accentTo":"#18181B","glow":"#FB7185","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'nausicaa-manga',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Nausicaä of the Valley of the Wind (Manga)',
  '風の谷のナウシカ',
  'Nausicaa of the Valley of the Wind (Manga)',
  'MNG · 011',
  1982, NULL, 1994, 'JP', 'ja', 'classic',
  '7 Volumes', 9.2, NULL,
  'The complete seven-volume ecological epic extending far beyond the 1984 film.',
  'Written and illustrated by Hayao Miyazaki over twelve years, the manga expands Nausicaä''s journey across the Torumekian and Dorok empires, deepening its reckoning with war, faith, bioengineering, and the true purpose of the Sea of Decay.',
  'Original manga source for Miyazaki''s 1984 animated feature, serialized in Animage.',
  '{"artwork":{"accentFrom":"#164E63","accentTo":"#0F172A","glow":"#67E8F9","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'ghost-in-the-shell-manga',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Ghost in the Shell (Manga)',
  '攻殻機動隊',
  'Ghost in the Shell (Manga)',
  'MNG · 012',
  1989, NULL, 1990, 'JP', 'ja', 'classic',
  '1 Volume', 8.7, NULL,
  'Dense technical footnotes, cybernetic espionage, and the birth of Section 9.',
  'Masamune Shirow''s 1989 cyberpunk manga follows Major Motoko Kusanagi and the operatives of Public Security Section 9 investigating terrorism, synthetic bodies, and emergent artificial intelligence across a hyper-networked future Japan.',
  'Original manga source adapted into Mamoru Oshii''s 1995 film and subsequent television series.',
  '{"artwork":{"accentFrom":"#0F766E","accentTo":"#09090B","glow":"#99F6E4","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'berserk',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Berserk',
  'ベルセルク',
  'Berserk',
  'MNG · 013',
  1989, NULL, NULL, 'JP', 'ja', 'ongoing',
  '42+ Volumes', 9.5, NULL,
  'A branded mercenary defies causality across a ruined medieval world.',
  'Carrying an impossibly massive sword, the lone warrior Guts wanders a dark fantasy realm haunted by demonic Apostles and bound to the tragic rise of his former commander Griffith and the Band of the Hawk.',
  'Created by Kentaro Miura; renowned for towering ink brushwork and its influence on dark fantasy storytelling.',
  '{"artwork":{"accentFrom":"#3F3F46","accentTo":"#09090B","glow":"#E4E4E7","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'fullmetal-alchemist-manga',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Fullmetal Alchemist',
  '鋼の錬金術師',
  'Fullmetal Alchemist',
  'MNG · 014',
  2001, NULL, 2010, 'JP', 'ja', 'completed',
  '27 Volumes', 9.2, NULL,
  'Equivalent exchange meets state violence, grief, and tightly plotted mystery.',
  'Hiromu Arakawa''s twenty-seven-volume fantasy manga charts brothers Edward and Alphonse Elric''s quest across Amestris to restore their bodies, weaving intimate family loss into a disciplined political thriller about alchemy and militarism.',
  'Original manga serialized in Monthly Shōnen Gangan; source for Fullmetal Alchemist: Brotherhood.',
  '{"artwork":{"accentFrom":"#B45309","accentTo":"#1C1917","glow":"#FDE68A","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'chainsaw-man',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  'Chainsaw Man',
  'チェンソーマン',
  'Chainsaw Man',
  'MNG · 015',
  2018, NULL, NULL, 'JP', 'ja', 'ongoing',
  '18+ Volumes', 8.9, NULL,
  'A debt-ridden teenager merges with a devil and hunts monsters just to eat toast.',
  'In an alternate 1990s where devils manifest from human fears, impoverished orphan Denji fuses with his chainsaw dog Pochita and is drafted into Japan''s Public Safety Devil Hunters—where ordinary desires collide with manipulation and carnage.',
  'Written and illustrated by Tatsuki Fujimoto, pairing kinetic cinema-inspired paneling with raw vulnerability.',
  '{"artwork":{"accentFrom":"#9A3412","accentTo":"#09090B","glow":"#FB923C","motif":"prism"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  '20th-century-boys',
  (SELECT id FROM public.media_categories WHERE slug = 'manga'),
  '20th Century Boys',
  '20世紀少年',
  '20th Century Boys',
  'MNG · 016',
  1999, NULL, 2006, 'JP', 'ja', 'completed',
  '22 Volumes', 9.2, NULL,
  'A childhood sketchbook prophecy returns decades later as a global cult.',
  'When convenience-store owner Kenji Endō learns that a masked leader called Friend is executing apocalyptic attacks lifted straight from a Book of Prophecy he and his classmates invented in 1969, old friends reunite to uncover who stole their past.',
  'Naoki Urasawa''s multi-decade conspiracy thriller spanning postwar rock nostalgia and dystopian mystery.',
  '{"artwork":{"accentFrom":"#1E293B","accentTo":"#020617","glow":"#CBD5E1","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

-- --- MOVIES (FLM · 010 to FLM · 017) ---
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  '2001-a-space-odyssey',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  '2001: A Space Odyssey',
  NULL,
  '2001: A Space Odyssey',
  'FLM · 010',
  1968, NULL, NULL, 'GB', 'en', 'classic',
  '149 min', 9.4, NULL,
  'From prehistoric bone to silent monolith, humanity meets its next threshold.',
  'Spanning millions of years, Stanley Kubrick and Arthur C. Clarke''s epic tracks an enigmatic black monolith guiding human evolution—culminating aboard the Jupiter-bound Discovery One, where astronauts face the calm menace of their onboard computer HAL 9000.',
  'Landmark hard science-fiction cinema celebrated for visual austerity, practical effects, and classical scoring.',
  '{"artwork":{"accentFrom":"#18181B","accentTo":"#000000","glow":"#F4F4F5","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'stalker',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Stalker',
  'Сталкер',
  'Stalker',
  'FLM · 011',
  1979, NULL, NULL, 'RU', 'ru', 'classic',
  '162 min', 9.3, NULL,
  'A guide leads a Writer and a Professor into a forbidden Zone where desires come true.',
  'Through decaying industrial marshlands watched by armed sentries, a weathered Stalker escorts two disillusioned intellectuals toward the Room—a legendary chamber said to grant its visitor''s deepest, truest wish.',
  'Directed by Andrei Tarkovsky; loosely adapted from Arkady and Boris Strugatsky''s 1972 novel Roadside Picnic.',
  '{"artwork":{"accentFrom":"#365314","accentTo":"#09090B","glow":"#A3E635","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'solaris-film',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Solaris',
  'Солярис',
  'Solaris',
  'FLM · 012',
  1972, NULL, NULL, 'RU', 'ru', 'classic',
  '167 min', 9.1, NULL,
  'A sentient ocean returns the dead to orbit around a grieving psychologist.',
  'Sent to evaluate the crumbling crew of a space station orbiting the oceanic planet Solaris, psychologist Kris Kelvin encounters a flesh-and-blood manifestation of his late wife Hari—forced to confront memory, guilt, and the limits of human empathy.',
  'Directed by Andrei Tarkovsky from Stanisław Lem''s 1961 science-fiction novel.',
  '{"artwork":{"accentFrom":"#1E3A5F","accentTo":"#09090B","glow":"#93C5FD","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'seven-samurai',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Seven Samurai',
  '七人の侍',
  'Seven Samurai',
  'FLM · 013',
  1954, NULL, NULL, 'JP', 'ja', 'classic',
  '207 min', 9.5, NULL,
  'Seven masterless warriors defend a harvest village for nothing but bowls of rice.',
  'In sixteenth-century Japan, desperate farmers threatened by recurring bandit raids hire seven drifting rōnin—each with distinct temperament and skill—to train the village and hold the line through rain, mud, and sacrifice.',
  'Akira Kurosawa''s kinetic ensemble masterpiece, foundational to modern action and Western cinema.',
  '{"artwork":{"accentFrom":"#27272A","accentTo":"#09090B","glow":"#D4D4D8","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-matrix',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'The Matrix',
  NULL,
  'Matrix, The',
  'FLM · 014',
  1999, NULL, NULL, 'US', 'en', 'classic',
  '136 min', 9.2, NULL,
  'A hacker discovers the ordinary world is a simulated prison built by machines.',
  'Computer programmer Thomas Anderson—known online as Neo—is recruited by rebels Morpheus and Trinity, awakening outside a vast machine-run simulation to learn how perception, choice, and resistance can bend its rules.',
  'Written and directed by Lana and Lilly Wachowski; a defining synthesis of cyberpunk philosophy and kinetic action.',
  '{"artwork":{"accentFrom":"#14532D","accentTo":"#020617","glow":"#4ADE80","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'parasite',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Parasite',
  '기생충',
  'Parasite',
  'FLM · 015',
  2019, NULL, NULL, 'KR', 'ko', 'completed',
  '132 min', 9.3, NULL,
  'One struggling family infiltrates a hillside mansion—until the basement opens.',
  'Living in a cramped semi-basement apartment, the impoverished Kim family methodically secures jobs inside the sleek home of the wealthy Park family, triggering a taut, darkly comic collision of class aspiration and hidden secrets.',
  'Directed by Bong Joon-ho; first non-English-language film to win the Academy Award for Best Picture.',
  '{"artwork":{"accentFrom":"#292524","accentTo":"#0C0A09","glow":"#A8A29E","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-empire-strikes-back',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Star Wars: Episode V – The Empire Strikes Back',
  NULL,
  'Star Wars: Episode V - The Empire Strikes Back',
  'FLM · 016',
  1980, NULL, NULL, 'US', 'en', 'classic',
  '124 min', 9.3, NULL,
  'The Rebellion scatters into shadow as Luke confronts his destiny on Cloud City.',
  'Following the destruction of the Death Star, Imperial forces pursue the Rebel Alliance from the ice plains of Hoth to the gas clouds of Bespin, while Luke Skywalker trains under Jedi Master Yoda before facing Darth Vader.',
  'Directed by Irvin Kershner from a story by George Lucas; widely regarded as the dramatic apex of the Star Wars saga.',
  '{"artwork":{"accentFrom":"#1E3A8A","accentTo":"#020617","glow":"#BAE6FD","motif":"constellation"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'alien',
  (SELECT id FROM public.media_categories WHERE slug = 'movies'),
  'Alien',
  NULL,
  'Alien',
  'FLM · 017',
  1979, NULL, NULL, 'US', 'en', 'classic',
  '117 min', 9.2, NULL,
  'An industrial towing crew answers a distress signal and boards a nightmare.',
  'Rerouted to investigate an unknown beacon on a desolate moon, the working-class crew of the commercial starship Nostromo unknowingly brings a lethal, rapidly evolving organism aboard into the claustrophobic dark of deep space.',
  'Directed by Ridley Scott; fuses blue-collar industrial realism with austere cosmic horror.',
  '{"artwork":{"accentFrom":"#064E3B","accentTo":"#020617","glow":"#6EE7B7","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 6. WORK_CREATORS (28 rows: 23 primary + 5 secondary co-credits)
-- ============================================================================

-- Primary credits (23 rows, is_primary = TRUE, billing_order = 0)
INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'spirited-away'), (SELECT id FROM public.creators WHERE slug = 'hayao-miyazaki'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-anime'), (SELECT id FROM public.creators WHERE slug = 'hayao-miyazaki'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'akira-anime'), (SELECT id FROM public.creators WHERE slug = 'katsuhiro-otomo'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.creators WHERE slug = 'mamoru-oshii'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'), (SELECT id FROM public.creators WHERE slug = 'hideaki-anno'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop'), (SELECT id FROM public.creators WHERE slug = 'shinichiro-watanabe'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'perfect-blue'), (SELECT id FROM public.creators WHERE slug = 'satoshi-kon'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.creators WHERE slug = 'yasuhiro-irie'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'akira-manga'), (SELECT id FROM public.creators WHERE slug = 'katsuhiro-otomo'), 'mangaka', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-manga'), (SELECT id FROM public.creators WHERE slug = 'hayao-miyazaki'), 'mangaka', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'), (SELECT id FROM public.creators WHERE slug = 'masamune-shirow'), 'mangaka', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'berserk'), (SELECT id FROM public.creators WHERE slug = 'kentaro-miura'), 'mangaka', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'), (SELECT id FROM public.creators WHERE slug = 'hiromu-arakawa'), 'mangaka', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'chainsaw-man'), (SELECT id FROM public.creators WHERE slug = 'tatsuki-fujimoto'), 'mangaka', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = '20th-century-boys'), (SELECT id FROM public.creators WHERE slug = 'naoki-urasawa'), 'mangaka', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = '2001-a-space-odyssey'), (SELECT id FROM public.creators WHERE slug = 'stanley-kubrick'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'stalker'), (SELECT id FROM public.creators WHERE slug = 'andrei-tarkovsky'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-film'), (SELECT id FROM public.creators WHERE slug = 'andrei-tarkovsky'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'seven-samurai'), (SELECT id FROM public.creators WHERE slug = 'akira-kurosawa'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-matrix'), (SELECT id FROM public.creators WHERE slug = 'lana-wachowski'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'parasite'), (SELECT id FROM public.creators WHERE slug = 'bong-joon-ho'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.creators WHERE slug = 'irvin-kershner'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'alien'), (SELECT id FROM public.creators WHERE slug = 'ridley-scott'), 'director', 0, TRUE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

-- Secondary co-credits (5 rows, is_primary = FALSE, billing_order = 1)
INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.creators WHERE slug = 'masamune-shirow'), 'original_creator', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.creators WHERE slug = 'hiromu-arakawa'), 'original_creator', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = '2001-a-space-odyssey'), (SELECT id FROM public.creators WHERE slug = 'arthur-c-clarke'), 'co_writer', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-matrix'), (SELECT id FROM public.creators WHERE slug = 'lilly-wachowski'), 'director', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, billing_order, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.creators WHERE slug = 'george-lucas'), 'story', 1, FALSE)
ON CONFLICT (work_id, creator_id, role) DO NOTHING;

-- ============================================================================
-- 7. WORK_ORGANIZATIONS (8 rows: all anime studios, is_primary = FALSE)
-- ============================================================================
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'spirited-away'), (SELECT id FROM public.organizations WHERE slug = 'studio-ghibli'), 'studio', FALSE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-anime'), (SELECT id FROM public.organizations WHERE slug = 'topcraft'), 'studio', FALSE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'akira-anime'), (SELECT id FROM public.organizations WHERE slug = 'tokyo-movie-shinsha'), 'studio', FALSE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.organizations WHERE slug = 'production-ig'), 'studio', FALSE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'), (SELECT id FROM public.organizations WHERE slug = 'gainax'), 'studio', FALSE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop'), (SELECT id FROM public.organizations WHERE slug = 'sunrise'), 'studio', FALSE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'perfect-blue'), (SELECT id FROM public.organizations WHERE slug = 'madhouse'), 'studio', FALSE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.organizations WHERE slug = 'bones'), 'studio', FALSE)
ON CONFLICT (work_id, organization_id, role) DO NOTHING;

-- ============================================================================
-- 8. WORK_GENRES (69 rows: 3 per work)
-- ============================================================================
-- spirited-away
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'spirited-away'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'spirited-away'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'spirited-away'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- nausicaa-anime
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-anime'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-anime'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-anime'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- akira-anime
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-anime'), (SELECT id FROM public.genres WHERE slug = 'cyberpunk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-anime'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-anime'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- ghost-in-the-shell-anime
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.genres WHERE slug = 'cyberpunk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- neon-genesis-evangelion
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'), (SELECT id FROM public.genres WHERE slug = 'mecha')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- cowboy-bebop
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop'), (SELECT id FROM public.genres WHERE slug = 'noir')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- perfect-blue
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'perfect-blue'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'perfect-blue'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'perfect-blue'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- fullmetal-alchemist-brotherhood
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- akira-manga
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-manga'), (SELECT id FROM public.genres WHERE slug = 'cyberpunk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-manga'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-manga'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- nausicaa-manga
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-manga'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-manga'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-manga'), (SELECT id FROM public.genres WHERE slug = 'epic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- ghost-in-the-shell-manga
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'), (SELECT id FROM public.genres WHERE slug = 'cyberpunk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- berserk
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'berserk'), (SELECT id FROM public.genres WHERE slug = 'dark-fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'berserk'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'berserk'), (SELECT id FROM public.genres WHERE slug = 'horror')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- fullmetal-alchemist-manga
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- chainsaw-man
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'chainsaw-man'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'chainsaw-man'), (SELECT id FROM public.genres WHERE slug = 'dark-fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'chainsaw-man'), (SELECT id FROM public.genres WHERE slug = 'horror')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- 20th-century-boys
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '20th-century-boys'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '20th-century-boys'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '20th-century-boys'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- 2001-a-space-odyssey
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '2001-a-space-odyssey'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '2001-a-space-odyssey'), (SELECT id FROM public.genres WHERE slug = 'hard-sf')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = '2001-a-space-odyssey'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- stalker
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'stalker'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'stalker'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'stalker'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- solaris-film
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-film'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-film'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-film'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- seven-samurai
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'seven-samurai'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'seven-samurai'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'seven-samurai'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- the-matrix
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-matrix'), (SELECT id FROM public.genres WHERE slug = 'cyberpunk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-matrix'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-matrix'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- parasite
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'parasite'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'parasite'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'parasite'), (SELECT id FROM public.genres WHERE slug = 'crime')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- the-empire-strikes-back
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
-- alien
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'alien'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'alien'), (SELECT id FROM public.genres WHERE slug = 'horror')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'alien'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;

-- ============================================================================
-- 9. WORK_TAGS (69 rows: 3 per work, existing 32 tags only)
-- ============================================================================
-- spirited-away
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'spirited-away'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'spirited-away'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'spirited-away'), (SELECT id FROM public.tags WHERE slug = 'craft'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- nausicaa-anime
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-anime'), (SELECT id FROM public.tags WHERE slug = 'nature'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-anime'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-anime'), (SELECT id FROM public.tags WHERE slug = 'classic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- akira-anime
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-anime'), (SELECT id FROM public.tags WHERE slug = 'neon'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-anime'), (SELECT id FROM public.tags WHERE slug = 'kinetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-anime'), (SELECT id FROM public.tags WHERE slug = 'urban'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- ghost-in-the-shell-anime
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.tags WHERE slug = 'cybernetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.tags WHERE slug = 'identity'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- neon-genesis-evangelion
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'), (SELECT id FROM public.tags WHERE slug = 'identity'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- cowboy-bebop
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop'), (SELECT id FROM public.tags WHERE slug = 'noir'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- perfect-blue
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'perfect-blue'), (SELECT id FROM public.tags WHERE slug = 'identity'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'perfect-blue'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'perfect-blue'), (SELECT id FROM public.tags WHERE slug = 'urban'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- fullmetal-alchemist-brotherhood
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- akira-manga
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-manga'), (SELECT id FROM public.tags WHERE slug = 'urban'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-manga'), (SELECT id FROM public.tags WHERE slug = 'architecture'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'akira-manga'), (SELECT id FROM public.tags WHERE slug = 'kinetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- nausicaa-manga
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-manga'), (SELECT id FROM public.tags WHERE slug = 'nature'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-manga'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-manga'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- ghost-in-the-shell-manga
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'), (SELECT id FROM public.tags WHERE slug = 'cybernetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'), (SELECT id FROM public.tags WHERE slug = 'ai'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'), (SELECT id FROM public.tags WHERE slug = 'future'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- berserk
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'berserk'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'berserk'), (SELECT id FROM public.tags WHERE slug = 'masterwork'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'berserk'), (SELECT id FROM public.tags WHERE slug = 'craft'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- fullmetal-alchemist-manga
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'), (SELECT id FROM public.tags WHERE slug = 'legacy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- chainsaw-man
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'chainsaw-man'), (SELECT id FROM public.tags WHERE slug = 'kinetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'chainsaw-man'), (SELECT id FROM public.tags WHERE slug = 'cinema'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'chainsaw-man'), (SELECT id FROM public.tags WHERE slug = 'urban'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- 20th-century-boys
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '20th-century-boys'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '20th-century-boys'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '20th-century-boys'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- 2001-a-space-odyssey
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '2001-a-space-odyssey'), (SELECT id FROM public.tags WHERE slug = 'ai'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '2001-a-space-odyssey'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = '2001-a-space-odyssey'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- stalker
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'stalker'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'stalker'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'stalker'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- solaris-film
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-film'), (SELECT id FROM public.tags WHERE slug = 'memory'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-film'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'solaris-film'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- seven-samurai
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'seven-samurai'), (SELECT id FROM public.tags WHERE slug = 'masterwork'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'seven-samurai'), (SELECT id FROM public.tags WHERE slug = 'classic-feel'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'seven-samurai'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- the-matrix
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-matrix'), (SELECT id FROM public.tags WHERE slug = 'future'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-matrix'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-matrix'), (SELECT id FROM public.tags WHERE slug = 'kinetic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- parasite
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'parasite'), (SELECT id FROM public.tags WHERE slug = 'architecture'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'parasite'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'parasite'), (SELECT id FROM public.tags WHERE slug = 'craft'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- the-empire-strikes-back
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.tags WHERE slug = 'legacy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
-- alien
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alien'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alien'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alien'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO NOTHING;

-- ============================================================================
-- 10. WORK_FRANCHISES (10 rows)
-- ============================================================================
INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'akira-manga'), (SELECT id FROM public.franchises WHERE slug = 'akira'), 'mainline', 1, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'akira-anime'), (SELECT id FROM public.franchises WHERE slug = 'akira'), 'mainline', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-manga'), (SELECT id FROM public.franchises WHERE slug = 'nausicaa'), 'mainline', 1, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'nausicaa-anime'), (SELECT id FROM public.franchises WHERE slug = 'nausicaa'), 'mainline', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'), (SELECT id FROM public.franchises WHERE slug = 'ghost-in-the-shell'), 'mainline', 1, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'), (SELECT id FROM public.franchises WHERE slug = 'ghost-in-the-shell'), 'mainline', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'), (SELECT id FROM public.franchises WHERE slug = 'fullmetal-alchemist'), 'mainline', 1, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'), (SELECT id FROM public.franchises WHERE slug = 'fullmetal-alchemist'), 'mainline', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'cowboy-bebop'), (SELECT id FROM public.franchises WHERE slug = 'cowboy-bebop'), 'mainline', 1, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.franchises WHERE slug = 'star-wars'), 'mainline', 2, TRUE)
ON CONFLICT (work_id, franchise_id) DO NOTHING;

-- ============================================================================
-- 11. WORK_UNIVERSES (1 row)
-- ============================================================================
INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES ((SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'), (SELECT id FROM public.fictional_universes WHERE slug = 'star-wars-universe'), 'canon', TRUE)
ON CONFLICT (work_id, universe_id) DO NOTHING;

-- ============================================================================
-- 12. VERIFIED CONNECTIONS (5 rows)
--     Directionality: source_work_id = derived / sequel work,
--                     target_work_id = original / parent work.
-- ============================================================================
INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'nausicaa-anime'),
  (SELECT id FROM public.works WHERE slug = 'nausicaa-manga'),
  'adaptation_of', FALSE,
  'Hayao Miyazaki''s 1984 animated feature adapts the early arc of his serialized manga Nausicaä of the Valley of the Wind (Wikidata Q8885676 -> Q95047).',
  'wikidata_claim', 'Wikidata (Q8885676 -> Q95047)', 'https://www.wikidata.org/wiki/Q8885676'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'akira-anime'),
  (SELECT id FROM public.works WHERE slug = 'akira-manga'),
  'adaptation_of', FALSE,
  'Katsuhiro Otomo''s 1988 animated film adapts his ongoing cyberpunk manga Akira, condensing its opening and closing acts into a standalone climax (Wikidata Q1905968 -> Q91486).',
  'wikidata_claim', 'Wikidata (Q1905968 -> Q91486)', 'https://www.wikidata.org/wiki/Q1905968'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'),
  (SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'),
  'adaptation_of', FALSE,
  'Mamoru Oshii''s 1995 animated feature adapts Masamune Shirow''s 1989 cyberpunk manga Ghost in the Shell (Wikidata Q1066948 -> Q92582).',
  'wikidata_claim', 'Wikidata (Q1066948 -> Q92582)', 'https://www.wikidata.org/wiki/Q1066948'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'),
  (SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'),
  'adaptation_of', FALSE,
  'Bones'' 2009 television anime series Fullmetal Alchemist: Brotherhood adapts Hiromu Arakawa''s complete 27-volume manga (Wikidata Q437808 -> Q189562).',
  'wikidata_claim', 'Wikidata (Q437808 -> Q189562)', 'https://www.wikidata.org/wiki/Q437808'
) ON CONFLICT DO NOTHING;

INSERT INTO public.verified_connections (
  source_work_id, target_work_id, relation_type, is_bidirectional,
  explanation, evidence_type, evidence_source, evidence_url
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'),
  (SELECT id FROM public.works WHERE slug = 'star-wars-a-new-hope'),
  'sequel_to', FALSE,
  'Star Wars: Episode V – The Empire Strikes Back (1980) is the direct theatrical sequel to Star Wars: Episode IV – A New Hope (1977) (Wikidata Q181795 -> Q17738).',
  'wikidata_claim', 'Wikidata (Q181795 -> Q17738)', 'https://www.wikidata.org/wiki/Q181795'
) ON CONFLICT DO NOTHING;

-- ============================================================================
-- 13. EXTERNAL IDENTIFIERS (38 rows: 23 Wikidata + 15 AniList)
--     Partial unique index: uq_ext_id_work (provider, external_id) WHERE work_id IS NOT NULL
-- ============================================================================
-- Anime (8 Wikidata + 8 AniList)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q155653', 'https://www.wikidata.org/wiki/Q155653', (SELECT id FROM public.works WHERE slug = 'spirited-away'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '199', 'https://anilist.co/anime/199', (SELECT id FROM public.works WHERE slug = 'spirited-away'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q8885676', 'https://www.wikidata.org/wiki/Q8885676', (SELECT id FROM public.works WHERE slug = 'nausicaa-anime'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '572', 'https://anilist.co/anime/572', (SELECT id FROM public.works WHERE slug = 'nausicaa-anime'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1905968', 'https://www.wikidata.org/wiki/Q1905968', (SELECT id FROM public.works WHERE slug = 'akira-anime'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '47', 'https://anilist.co/anime/47', (SELECT id FROM public.works WHERE slug = 'akira-anime'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1066948', 'https://www.wikidata.org/wiki/Q1066948', (SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '43', 'https://anilist.co/anime/43', (SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-anime'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q662', 'https://www.wikidata.org/wiki/Q662', (SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30', 'https://anilist.co/anime/30', (SELECT id FROM public.works WHERE slug = 'neon-genesis-evangelion'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q101244908', 'https://www.wikidata.org/wiki/Q101244908', (SELECT id FROM public.works WHERE slug = 'cowboy-bebop'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '1', 'https://anilist.co/anime/1', (SELECT id FROM public.works WHERE slug = 'cowboy-bebop'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1205051', 'https://www.wikidata.org/wiki/Q1205051', (SELECT id FROM public.works WHERE slug = 'perfect-blue'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '437', 'https://anilist.co/anime/437', (SELECT id FROM public.works WHERE slug = 'perfect-blue'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q437808', 'https://www.wikidata.org/wiki/Q437808', (SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '5114', 'https://anilist.co/anime/5114', (SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-brotherhood'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Manga (7 Wikidata + 7 AniList)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q91486', 'https://www.wikidata.org/wiki/Q91486', (SELECT id FROM public.works WHERE slug = 'akira-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30664', 'https://anilist.co/manga/30664', (SELECT id FROM public.works WHERE slug = 'akira-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q95047', 'https://www.wikidata.org/wiki/Q95047', (SELECT id FROM public.works WHERE slug = 'nausicaa-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30651', 'https://anilist.co/manga/30651', (SELECT id FROM public.works WHERE slug = 'nausicaa-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q92582', 'https://www.wikidata.org/wiki/Q92582', (SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '31023', 'https://anilist.co/manga/31023', (SELECT id FROM public.works WHERE slug = 'ghost-in-the-shell-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q18558978', 'https://www.wikidata.org/wiki/Q18558978', (SELECT id FROM public.works WHERE slug = 'berserk'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30002', 'https://anilist.co/manga/30002', (SELECT id FROM public.works WHERE slug = 'berserk'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q189562', 'https://www.wikidata.org/wiki/Q189562', (SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30025', 'https://anilist.co/manga/30025', (SELECT id FROM public.works WHERE slug = 'fullmetal-alchemist-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q65240543', 'https://www.wikidata.org/wiki/Q65240543', (SELECT id FROM public.works WHERE slug = 'chainsaw-man'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '105778', 'https://anilist.co/manga/105778', (SELECT id FROM public.works WHERE slug = 'chainsaw-man'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q91458', 'https://www.wikidata.org/wiki/Q91458', (SELECT id FROM public.works WHERE slug = '20th-century-boys'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30003', 'https://anilist.co/manga/30003', (SELECT id FROM public.works WHERE slug = '20th-century-boys'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Movies (8 Wikidata)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q103474', 'https://www.wikidata.org/wiki/Q103474', (SELECT id FROM public.works WHERE slug = '2001-a-space-odyssey'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q200437', 'https://www.wikidata.org/wiki/Q200437', (SELECT id FROM public.works WHERE slug = 'stalker'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q125772', 'https://www.wikidata.org/wiki/Q125772', (SELECT id FROM public.works WHERE slug = 'solaris-film'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q189540', 'https://www.wikidata.org/wiki/Q189540', (SELECT id FROM public.works WHERE slug = 'seven-samurai'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q83495', 'https://www.wikidata.org/wiki/Q83495', (SELECT id FROM public.works WHERE slug = 'the-matrix'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q61448040', 'https://www.wikidata.org/wiki/Q61448040', (SELECT id FROM public.works WHERE slug = 'parasite'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q181795', 'https://www.wikidata.org/wiki/Q181795', (SELECT id FROM public.works WHERE slug = 'the-empire-strikes-back'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q103569', 'https://www.wikidata.org/wiki/Q103569', (SELECT id FROM public.works WHERE slug = 'alien'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

COMMIT;
