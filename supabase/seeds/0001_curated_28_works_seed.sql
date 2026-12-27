-- ============================================================================
-- KROMA — Stage 2C Review-Only Initial Seed SQL (28 Curated Works)
-- File:    supabase/seeds/0001_curated_28_works_seed.sql
-- Sources: src/data/categories.ts, src/data/media.ts,
--          src/data/artwork.ts, src/data/collections.ts, public/artwork/*.jpg
-- Target:  PostgreSQL 15+ (Supabase) — schema 0001_initial_schema.sql
--
-- SAFETY & REVIEW NOTES:
--   • DO NOT execute blindly — review thoroughly before running in Supabase.
--   • This file is strictly separate from supabase/migrations/.
--   • Wrapped in BEGIN ... COMMIT (atomic: all-or-nothing).
--   • ZERO destructive statements (no DROP, TRUNCATE, or DELETE).
--   • Idempotent: safe to re-run without creating duplicate rows (ON CONFLICT).
--   • Does NOT touch the generated column works.search_vector.
--   • Does NOT insert into any of the 5 internal tables or 13 unpopulated
--     entity/connection tables (zero invented data).
--
-- EXPECTED ROW COUNTS (14 seeded tables = 457 rows total):
--   1.  media_categories      : 15  (7 active, 8 inactive)
--   2.  works                 : 28  (4 featured, 14 trending)
--   3.  genres                : 31
--   4.  work_genres           : 84
--   5.  tags                  : 32
--   6.  work_tags             : 143
--   7.  creators              : 18
--   8.  work_creators         : 20
--   9.  organizations         : 7
--   10. work_organizations    : 8
--   11. media_assets          : 28
--   12. work_media_assets     : 28
--   13. collections           : 3
--   14. collection_items      : 12
--
-- INTENTIONALLY UNSEEDED (0 rows — no source data in Stage 0):
--   fictional_universes, franchises, franchise_universes, work_franchises,
--   work_universes, characters, character_aliases, locations, work_characters,
--   work_locations, external_identifiers, verified_connections, ai_connections,
--   ingestion_runs, ingestion_checkpoints, raw_payload_cache,
--   ai_pipeline_runs, ai_work_embeddings
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. MEDIA CATEGORIES (15 rows: 7 active, 8 inactive)
-- ============================================================================
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('anime', 'Anime', 'Anime', 'ANM', 'moving_image', 'cel', 'Hand-painted atmospheres, kinetic framing, and serialized wonder.', 1, TRUE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('manga', 'Manga', 'Manga', 'MNG', 'print', 'manga', 'Ink, negative space, and visual pacing across bound panels.', 2, TRUE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('movies', 'Movie', 'Movies', 'FLM', 'moving_image', 'cinema', 'Widescreen cinema composed for quiet rooms and lingering echoes.', 3, TRUE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('tv-series', 'TV Series', 'TV Series', 'TVS', 'moving_image', 'broadcast', 'Long-form television, labyrinthine arcs, and ensemble tension.', 4, TRUE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('video-games', 'Video Game', 'Video Games', 'GME', 'interactive', 'game', 'Interactive architecture, authored systems, and mythic play.', 5, TRUE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('books', 'Book', 'Books', 'BOK', 'print', 'book', 'Speculative fiction, sweeping sagas, and enduring printed prose.', 6, TRUE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('music', 'Music', 'Music', 'MUS', 'audio', 'vinyl', 'Nocturnal albums, analog warmth, and archival studio recordings.', 7, TRUE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('manhwa', 'Manhwa', 'Manhwa', 'MHW', 'print', 'manga', 'Korean vertical-scroll comics, bold color palettes, and serialized drama.', 8, FALSE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('manhua', 'Manhua', 'Manhua', 'MHU', 'print', 'manga', 'Chinese illustrated narratives spanning historical epics and modern fantasy.', 9, FALSE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('visual-novels', 'Visual Novel', 'Visual Novels', 'VNV', 'interactive', 'editorial', 'Branching literary fiction paired with character art and original scores.', 10, FALSE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('light-novels', 'Light Novel', 'Light Novels', 'LNV', 'print', 'book', 'Fast-paced illustrated Japanese novels anchoring vast cross-media worlds.', 11, FALSE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('web-novels', 'Web Novel', 'Web Novels', 'WNV', 'print', 'editorial', 'Serialized digital fiction built chapter by chapter across global readerships.', 12, FALSE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('comics', 'Comic', 'Comics', 'CMX', 'print', 'manga', 'Issue-based sequential art across indie presses and mythic universes.', 13, FALSE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('graphic-novels', 'Graphic Novel', 'Graphic Novels', 'GRN', 'print', 'book', 'Self-contained long-form visual literature and illustrated memoir.', 14, FALSE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;
INSERT INTO public.media_categories (slug, label, plural_label, short_code, format_family, frame_treatment, description, display_order, is_active) VALUES ('documentaries', 'Documentary', 'Documentaries', 'DOC', 'moving_image', 'editorial', 'Non-fiction cinema, archival essays, and investigative portraits.', 15, FALSE) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, plural_label = EXCLUDED.plural_label, short_code = EXCLUDED.short_code, format_family = EXCLUDED.format_family, frame_treatment = EXCLUDED.frame_treatment, description = EXCLUDED.description, display_order = EXCLUDED.display_order, is_active = EXCLUDED.is_active;

-- ============================================================================
-- 2. WORKS (28 rows; exact slugs preserved for routes & bookmarks)
-- ============================================================================
INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'frieren-beyond-journeys-end', (SELECT id FROM public.media_categories WHERE slug = 'anime'), 'Frieren: Beyond Journey''s End', '葬送のフリーレン', 'Frieren: Beyond Journey''s End', 'ANM · 001',
  2023, NULL, NULL, NULL, NULL, 'ongoing',
  '28 Episodes', 9.4, NULL,
  'What remains after the heroes have already saved the world.', 'After a decade-long quest to defeat the Demon King, an immortal elf mage confronts the brevity of human life and sets off northward once more to understand the friends she barely had time to know.', 'Rarely does fantasy breathe this gently. Every quiet tavern stop and seasonal montage lands with the emotional gravity of a grand finale.', '{"legacyId":"anm-01","artwork":{"accentFrom":"#1E3A5F","accentTo":"#0B1120","glow":"#93C5FD","motif":"constellation"}}'::jsonb,
  TRUE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'orb-on-the-movements-of-the-earth', (SELECT id FROM public.media_categories WHERE slug = 'anime'), 'Orb: On the Movements of the Earth', 'チ。―地球の運動について―', 'Orb: On the Movements of the Earth', 'ANM · 002',
  2024, NULL, NULL, NULL, NULL, 'completed',
  '25 Episodes', 9.1, NULL,
  'Truth handed forward like a lantern in the dark.', 'In 15th-century Europe, forbidden heliocentrism passes secretly from scholar to heretic across generations, turning a mathematical idea into a dangerous act of devotion.', 'An incandescent thriller about curiosity and legacy, lit by candlelight, ink, and star charts.', '{"legacyId":"anm-02","artwork":{"accentFrom":"#4A2C1D","accentTo":"#0D090A","glow":"#E5B567","motif":"eclipse"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'pluto', (SELECT id FROM public.media_categories WHERE slug = 'anime'), 'Pluto', 'プルートウ', 'Pluto', 'ANM · 003',
  2023, NULL, NULL, NULL, NULL, 'completed',
  '8 Episodes', 8.7, NULL,
  'A murder mystery written in rain, memory, and silicon.', 'When the world''s seven most advanced robots are systematically destroyed, Europol detective Gesicht uncovers a trail of grief connecting humanity''s wars to the nature of machine empathy.', 'Feature-length episodes steeped in neo-noir patience, transforming classic sci-fi mythology into a haunting elegy.', '{"legacyId":"anm-03","artwork":{"accentFrom":"#27273F","accentTo":"#090A12","glow":"#A5B4FC","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'cyberpunk-edgerunners', (SELECT id FROM public.media_categories WHERE slug = 'anime'), 'Cyberpunk: Edgerunners', 'サイバーパンク エッジランナーズ', 'Cyberpunk: Edgerunners', 'ANM · 004',
  2022, NULL, NULL, NULL, NULL, 'completed',
  '10 Episodes', 8.8, NULL,
  'Live too bright in Night City and the skyline remembers you.', 'A gifted street kid loses everything and turns to mercenary work amid neon-soaked excess, chasing borrowed dreams as chrome slowly overtakes his sense of self.', 'Electric direction collides with devastating intimacy—a neon tragedy engineered to stay in your chest for weeks.', '{"legacyId":"anm-04","artwork":{"accentFrom":"#5A1846","accentTo":"#0B0614","glow":"#F472B6","motif":"prism"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'vagabond', (SELECT id FROM public.media_categories WHERE slug = 'manga'), 'Vagabond', 'バガボンド', 'Vagabond', 'MNG · 001',
  1998, NULL, NULL, NULL, NULL, 'classic',
  '37 Volumes', 9.5, NULL,
  'The sword is only a mirror for the spirit.', 'Loosely inspired by the life of Miyamoto Musashi, a fierce young wanderer walks feudal Japan in pursuit of invincibility, only to discover that true strength demands stillness and humility.', 'Brushwork that feels alive with wind and breath. One of the finest visual meditations on purpose ever inked.', '{"legacyId":"mng-01","artwork":{"accentFrom":"#3D2B1F","accentTo":"#0C0908","glow":"#F59E0B","motif":"waves"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'monster', (SELECT id FROM public.media_categories WHERE slug = 'manga'), 'Monster', 'モンスター', 'Monster', 'MNG · 002',
  1994, NULL, NULL, NULL, NULL, 'classic',
  '18 Volumes', 9.2, NULL,
  'A single choice to save a life echoes across a continent.', 'A brilliant neurosurgeon forfeits his career to save a young boy instead of a prominent politician. Nine years later, he crosses Cold War Europe to confront the terrifying man that boy became.', 'Urasawa writes like a prestige novelist with a film editor''s instinct for suspense and empathy.', '{"legacyId":"mng-02","artwork":{"accentFrom":"#2C2420","accentTo":"#09080A","glow":"#D6D3D1","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'witch-hat-atelier', (SELECT id FROM public.media_categories WHERE slug = 'manga'), 'Witch Hat Atelier', 'とんがり帽子のアトリエ', 'Witch Hat Atelier', 'MNG · 003',
  2016, NULL, NULL, NULL, NULL, 'ongoing',
  '14 Volumes', 9.0, NULL,
  'Magic is not born—it is drawn with wonder and consequence.', 'After accidentally casting a forbidden spell, an ordinary girl named Coco becomes apprentice to a wandering witch and uncovers a tightly guarded system of geometric magic.', 'Ornamental panels worthy of an illustrated fairy tale archive, anchored by a razor-sharp ethical backbone.', '{"legacyId":"mng-03","artwork":{"accentFrom":"#1E3B3B","accentTo":"#0A1014","glow":"#FCD34D","motif":"constellation"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'goodbye-eri', (SELECT id FROM public.media_categories WHERE slug = 'manga'), 'Goodbye, Eri', 'さよなら絵梨', 'Goodbye, Eri', 'MNG · 004',
  2022, NULL, NULL, NULL, NULL, 'completed',
  '1 Volume · 200 pp', 8.9, NULL,
  'Every memory is an edit we make to survive the ending.', 'Asked to film his dying mother''s final days, a teenage boy escapes ridicule through the friendship of a mysterious cinephile—blurring fiction, grief, and cinema frame by frame.', 'Structured like an indie film shot on a handheld camera; devastating, playful, and hauntingly ambiguous.', '{"legacyId":"mng-04","artwork":{"accentFrom":"#442228","accentTo":"#0B070A","glow":"#FDA4AF","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'blade-runner-2049', (SELECT id FROM public.media_categories WHERE slug = 'movies'), 'Blade Runner 2049', NULL, 'Blade Runner 2049', 'FLM · 001',
  2017, NULL, NULL, NULL, NULL, 'classic',
  '164 min', 9.3, NULL,
  'Memories carved in fog, amber dust, and falling snow.', 'A replicant blade runner unearths a long-buried secret capable of fracturing society, embarking on a desolate pilgrimage that forces him to question the authenticity of his own soul.', 'Monumental cinema of silence and light. Every frame looks forged inside an amber cathedral.', '{"legacyId":"flm-01","artwork":{"accentFrom":"#6B3418","accentTo":"#0C090C","glow":"#F59E0B","motif":"monolith"}}'::jsonb,
  TRUE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'in-the-mood-for-love', (SELECT id FROM public.media_categories WHERE slug = 'movies'), 'In the Mood for Love', '花樣年華', 'In the Mood for Love', 'FLM · 002',
  2000, NULL, NULL, NULL, NULL, 'classic',
  '98 min', 9.4, NULL,
  'Two silhouettes passing slowly beneath monsoon lamplight.', 'In 1962 Hong Kong, two neighbors realize their spouses are unfaithful. Across borrowed noodles, narrow stairwells, and unspoken glances, they rehearse a longing they refuse to betray.', 'Saturated velvet crimson, swooning strings, and the purest study of restraint in modern film history.', '{"legacyId":"flm-02","artwork":{"accentFrom":"#641A24","accentTo":"#0E0608","glow":"#FB7185","motif":"arch"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'arrival', (SELECT id FROM public.media_categories WHERE slug = 'movies'), 'Arrival', NULL, 'Arrival', 'FLM · 003',
  2016, NULL, NULL, NULL, NULL, 'completed',
  '116 min', 9.0, NULL,
  'Language bends the shape of time itself.', 'When twelve monolithic vessels hover across the globe, a linguist is recruited to decipher an alien script whose circular syntax quietly reshapes how she experiences past and future.', 'Intellectually luminous yet profoundly tender—science fiction that treats empathy as first contact.', '{"legacyId":"flm-03","artwork":{"accentFrom":"#1E2F3B","accentTo":"#070B0E","glow":"#94A3B8","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'dune-part-two', (SELECT id FROM public.media_categories WHERE slug = 'movies'), 'Dune: Part Two', NULL, 'Dune: Part Two', 'FLM · 004',
  2024, NULL, NULL, NULL, NULL, 'new_release',
  '166 min', 9.1, NULL,
  'Prophecy burns brightest at the edge of the desert.', 'Paul Atreides unites with the Fremen across the dunes of Arrakis, stepping reluctantly into a mythos of vengeance, ecology, and empire whose shadow reaches across the stars.', 'Brutalist mythmaking on an operatic scale—wind, bass, and stark monochrome suns etched into memory.', '{"legacyId":"flm-04","artwork":{"accentFrom":"#5C3D1E","accentTo":"#0A0806","glow":"#E5B567","motif":"eclipse"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'severance', (SELECT id FROM public.media_categories WHERE slug = 'tv-series'), 'Severance', NULL, 'Severance', 'TVS · 001',
  2022, NULL, NULL, NULL, NULL, 'ongoing',
  '2 Seasons', 9.1, NULL,
  'What if the person at your desk never met your grief?', 'Employees at Lumon Industries undergo a surgical procedure dividing work memories from personal lives—until an unraveling coworker forces both halves to search for the truth.', 'Symmetrical fluorescent corridors turned into hypnotic psychological horror with razor-dry wit.', '{"legacyId":"tvs-01","artwork":{"accentFrom":"#15323E","accentTo":"#070B0E","glow":"#38BDF8","motif":"grid"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'andor', (SELECT id FROM public.media_categories WHERE slug = 'tv-series'), 'Andor', NULL, 'Andor', 'TVS · 002',
  2022, NULL, NULL, NULL, NULL, 'completed',
  '2 Seasons', 9.0, NULL,
  'Rebellions are built in quiet rooms before the sky catches fire.', 'Before becoming a rebel intelligence officer, Cassian Andor drifts through an authoritarian galaxy where ordinary machinists, bureaucrats, and thieves decide what freedom costs.', 'Tactile sets, razor-sharp monologues, and prestige espionage drama dressed in weathered sci-fi.', '{"legacyId":"tvs-02","artwork":{"accentFrom":"#3B2822","accentTo":"#0A0808","glow":"#FB923C","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'dark', (SELECT id FROM public.media_categories WHERE slug = 'tv-series'), 'Dark', NULL, 'Dark', 'TVS · 003',
  2017, NULL, NULL, NULL, NULL, 'completed',
  '3 Seasons · 26 Ep', 9.2, NULL,
  'The beginning is the end, and the rain never stops in Winden.', 'When two children vanish in a forested German town, four estranged families unravel a multigenerational time loop bound together by caves, nuclear cooling towers, and fate.', 'Clockwork storytelling that never loses its aching human pulse. Every clue pays off with surgical precision.', '{"legacyId":"tvs-03","artwork":{"accentFrom":"#1E262E","accentTo":"#06080A","glow":"#FDE047","motif":"eclipse"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'shogun', (SELECT id FROM public.media_categories WHERE slug = 'tv-series'), 'Shōgun', NULL, 'Shōgun', 'TVS · 004',
  2024, NULL, NULL, NULL, NULL, 'ongoing',
  '10 Episodes', 9.0, NULL,
  'Power shifts on the syllable unspoken.', 'In 1600 Japan, an English pilot shipwrecked amid a looming civil war becomes entangled with Lord Toranaga and a devout translator navigating honor, faith, and survival.', 'Foggy coastlines, lantern-lit diplomacy, and immense stillness—television crafted like cinema.', '{"legacyId":"tvs-04","artwork":{"accentFrom":"#3D2B24","accentTo":"#08090C","glow":"#E5B567","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'disco-elysium', (SELECT id FROM public.media_categories WHERE slug = 'video-games'), 'Disco Elysium', NULL, 'Disco Elysium', 'GME · 001',
  2019, NULL, NULL, NULL, NULL, 'classic',
  '25–35 hrs', 9.5, NULL,
  'A shattered detective negotiating with the voices inside his own head.', 'Waking with zero memory inside a rain-soaked hostel in Revachol, an amnesiac detective investigates a political murder while twenty-four fractured instincts argue for control of his soul.', 'Oil-painted desolation paired with the sharpest, funniest, most heartbreaking script in interactive media.', '{"legacyId":"gme-01","artwork":{"accentFrom":"#2F3D36","accentTo":"#0B0D0F","glow":"#A3E635","motif":"prism"}}'::jsonb,
  TRUE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'elden-ring', (SELECT id FROM public.media_categories WHERE slug = 'video-games'), 'Elden Ring', NULL, 'Elden Ring', 'GME · 002',
  2022, NULL, NULL, NULL, NULL, 'completed',
  '65–110 hrs', 9.6, NULL,
  'Beneath a golden canopy, ruins whisper of broken gods.', 'Called back across the sea to the Lands Between, a lone Tarnished rides through sunken cathedrals, scarlet wastes, and starlit caverns to mend—or shatter—the fractured Elden Ring.', 'An astonishing cathedral of environmental storytelling where every horizon looks like a painting.', '{"legacyId":"gme-02","artwork":{"accentFrom":"#4B3A18","accentTo":"#090806","glow":"#E5B567","motif":"eclipse"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'hollow-knight', (SELECT id FROM public.media_categories WHERE slug = 'video-games'), 'Hollow Knight', NULL, 'Hollow Knight', 'GME · 003',
  2017, NULL, NULL, NULL, NULL, 'classic',
  '30–45 hrs', 9.2, NULL,
  'A silent vessel descending through a kingdom of rain and memory.', 'Explore Hallownest, a hand-illustrated subterranean realm of forgotten insects, echoing glass cities, and mournful piano chords buried beneath a fading lantern town.', 'Pure melancholic wonder. Every cavern feels both perilous and strangely comforting.', '{"legacyId":"gme-03","artwork":{"accentFrom":"#1E2B3A","accentTo":"#07090D","glow":"#7DD3FC","motif":"arch"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'alan-wake-2', (SELECT id FROM public.media_categories WHERE slug = 'video-games'), 'Alan Wake 2', NULL, 'Alan Wake 2', 'GME · 004',
  2023, NULL, NULL, NULL, NULL, 'completed',
  '20–25 hrs', 9.0, NULL,
  'Rewrite the draft before the dark city rewrites you.', 'An FBI profiler investigating ritualistic murders in the Pacific Northwest converges with a trapped novelist writing his way out of a surreal, neon-noir shadow version of New York.', 'Audaciously blends live-action cinema, musical theater, and survival horror into something wholly singular.', '{"legacyId":"gme-04","artwork":{"accentFrom":"#3D1824","accentTo":"#070609","glow":"#F87171","motif":"monolith"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'piranesi', (SELECT id FROM public.media_categories WHERE slug = 'books'), 'Piranesi', NULL, 'Piranesi', 'BOK · 001',
  2020, NULL, NULL, NULL, NULL, 'completed',
  '272 Pages', 9.2, NULL,
  'The beauty of the House is immeasurable; its kindness infinite.', 'Inside an endless labyrinth of neoclassical halls where ocean tides thunder up marble staircases, a gentle diarist catalogues statues and birds—until a hidden message reveals a sixteenth person.', 'An unforgettable architectural dream that turns solitude, memory, and wonder into luminous prose.', '{"legacyId":"bok-01","artwork":{"accentFrom":"#1E333E","accentTo":"#070B0E","glow":"#E2E8F0","motif":"arch"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-three-body-problem', (SELECT id FROM public.media_categories WHERE slug = 'books'), 'The Three-Body Problem', '三体', 'The Three-Body Problem', 'BOK · 002',
  2008, NULL, NULL, NULL, NULL, 'classic',
  '416 Pages', 8.9, NULL,
  'Do not answer. Do not answer. Do not answer.', 'A secret military broadcast from Earth reaches a dying civilization trapped beneath three chaotic suns, setting off a centuries-spanning game of physics, paranoia, and cosmic scale.', 'Dizzying conceptual grandeur that makes the night sky feel simultaneously electric and terrifying.', '{"legacyId":"bok-02","artwork":{"accentFrom":"#282040","accentTo":"#07070D","glow":"#C084FC","motif":"constellation"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'pachinko', (SELECT id FROM public.media_categories WHERE slug = 'books'), 'Pachinko', NULL, 'Pachinko', 'BOK · 003',
  2017, NULL, NULL, NULL, NULL, 'completed',
  '490 Pages', 9.1, NULL,
  'History has failed us, but no matter.', 'Beginning in early 1900s Korea, four generations of a resilient immigrant family endure exile, prejudice, and quiet devotion across Busan and Osaka.', 'Compassionate, sweeping, and deeply grounded—the rare saga where every small sacrifice echoes decades forward.', '{"legacyId":"bok-03","artwork":{"accentFrom":"#44281D","accentTo":"#0C0908","glow":"#FDBA74","motif":"grid"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'the-left-hand-of-darkness', (SELECT id FROM public.media_categories WHERE slug = 'books'), 'The Left Hand of Darkness', NULL, 'The Left Hand of Darkness', 'BOK · 004',
  1969, NULL, NULL, NULL, NULL, 'classic',
  '304 Pages', 9.0, NULL,
  'Light is the left hand of darkness, and darkness the right hand of light.', 'A lone human envoy travels to the frozen planet of Gethen to invite its nations into an interstellar union, forging an extraordinary bond across ice and cultural misunderstanding.', 'Crisp winter prose that reshaped speculative fiction with anthropological grace and enduring warmth.', '{"legacyId":"bok-04","artwork":{"accentFrom":"#1E3144","accentTo":"#080B10","glow":"#BAE6FD","motif":"waves"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'blonde', (SELECT id FROM public.media_categories WHERE slug = 'music'), 'Blonde', NULL, 'Blonde', 'MUS · 001',
  2016, NULL, NULL, NULL, NULL, 'classic',
  '60 min · LP', 9.5, NULL,
  'Sunlight drifting across empty highway mirrors at 3 a.m.', 'An impressionistic suite of pitched vocals, bare electric guitars, and fractured recollections exploring youth, queer longing, fame, and the ache of remembering too clearly.', 'Feels less like a tracklist and more like flipping through sun-bleached Polaroids inside a darkened room.', '{"legacyId":"mus-01","artwork":{"accentFrom":"#1E3E33","accentTo":"#080C0A","glow":"#6EE7B7","motif":"vinyl"}}'::jsonb,
  TRUE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'random-access-memories', (SELECT id FROM public.media_categories WHERE slug = 'music'), 'Random Access Memories', NULL, 'Random Access Memories', 'MUS · 002',
  2013, NULL, NULL, NULL, NULL, 'classic',
  '74 min · LP', 9.2, NULL,
  'Human warmth sculpted inside chrome microphones.', 'Trading harsh club compression for analog studios, session legends, and orchestral swells, Daft Punk built a gleaming love letter to the golden era of recorded sound.', 'Lush, nocturnal, and meticulously engineered—like cruising a coastal highway beneath glass skyscrapers.', '{"legacyId":"mus-02","artwork":{"accentFrom":"#3F3518","accentTo":"#08080A","glow":"#E5B567","motif":"vinyl"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'in-rainbows', (SELECT id FROM public.media_categories WHERE slug = 'music'), 'In Rainbows', NULL, 'In Rainbows', 'MUS · 003',
  2007, NULL, NULL, NULL, NULL, 'classic',
  '42 min · LP', 9.4, NULL,
  'Iridescent warmth glowing inside quiet digital anxiety.', 'Intimate, rhythmic, and weightless, Radiohead''s seventh studio album pairs delicate acoustic picking with hypnotic drum loops and some of the band''s most tender melodies.', 'A midnight masterpiece of texture and restraint—every percussion ghost note lands like rain on glass.', '{"legacyId":"mus-03","artwork":{"accentFrom":"#4B2318","accentTo":"#0A070A","glow":"#38BDF8","motif":"vinyl"}}'::jsonb,
  FALSE, TRUE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

INSERT INTO public.works (
  slug, category_id, title, original_title, sort_title, edition_code,
  release_year, release_date, end_year, origin_country, original_language, status,
  duration_or_length, rating_score, popularity_rank,
  tagline, synopsis, editorial_note, attributes,
  is_featured, is_trending, is_published
) VALUES (
  'selected-ambient-works-85-92', (SELECT id FROM public.media_categories WHERE slug = 'music'), 'Selected Ambient Works 85–92', NULL, 'Selected Ambient Works 85–92', 'MUS · 004',
  1992, NULL, NULL, NULL, NULL, 'classic',
  '75 min · LP', 9.1, NULL,
  'Dreaming cassette loops from an imagined future.', 'Recorded on homemade synthesizers and weathered tape decks, Richard D. James''s debut dissolves beats into drifting chords that feel equal parts lullaby and architectural fog.', 'Still sounds thirty years ahead of its time—ideal late-night accompaniment for reading or wandering.', '{"legacyId":"mus-04","artwork":{"accentFrom":"#1A2E3A","accentTo":"#06080B","glow":"#22D3EE","motif":"vinyl"}}'::jsonb,
  FALSE, FALSE, TRUE
) ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  title = EXCLUDED.title,
  original_title = EXCLUDED.original_title,
  sort_title = EXCLUDED.sort_title,
  edition_code = EXCLUDED.edition_code,
  release_year = EXCLUDED.release_year,
  status = EXCLUDED.status,
  duration_or_length = EXCLUDED.duration_or_length,
  rating_score = EXCLUDED.rating_score,
  tagline = EXCLUDED.tagline,
  synopsis = EXCLUDED.synopsis,
  editorial_note = EXCLUDED.editorial_note,
  attributes = EXCLUDED.attributes,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_published = EXCLUDED.is_published;

-- ============================================================================
-- 3. GENRES (31 unique rows)
-- ============================================================================
INSERT INTO public.genres (slug, name) VALUES ('action', 'Action') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('action-rpg', 'Action RPG') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('adventure', 'Adventure') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('alternative', 'Alternative') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('ambient', 'Ambient') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('art-pop', 'Art Pop') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('art-rock', 'Art Rock') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('classic', 'Classic') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('cyberpunk', 'Cyberpunk') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('disco', 'Disco') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('drama', 'Drama') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('electronic', 'Electronic') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('epic', 'Epic') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('fantasy', 'Fantasy') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('funk', 'Funk') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('hard-sf', 'Hard SF') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('historical', 'Historical') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('horror', 'Horror') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('idm', 'IDM') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('literary', 'Literary') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('metroidvania', 'Metroidvania') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('mystery', 'Mystery') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('noir', 'Noir') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('psychological', 'Psychological') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('r-and-b', 'R&B') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('romance', 'Romance') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('rpg', 'RPG') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('sci-fi', 'Sci-Fi') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('slice-of-life', 'Slice of Life') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('soul', 'Soul') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.genres (slug, name) VALUES ('thriller', 'Thriller') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- ============================================================================
-- 4. WORK_GENRES (84 rows)
-- ============================================================================
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.genres WHERE slug = 'noir')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.genres WHERE slug = 'cyberpunk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.genres WHERE slug = 'action')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.genres WHERE slug = 'psychological')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.genres WHERE slug = 'slice-of-life')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.genres WHERE slug = 'noir')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.genres WHERE slug = 'romance')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.genres WHERE slug = 'epic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.genres WHERE slug = 'rpg')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.genres WHERE slug = 'noir')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.genres WHERE slug = 'action-rpg')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.genres WHERE slug = 'metroidvania')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.genres WHERE slug = 'adventure')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.genres WHERE slug = 'horror')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.genres WHERE slug = 'thriller')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.genres WHERE slug = 'fantasy')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.genres WHERE slug = 'literary')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.genres WHERE slug = 'mystery')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.genres WHERE slug = 'hard-sf')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.genres WHERE slug = 'historical')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.genres WHERE slug = 'drama')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.genres WHERE slug = 'literary')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.genres WHERE slug = 'sci-fi')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.genres WHERE slug = 'literary')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.genres WHERE slug = 'classic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.genres WHERE slug = 'r-and-b')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.genres WHERE slug = 'art-pop')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.genres WHERE slug = 'soul')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.genres WHERE slug = 'disco')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.genres WHERE slug = 'funk')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.genres WHERE slug = 'art-rock')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.genres WHERE slug = 'alternative')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.genres WHERE slug = 'ambient')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.genres WHERE slug = 'idm')) ON CONFLICT (work_id, genre_id) DO NOTHING;
INSERT INTO public.work_genres (work_id, genre_id) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.genres WHERE slug = 'electronic')) ON CONFLICT (work_id, genre_id) DO NOTHING;

-- ============================================================================
-- 5. TAGS (32 unique rows; tag_group defaults to 'theme')
-- ============================================================================
INSERT INTO public.tags (slug, name, tag_group) VALUES ('ai', 'ai', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('architecture', 'architecture', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('astronomy', 'astronomy', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('atmospheric', 'atmospheric', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('cinema', 'cinema', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('classic', 'classic', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('classic-feel', 'classic-feel', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('craft', 'craft', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('cybernetic', 'cybernetic', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('epic', 'epic', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('future', 'future', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('identity', 'identity', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('intimate', 'intimate', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('kinetic', 'kinetic', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('labyrinth', 'labyrinth', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('legacy', 'legacy', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('masterwork', 'masterwork', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('melancholic', 'melancholic', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('memory', 'memory', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('moral-dilemma', 'moral-dilemma', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('mystery', 'mystery', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('mythic', 'mythic', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('nature', 'nature', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('neon', 'neon', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('noir', 'noir', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('philosophy', 'philosophy', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('slow-burn', 'slow-burn', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('solitude', 'solitude', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('tense', 'tense', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('urban', 'urban', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('wonder', 'wonder', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.tags (slug, name, tag_group) VALUES ('worldbuilding', 'worldbuilding', 'theme') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- ============================================================================
-- 6. WORK_TAGS (143 rows; positional weight preserves order)
-- ============================================================================
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.tags WHERE slug = 'memory'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.tags WHERE slug = 'astronomy'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.tags WHERE slug = 'legacy'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.tags WHERE slug = 'tense'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.tags WHERE slug = 'classic-feel'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.tags WHERE slug = 'noir'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.tags WHERE slug = 'identity'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.tags WHERE slug = 'ai'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.tags WHERE slug = 'cybernetic'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.tags WHERE slug = 'neon'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.tags WHERE slug = 'urban'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.tags WHERE slug = 'kinetic'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.tags WHERE slug = 'future'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.tags WHERE slug = 'nature'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.tags WHERE slug = 'classic'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.tags WHERE slug = 'masterwork'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.tags WHERE slug = 'noir'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.tags WHERE slug = 'identity'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.tags WHERE slug = 'moral-dilemma'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.tags WHERE slug = 'classic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.tags WHERE slug = 'craft'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.tags WHERE slug = 'memory'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.tags WHERE slug = 'cinema'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.tags WHERE slug = 'identity'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.tags WHERE slug = 'neon'), 6, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.tags WHERE slug = 'memory'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.tags WHERE slug = 'identity'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.tags WHERE slug = 'future'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.tags WHERE slug = 'memory'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.tags WHERE slug = 'urban'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.tags WHERE slug = 'classic'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.tags WHERE slug = 'memory'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.tags WHERE slug = 'future'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.tags WHERE slug = 'memory'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.tags WHERE slug = 'identity'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.tags WHERE slug = 'architecture'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.tags WHERE slug = 'mystery'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.tags WHERE slug = 'tense'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.tags WHERE slug = 'future'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.tags WHERE slug = 'urban'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.tags WHERE slug = 'classic-feel'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.tags WHERE slug = 'memory'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.tags WHERE slug = 'labyrinth'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.tags WHERE slug = 'epic'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.tags WHERE slug = 'slow-burn'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.tags WHERE slug = 'classic-feel'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.tags WHERE slug = 'noir'), 6, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.tags WHERE slug = 'memory'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.tags WHERE slug = 'identity'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.tags WHERE slug = 'urban'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.tags WHERE slug = 'epic'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.tags WHERE slug = 'noir'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.tags WHERE slug = 'labyrinth'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.tags WHERE slug = 'neon'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.tags WHERE slug = 'identity'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.tags WHERE slug = 'tense'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.tags WHERE slug = 'architecture'), 6, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.tags WHERE slug = 'memory'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.tags WHERE slug = 'labyrinth'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.tags WHERE slug = 'mythic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.tags WHERE slug = 'future'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.tags WHERE slug = 'astronomy'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.tags WHERE slug = 'worldbuilding'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.tags WHERE slug = 'legacy'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.tags WHERE slug = 'memory'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.tags WHERE slug = 'classic-feel'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.tags WHERE slug = 'epic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.tags WHERE slug = 'philosophy'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.tags WHERE slug = 'identity'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.tags WHERE slug = 'classic'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.tags WHERE slug = 'memory'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.tags WHERE slug = 'neon'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.tags WHERE slug = 'neon'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.tags WHERE slug = 'future'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.tags WHERE slug = 'memory'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.tags WHERE slug = 'classic'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.tags WHERE slug = 'urban'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.tags WHERE slug = 'melancholic'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.tags WHERE slug = 'intimate'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.tags WHERE slug = 'classic'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.tags WHERE slug = 'wonder'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.tags WHERE slug = 'atmospheric'), 5, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.tags WHERE slug = 'future'), 4, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.tags WHERE slug = 'solitude'), 3, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.tags WHERE slug = 'classic'), 2, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;
INSERT INTO public.work_tags (work_id, tag_id, weight, source) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.tags WHERE slug = 'neon'), 1, 'editorial') ON CONFLICT (work_id, tag_id) DO UPDATE SET weight = EXCLUDED.weight, source = EXCLUDED.source;

-- ============================================================================
-- 7. CREATORS (18 unique rows; exact credited names)
-- ============================================================================
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('aphex-twin', 'Aphex Twin', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('baran-bo-odar-and-jantje-friese', 'Baran bo Odar & Jantje Friese', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('cixin-liu', 'Cixin Liu', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('daft-punk', 'Daft Punk', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('dan-erickson', 'Dan Erickson', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('denis-villeneuve', 'Denis Villeneuve', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('frank-ocean', 'Frank Ocean', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('kamome-shirahama', 'Kamome Shirahama', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('min-jin-lee', 'Min Jin Lee', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('naoki-urasawa', 'Naoki Urasawa', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('rachel-kondo-and-justin-marks', 'Rachel Kondo & Justin Marks', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('radiohead', 'Radiohead', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('susanna-clarke', 'Susanna Clarke', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('takehiko-inoue', 'Takehiko Inoue', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('tatsuki-fujimoto', 'Tatsuki Fujimoto', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('tony-gilroy', 'Tony Gilroy', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('ursula-k-le-guin', 'Ursula K. Le Guin', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.creators (slug, name, native_name, country, bio) VALUES ('wong-kar-wai', 'Wong Kar-wai', NULL, NULL, NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- ============================================================================
-- 8. WORK_CREATORS (20 rows)
-- ============================================================================
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.creators WHERE slug = 'takehiko-inoue'), 'mangaka', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.creators WHERE slug = 'naoki-urasawa'), 'mangaka', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.creators WHERE slug = 'kamome-shirahama'), 'mangaka', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.creators WHERE slug = 'tatsuki-fujimoto'), 'mangaka', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.creators WHERE slug = 'denis-villeneuve'), 'director', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.creators WHERE slug = 'wong-kar-wai'), 'director', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.creators WHERE slug = 'denis-villeneuve'), 'director', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.creators WHERE slug = 'denis-villeneuve'), 'director', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.creators WHERE slug = 'dan-erickson'), 'showrunner', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.creators WHERE slug = 'tony-gilroy'), 'showrunner', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.creators WHERE slug = 'baran-bo-odar-and-jantje-friese'), 'showrunner', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.creators WHERE slug = 'rachel-kondo-and-justin-marks'), 'showrunner', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.creators WHERE slug = 'susanna-clarke'), 'author', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.creators WHERE slug = 'cixin-liu'), 'author', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.creators WHERE slug = 'min-jin-lee'), 'author', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.creators WHERE slug = 'ursula-k-le-guin'), 'author', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.creators WHERE slug = 'frank-ocean'), 'artist', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.creators WHERE slug = 'daft-punk'), 'artist', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.creators WHERE slug = 'radiohead'), 'artist', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.creators WHERE slug = 'aphex-twin'), 'artist', TRUE, 0) ON CONFLICT (work_id, creator_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary, billing_order = EXCLUDED.billing_order;

-- ============================================================================
-- 9. ORGANIZATIONS (7 unique rows; studios & developers)
-- ============================================================================
INSERT INTO public.organizations (slug, name, native_name, org_type, country) VALUES ('fromsoftware', 'FromSoftware', NULL, 'developer', NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, org_type = EXCLUDED.org_type;
INSERT INTO public.organizations (slug, name, native_name, org_type, country) VALUES ('madhouse', 'Madhouse', NULL, 'studio', NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, org_type = EXCLUDED.org_type;
INSERT INTO public.organizations (slug, name, native_name, org_type, country) VALUES ('remedy-entertainment', 'Remedy Entertainment', NULL, 'developer', NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, org_type = EXCLUDED.org_type;
INSERT INTO public.organizations (slug, name, native_name, org_type, country) VALUES ('studio-m2', 'Studio M2', NULL, 'studio', NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, org_type = EXCLUDED.org_type;
INSERT INTO public.organizations (slug, name, native_name, org_type, country) VALUES ('studio-trigger', 'Studio Trigger', NULL, 'studio', NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, org_type = EXCLUDED.org_type;
INSERT INTO public.organizations (slug, name, native_name, org_type, country) VALUES ('team-cherry', 'Team Cherry', NULL, 'developer', NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, org_type = EXCLUDED.org_type;
INSERT INTO public.organizations (slug, name, native_name, org_type, country) VALUES ('za-um', 'ZA/UM', NULL, 'developer', NULL) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, org_type = EXCLUDED.org_type;

-- ============================================================================
-- 10. WORK_ORGANIZATIONS (8 rows)
-- ============================================================================
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.organizations WHERE slug = 'madhouse'), 'studio', TRUE) ON CONFLICT (work_id, organization_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary;
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.organizations WHERE slug = 'madhouse'), 'studio', TRUE) ON CONFLICT (work_id, organization_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary;
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.organizations WHERE slug = 'studio-m2'), 'studio', TRUE) ON CONFLICT (work_id, organization_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary;
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.organizations WHERE slug = 'studio-trigger'), 'studio', TRUE) ON CONFLICT (work_id, organization_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary;
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.organizations WHERE slug = 'za-um'), 'developer', TRUE) ON CONFLICT (work_id, organization_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary;
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.organizations WHERE slug = 'fromsoftware'), 'developer', TRUE) ON CONFLICT (work_id, organization_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary;
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.organizations WHERE slug = 'team-cherry'), 'developer', TRUE) ON CONFLICT (work_id, organization_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary;
INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.organizations WHERE slug = 'remedy-entertainment'), 'developer', TRUE) ON CONFLICT (work_id, organization_id, role) DO UPDATE SET is_primary = EXCLUDED.is_primary;

-- ============================================================================
-- 11. MEDIA_ASSETS (28 rows; real byte_size & SHA-256 hashes)
-- ============================================================================
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/frieren-beyond-journeys-end.jpg', '/artwork/frieren-beyond-journeys-end.jpg', 'image/jpeg', NULL, NULL, 1133384, 'f04e6e124409181deb8dd3c037aaea261a6229e2d6315afe1bd2027c4ab2ffb4', 'Misty alpine meadow and northern valley', 'Openverse / Wikimedia CC0', 'Openverse / Wikimedia Commons', NULL, 'CC0 / PD', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/orb-on-the-movements-of-the-earth.jpg', '/artwork/orb-on-the-movements-of-the-earth.jpg', 'image/jpeg', NULL, NULL, 439987, '38d303798014a6ea4deab2fd4dbba45e9b998ccf6d5d86821e88a2803c4b4d2c', 'Antique celestial chart and astronomical study', 'Master of the E-Series Tarocchi (Italia...', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/pluto.jpg', '/artwork/pluto.jpg', 'image/jpeg', NULL, NULL, 148032, '682d647dec9238d999ed7e16987ea4edc3ac74ef7ae3872831437e7dfa28387c', 'Rain-slicked city street beneath dusk light', 'Openverse / Wikimedia CC0', 'Openverse / Wikimedia Commons', NULL, 'CC0 / PD', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/cyberpunk-edgerunners.jpg', '/artwork/cyberpunk-edgerunners.jpg', 'image/jpeg', NULL, NULL, 311782, 'ad0949aa16747f5de77c19a2126ba1dae8c0873cd29230a789889b719dd4372b', 'Rain-washed neon signage in Tokyo at night', 'Openverse / Wikimedia CC0', 'Openverse / Wikimedia Commons', NULL, 'CC0 / PD', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/vagabond.jpg', '/artwork/vagabond.jpg', 'image/jpeg', NULL, NULL, 258775, '7c73441354a2c00bbd4eb869819e7cc0d342bdc1bb5dacae95dd60a4bf610802', 'Utagawa Hiroshige, Driving Rain at Shōno (c. 1833)', 'Utagawa Hiroshige (Japanese, 1797–1858)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/monster.jpg', '/artwork/monster.jpg', 'image/jpeg', NULL, NULL, 1081343, 'cdaa37912f0bf7d014cb9099b1e87632d3f0afdeaff63a44c5999a7c8543f814', 'European stone bridge in nocturnal shadow', 'Aegidius Sadeler (Flemish, c. 1570–1629)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/witch-hat-atelier.jpg', '/artwork/witch-hat-atelier.jpg', 'image/jpeg', NULL, NULL, 444537, '3c4bc53c79a0a64c400547b735e943d9a6b6b0130fc5ff52c7d8df05afdaf6a3', 'Illuminated archival manuscript folio', 'Cleveland Museum of Art', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/goodbye-eri.jpg', '/artwork/goodbye-eri.jpg', 'image/jpeg', NULL, NULL, 245118, '14db1b27f27609fd69f458bfc1c1e683286d01158fd0e67e1f9b7b92cb8af07a', 'Gelatin silver study of light and memory', 'Frederic Edwin Church (American, 1826–1...', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/blade-runner-2049.jpg', '/artwork/blade-runner-2049.jpg', 'image/jpeg', NULL, NULL, 231821, 'b6c4edc0e515208c1e353863544647da76478212bcc1eaf1831acb5280728f00', 'J. M. W. Turner, Burning of the Houses of Lords and Commons (1834)', 'Joseph Mallord William Turner (British, 1775', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/in-the-mood-for-love.jpg', '/artwork/in-the-mood-for-love.jpg', 'image/jpeg', NULL, NULL, 91954, 'b483358eea11789dcc05485bf9ac6b382ca8c45b759a0f3bb7c4051a331bd7bc', 'Crimson interior study of longing and quiet distance', 'Edgar Degas (French, 1834–1917)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/arrival.jpg', '/artwork/arrival.jpg', 'image/jpeg', NULL, NULL, 149781, 'e8cdfbf475d6c446cb93ee107d7a627f759c225c89168bb0c6f9fee897e4acec', 'Minimalist fog study across muted horizon', 'Frank Wilcox (American, 1887–1964)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/dune-part-two.jpg', '/artwork/dune-part-two.jpg', 'image/jpeg', NULL, NULL, 115271, '1a3565c036001200df2463b19e97ec5df799eee21acd9cfa54d5c69228571bac', 'Sculpted desert dunes cast in stark shadow', 'NASA Image Library', 'NASA Image Library', NULL, 'PUBLIC DOMAIN', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/severance.jpg', '/artwork/severance.jpg', 'image/jpeg', NULL, NULL, 146375, '870282812a08e98072863ea80b685d9e3eef3e75872c83c07a6e3e6f3021330f', 'Symmetrical minimalist architectural corridor', 'Openverse / Wikimedia CC0', 'Openverse / Wikimedia Commons', NULL, 'CC0 / PD', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/andor.jpg', '/artwork/andor.jpg', 'image/jpeg', NULL, NULL, 113911, '460195f52833ecd40b3254f3174fc89ee98f5c7bd351a64c4d3ef01496c7d7b2', 'Monumental architectural geometry and light', 'Hubert Robert (French, 1733–1808)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/dark.jpg', '/artwork/dark.jpg', 'image/jpeg', NULL, NULL, 169787, '5e1d8023c3f35bfc65bb94acb4a704d7453282649aa18f22d0e00e1ef3739f0f', 'Dense pine forest obscured by cold morning fog', 'Openverse / Wikimedia CC0', 'Openverse / Wikimedia Commons', NULL, 'CC0 / PD', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/shogun.jpg', '/artwork/shogun.jpg', 'image/jpeg', NULL, NULL, 122240, '2f07b060d1ebc9a6e246fbf45dd01912db9313784114fe648d1d34944147429f', 'Edo-period Japanese architectural painting', 'Nukina Kaioku (Japanese, 1778–1863)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/disco-elysium.jpg', '/artwork/disco-elysium.jpg', 'image/jpeg', NULL, NULL, 323220, 'e9d15207b8c1a841a427ccb9a02ee71e209d31336747bf94fe305ecdcc6182a0', 'Weathered harbor coast under low maritime fog', 'Openverse / Wikimedia CC0', 'Openverse / Wikimedia Commons', NULL, 'CC0 / PD', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/elden-ring.jpg', '/artwork/elden-ring.jpg', 'image/jpeg', NULL, NULL, 117725, '4133924507f229504ba7349d9ff130dadc6d4ac1a4028d4fbfd62534b2c66b27', 'Gothic stone arches and ruin study', 'Domenico Quaglio (German, 1787–1837)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/hollow-knight.jpg', '/artwork/hollow-knight.jpg', 'image/jpeg', NULL, NULL, 332330, '01520acb8cd38a1545bad6dd44cc6b605cebd01f0f05075c9d3edb04dd61c361', 'Subterranean stone vault lit by quiet reflections', 'Hubert Robert (French, 1733–1808)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/alan-wake-2.jpg', '/artwork/alan-wake-2.jpg', 'image/jpeg', NULL, NULL, 266062, '3d04e947775e3fc5cdf1a2c8bfb2cb6a6b0066d6a7cbe00c511fce3646cc92fb', 'Moonlit woodland framed in deep nocturnal shadow', 'Du Jin (Chinese, 1446–c. 1519)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/piranesi.jpg', '/artwork/piranesi.jpg', 'image/jpeg', NULL, NULL, 251685, '08f3bc9875d2fd67cc862b3a8391d83d5ebf20fb5f2db9973ff1d9d33b1ecdcf', 'Francesco Piranesi, Neoclassical architectural study', 'Francesco Piranesi (Italian, 1758–1810)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/the-three-body-problem.jpg', '/artwork/the-three-body-problem.jpg', 'image/jpeg', NULL, NULL, 297098, 'b1741d7a9cd1202772dd0dace36fb5e18b4f5fe815dbe8e7e0f85cdfd9f8a4f4', 'Deep-space observatory imagery of distant stars', 'NASA Image Library', 'NASA Image Library', NULL, 'PUBLIC DOMAIN', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/pachinko.jpg', '/artwork/pachinko.jpg', 'image/jpeg', NULL, NULL, 249520, 'b0f546cc1972fb8e7ef84d21eb7d30805de189297a22a248b1ecaf11c5b5468d', 'Katsushika Hokusai, South Wind, Clear Sky (c. 1830)', 'Katsushika Hokusai (Japanese, 1760–1849)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/the-left-hand-of-darkness.jpg', '/artwork/the-left-hand-of-darkness.jpg', 'image/jpeg', NULL, NULL, 732370, 'c4365a8f3d6838ed5743c55733abc2a3ddf76deb67662e8f8d7b0f71b2d8b16c', 'Frozen mountain ridge in pale winter light', 'Adolphe Braun (French, 1812–1877)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/blonde.jpg', '/artwork/blonde.jpg', 'image/jpeg', NULL, NULL, 232571, 'ac1a6162b5249c1ba985965ada21246bf6370d6dfc0954a551656d0e0529c7e4', 'Claude Monet, The Red Kerchief (c. 1868–73)', 'Claude Monet (French, 1840–1926)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/random-access-memories.jpg', '/artwork/random-access-memories.jpg', 'image/jpeg', NULL, NULL, 155757, '7bac885ab2bae8ba6c79cbbb8a1e5746c64f9bc340e55969028e20408a37a427', 'Modernist study of warmth, glow, and nocturnal energy', 'George Bellows (American, 1882–1925)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/in-rainbows.jpg', '/artwork/in-rainbows.jpg', 'image/jpeg', NULL, NULL, 248852, '7e2b68c6e300184b24215ca1fb7cb646c87948cf4f257cdd19231e350c4c8e82', 'Luminous chromatic pastel study of color and warmth', 'Odilon Redon (French, 1840–1916)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;
INSERT INTO public.media_assets (storage_provider, storage_bucket, storage_path, public_url, mime_type, width_px, height_px, byte_size, sha256_hash, alt_text, credit_line, source_name, source_url, license_code, license_url, attribution_required, object_position) VALUES ('local_public', NULL, 'artwork/selected-ambient-works-85-92.jpg', '/artwork/selected-ambient-works-85-92.jpg', 'image/jpeg', NULL, NULL, 457984, 'e458045c62afa042acd6726faf9c7ff3e31207d948ef8b213f62de2196fd7d5c', 'Nocturnal blue ambient seascape study', 'James McNeill Whistler (American, 1834–1903)', 'Cleveland Museum of Art', NULL, 'CMA CC0', NULL, TRUE, 'center') ON CONFLICT (sha256_hash) DO UPDATE SET storage_provider = EXCLUDED.storage_provider, storage_path = EXCLUDED.storage_path, public_url = EXCLUDED.public_url, mime_type = EXCLUDED.mime_type, byte_size = EXCLUDED.byte_size, alt_text = EXCLUDED.alt_text, credit_line = EXCLUDED.credit_line, source_name = EXCLUDED.source_name, license_code = EXCLUDED.license_code, object_position = EXCLUDED.object_position;

-- ============================================================================
-- 12. WORK_MEDIA_ASSETS (28 rows; primary covers)
-- ============================================================================
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'f04e6e124409181deb8dd3c037aaea261a6229e2d6315afe1bd2027c4ab2ffb4'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'), (SELECT id FROM public.media_assets WHERE sha256_hash = '38d303798014a6ea4deab2fd4dbba45e9b998ccf6d5d86821e88a2803c4b4d2c'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'pluto'), (SELECT id FROM public.media_assets WHERE sha256_hash = '682d647dec9238d999ed7e16987ea4edc3ac74ef7ae3872831437e7dfa28387c'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'ad0949aa16747f5de77c19a2126ba1dae8c0873cd29230a789889b719dd4372b'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'vagabond'), (SELECT id FROM public.media_assets WHERE sha256_hash = '7c73441354a2c00bbd4eb869819e7cc0d342bdc1bb5dacae95dd60a4bf610802'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'monster'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'cdaa37912f0bf7d014cb9099b1e87632d3f0afdeaff63a44c5999a7c8543f814'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), (SELECT id FROM public.media_assets WHERE sha256_hash = '3c4bc53c79a0a64c400547b735e943d9a6b6b0130fc5ff52c7d8df05afdaf6a3'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'goodbye-eri'), (SELECT id FROM public.media_assets WHERE sha256_hash = '14db1b27f27609fd69f458bfc1c1e683286d01158fd0e67e1f9b7b92cb8af07a'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'b6c4edc0e515208c1e353863544647da76478212bcc1eaf1831acb5280728f00'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'b483358eea11789dcc05485bf9ac6b382ca8c45b759a0f3bb7c4051a331bd7bc'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'arrival'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'e8cdfbf475d6c446cb93ee107d7a627f759c225c89168bb0c6f9fee897e4acec'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'dune-part-two'), (SELECT id FROM public.media_assets WHERE sha256_hash = '1a3565c036001200df2463b19e97ec5df799eee21acd9cfa54d5c69228571bac'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'severance'), (SELECT id FROM public.media_assets WHERE sha256_hash = '870282812a08e98072863ea80b685d9e3eef3e75872c83c07a6e3e6f3021330f'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'andor'), (SELECT id FROM public.media_assets WHERE sha256_hash = '460195f52833ecd40b3254f3174fc89ee98f5c7bd351a64c4d3ef01496c7d7b2'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'dark'), (SELECT id FROM public.media_assets WHERE sha256_hash = '5e1d8023c3f35bfc65bb94acb4a704d7453282649aa18f22d0e00e1ef3739f0f'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'shogun'), (SELECT id FROM public.media_assets WHERE sha256_hash = '2f07b060d1ebc9a6e246fbf45dd01912db9313784114fe648d1d34944147429f'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'disco-elysium'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'e9d15207b8c1a841a427ccb9a02ee71e209d31336747bf94fe305ecdcc6182a0'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'elden-ring'), (SELECT id FROM public.media_assets WHERE sha256_hash = '4133924507f229504ba7349d9ff130dadc6d4ac1a4028d4fbfd62534b2c66b27'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'hollow-knight'), (SELECT id FROM public.media_assets WHERE sha256_hash = '01520acb8cd38a1545bad6dd44cc6b605cebd01f0f05075c9d3edb04dd61c361'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'alan-wake-2'), (SELECT id FROM public.media_assets WHERE sha256_hash = '3d04e947775e3fc5cdf1a2c8bfb2cb6a6b0066d6a7cbe00c511fce3646cc92fb'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'piranesi'), (SELECT id FROM public.media_assets WHERE sha256_hash = '08f3bc9875d2fd67cc862b3a8391d83d5ebf20fb5f2db9973ff1d9d33b1ecdcf'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'the-three-body-problem'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'b1741d7a9cd1202772dd0dace36fb5e18b4f5fe815dbe8e7e0f85cdfd9f8a4f4'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'pachinko'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'b0f546cc1972fb8e7ef84d21eb7d30805de189297a22a248b1ecaf11c5b5468d'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'c4365a8f3d6838ed5743c55733abc2a3ddf76deb67662e8f8d7b0f71b2d8b16c'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'blonde'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'ac1a6162b5249c1ba985965ada21246bf6370d6dfc0954a551656d0e0529c7e4'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'random-access-memories'), (SELECT id FROM public.media_assets WHERE sha256_hash = '7bac885ab2bae8ba6c79cbbb8a1e5746c64f9bc340e55969028e20408a37a427'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'in-rainbows'), (SELECT id FROM public.media_assets WHERE sha256_hash = '7e2b68c6e300184b24215ca1fb7cb646c87948cf4f257cdd19231e350c4c8e82'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;
INSERT INTO public.work_media_assets (work_id, asset_id, asset_role, is_primary, display_order) VALUES ((SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'), (SELECT id FROM public.media_assets WHERE sha256_hash = 'e458045c62afa042acd6726faf9c7ff3e31207d948ef8b213f62de2196fd7d5c'), 'cover', TRUE, 0) ON CONFLICT (work_id, asset_id, asset_role) DO UPDATE SET is_primary = EXCLUDED.is_primary, display_order = EXCLUDED.display_order;

-- ============================================================================
-- 13. COLLECTIONS (3 exhibition rooms)
-- ============================================================================
INSERT INTO public.collections (slug, room_code, title, subtitle, description, curator_note, display_order, is_published) VALUES ('architectures-of-memory', 'ROOM I', 'Architectures of Memory', 'Film · Series · Book · Game', 'Spaces built to trap, edit, or preserve who we were—from endless flooded halls to rain-soaked office corridors.', 'Each work treats architecture as an emotional instrument, blurring rooms with recollection.', 1, TRUE) ON CONFLICT (slug) DO UPDATE SET room_code = EXCLUDED.room_code, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, description = EXCLUDED.description, curator_note = EXCLUDED.curator_note, display_order = EXCLUDED.display_order, is_published = EXCLUDED.is_published;
INSERT INTO public.collections (slug, room_code, title, subtitle, description, curator_note, display_order, is_published) VALUES ('neon-and-melancholy', 'ROOM II', 'Neon & Melancholy', 'Anime · Film · Music · Game', 'Late-night stories glowing under sodium lamps, crimson rain, and analog tape haze.', 'Pair any two of these after midnight and you''ll feel the same pulse of longing across mediums.', 2, TRUE) ON CONFLICT (slug) DO UPDATE SET room_code = EXCLUDED.room_code, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, description = EXCLUDED.description, curator_note = EXCLUDED.curator_note, display_order = EXCLUDED.display_order, is_published = EXCLUDED.is_published;
INSERT INTO public.collections (slug, room_code, title, subtitle, description, curator_note, display_order, is_published) VALUES ('mythic-worlds-quiet-wonder', 'ROOM III', 'Mythic Worlds & Quiet Wonder', 'Anime · Manga · Game · Book', 'Expansive realms rendered with patience—where silence between adventures carries as much weight as legend.', 'Proof that worldbuilding shines brightest when it leaves room for curiosity and grief.', 3, TRUE) ON CONFLICT (slug) DO UPDATE SET room_code = EXCLUDED.room_code, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, description = EXCLUDED.description, curator_note = EXCLUDED.curator_note, display_order = EXCLUDED.display_order, is_published = EXCLUDED.is_published;

-- ============================================================================
-- 14. COLLECTION_ITEMS (12 rows)
-- ============================================================================
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'architectures-of-memory'), (SELECT id FROM public.works WHERE slug = 'blade-runner-2049'), 1) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'architectures-of-memory'), (SELECT id FROM public.works WHERE slug = 'severance'), 2) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'architectures-of-memory'), (SELECT id FROM public.works WHERE slug = 'piranesi'), 3) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'architectures-of-memory'), (SELECT id FROM public.works WHERE slug = 'disco-elysium'), 4) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'neon-and-melancholy'), (SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'), 1) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'neon-and-melancholy'), (SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'), 2) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'neon-and-melancholy'), (SELECT id FROM public.works WHERE slug = 'blonde'), 3) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'neon-and-melancholy'), (SELECT id FROM public.works WHERE slug = 'alan-wake-2'), 4) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'mythic-worlds-quiet-wonder'), (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'), 1) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'mythic-worlds-quiet-wonder'), (SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'), 2) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'mythic-worlds-quiet-wonder'), (SELECT id FROM public.works WHERE slug = 'elden-ring'), 3) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;
INSERT INTO public.collection_items (collection_id, work_id, position) VALUES ((SELECT id FROM public.collections WHERE slug = 'mythic-worlds-quiet-wonder'), (SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'), 4) ON CONFLICT (collection_id, work_id) DO UPDATE SET position = EXCLUDED.position;

COMMIT;
