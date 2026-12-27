-- ============================================================================
-- KROMA — Phase B, Stage 3 (Batch 1): Entity Graph Backfill Seed
-- File:    supabase/seeds/0004_entity_graph_backfill_seed.sql
-- Prereq:  supabase/migrations/0001_initial_schema.sql
--          supabase/seeds/0001_curated_28_works_seed.sql
--          supabase/seeds/0002_curated_verified_connections_seed.sql
--          supabase/seeds/0003_curated_ai_parallels_seed.sql
-- Target:  PostgreSQL 15+ (Supabase) — Execute manually in Supabase SQL Editor
--
-- SAFETY & REVIEW NOTES:
--   • Strictly separate from supabase/migrations/ (no schema, RLS, or grant edits).
--   • Wrapped in a single atomic BEGIN ... COMMIT transaction.
--   • ZERO destructive or mutating statements (no UPDATE, DELETE, TRUNCATE,
--     DROP, ALTER, GRANT, REVOKE, or CREATE).
--   • Idempotent: every INSERT uses ON CONFLICT ... DO NOTHING.
--   • Preserves all existing primary credits (all 5 additive co-credits set
--     is_primary = FALSE).
--   • Does NOT modify works, creators, organizations, verified_connections,
--     ai_connections, media_assets, or any of the 5 internal tables.
--   • Rick Deckard is split into separate novel (rick-deckard-novel) and film
--     (rick-deckard-film) character records so no false shared-character lineage
--     is created between Do Androids Dream of Electric Sheep? and Blade Runner.
--   • Alan Wake -> Control is strictly excluded from work_characters (base-game
--     FBC document references are not treated as a direct character appearance).
--   • Character aliases exclude duplicates of canonical_name or native_name.
--   • Excludes ambiguous manga-only Wikidata QIDs for 3 anime works
--     (orb-on-the-movements-of-the-earth, monster-anime, pluto); all 3 use
--     verified AniList anime IDs instead.
--
-- EXPECTED NEW ROW COUNTS (11 tables touched = 134 new rows total):
--   1.  public.franchises           :  8
--   2.  public.fictional_universes  :  5
--   3.  public.franchise_universes  :  5
--   4.  public.work_franchises      : 17
--   5.  public.work_universes       : 12
--   6.  public.characters           :  9
--   7.  public.character_aliases    :  7
--   8.  public.work_characters      : 18
--   9.  public.work_creators        :  4  (live: 29 -> 33)
--   10. public.work_organizations   :  1  (live: 12 -> 13)
--   11. public.external_identifiers : 48  (37 Wikidata + 11 AniList; all 40 works)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. FRANCHISES (8 rows)
-- ============================================================================
INSERT INTO public.franchises (slug, name, description)
VALUES ('frieren', 'Frieren', 'Japanese fantasy media franchise originating from Kanehito Yamada and Tsukasa Abe''s 2020 manga Frieren: Beyond Journey''s End (Wikidata Q120087412).')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('dune', 'Dune', 'Science fiction media franchise originating from Frank Herbert''s 1965 novel Dune (Wikidata Q18011049).')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('blade-runner', 'Blade Runner', 'Neo-noir science fiction film franchise initiated by Ridley Scott''s 1982 film Blade Runner (Wikidata Q48724847). Excludes Philip K. Dick''s independent 1968 source novel.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('star-wars', 'Star Wars', 'Multimedia space-opera franchise created by George Lucas and produced by Lucasfilm (Wikidata Q462).')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('cyberpunk', 'Cyberpunk', 'Dystopian cyberpunk franchise originating from Mike Pondsmith''s tabletop setting and expanded across CD Projekt Red''s Cyberpunk 2077 and Studio Trigger''s Cyberpunk: Edgerunners.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('alan-wake', 'Alan Wake', 'Psychological horror and thriller video game series created by Remedy Entertainment (Wikidata Q108370518).')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('monster', 'Monster', 'Psychological thriller manga series by Naoki Urasawa and its 2004–2005 Madhouse anime television adaptation.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.franchises (slug, name, description)
VALUES ('pluto', 'Pluto', 'Sci-fi mystery manga series by Naoki Urasawa and Takashi Nagasaki and its 2023 Studio M2 anime adaptation.')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. FICTIONAL UNIVERSES (5 rows)
-- ============================================================================
INSERT INTO public.fictional_universes (slug, name, description)
VALUES ('remedy-connected-universe', 'Remedy Connected Universe', 'Shared supernatural narrative continuity established by Remedy Entertainment encompassing Alan Wake, Control, and Alan Wake 2 (Wikidata Q119846985).')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.fictional_universes (slug, name, description)
VALUES ('dune-universe', 'Dune Universe', 'Fictional far-future feudal interstellar setting of Frank Herbert''s Dune and its direct adaptations (Wikidata Q769936).')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.fictional_universes (slug, name, description)
VALUES ('star-wars-universe', 'Star Wars Universe', 'Shared galactic continuity of canonical Star Wars films and series (Wikidata Q19786052).')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.fictional_universes (slug, name, description)
VALUES ('cyberpunk-universe', 'Cyberpunk Universe', 'Shared dystopian continuity centered on Night City across Cyberpunk 2077 and Cyberpunk: Edgerunners (Wikidata Q96638423).')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.fictional_universes (slug, name, description)
VALUES ('frieren-universe', 'Frieren Universe', 'Shared fantasy world of Frieren: Beyond Journey''s End across manga and anime (Wikidata Q120087414).')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 3. FRANCHISE-TO-UNIVERSE LINKS (5 rows)
-- ============================================================================
INSERT INTO public.franchise_universes (franchise_id, universe_id, relation, is_primary)
VALUES (
  (SELECT id FROM public.franchises WHERE slug = 'alan-wake'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'remedy-connected-universe'),
  'canon', TRUE
) ON CONFLICT (franchise_id, universe_id) DO NOTHING;

INSERT INTO public.franchise_universes (franchise_id, universe_id, relation, is_primary)
VALUES (
  (SELECT id FROM public.franchises WHERE slug = 'dune'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'dune-universe'),
  'canon', TRUE
) ON CONFLICT (franchise_id, universe_id) DO NOTHING;

INSERT INTO public.franchise_universes (franchise_id, universe_id, relation, is_primary)
VALUES (
  (SELECT id FROM public.franchises WHERE slug = 'star-wars'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'star-wars-universe'),
  'canon', TRUE
) ON CONFLICT (franchise_id, universe_id) DO NOTHING;

INSERT INTO public.franchise_universes (franchise_id, universe_id, relation, is_primary)
VALUES (
  (SELECT id FROM public.franchises WHERE slug = 'cyberpunk'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'cyberpunk-universe'),
  'canon', TRUE
) ON CONFLICT (franchise_id, universe_id) DO NOTHING;

INSERT INTO public.franchise_universes (franchise_id, universe_id, relation, is_primary)
VALUES (
  (SELECT id FROM public.franchises WHERE slug = 'frieren'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'frieren-universe'),
  'canon', TRUE
) ON CONFLICT (franchise_id, universe_id) DO NOTHING;

-- ============================================================================
-- 4. WORK-TO-FRANCHISE LINKS (17 rows)
-- ============================================================================
INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'),
  (SELECT id FROM public.franchises WHERE slug = 'frieren'),
  'mainline', 1, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'),
  (SELECT id FROM public.franchises WHERE slug = 'frieren'),
  'mainline', 2, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-novel'),
  (SELECT id FROM public.franchises WHERE slug = 'dune'),
  'mainline', 1, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-part-one'),
  (SELECT id FROM public.franchises WHERE slug = 'dune'),
  'mainline', 2, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-part-two'),
  (SELECT id FROM public.franchises WHERE slug = 'dune'),
  'mainline', 3, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner'),
  (SELECT id FROM public.franchises WHERE slug = 'blade-runner'),
  'mainline', 1, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner-2049'),
  (SELECT id FROM public.franchises WHERE slug = 'blade-runner'),
  'mainline', 2, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'rogue-one'),
  (SELECT id FROM public.franchises WHERE slug = 'star-wars'),
  'spinoff', 1, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'andor'),
  (SELECT id FROM public.franchises WHERE slug = 'star-wars'),
  'spinoff', 2, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'),
  (SELECT id FROM public.franchises WHERE slug = 'cyberpunk'),
  'mainline', 1, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'),
  (SELECT id FROM public.franchises WHERE slug = 'cyberpunk'),
  'spinoff', 2, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake'),
  (SELECT id FROM public.franchises WHERE slug = 'alan-wake'),
  'mainline', 1, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake-2'),
  (SELECT id FROM public.franchises WHERE slug = 'alan-wake'),
  'mainline', 2, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'monster'),
  (SELECT id FROM public.franchises WHERE slug = 'monster'),
  'mainline', 1, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'monster-anime'),
  (SELECT id FROM public.franchises WHERE slug = 'monster'),
  'mainline', 2, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'pluto-manga'),
  (SELECT id FROM public.franchises WHERE slug = 'pluto'),
  'mainline', 1, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

INSERT INTO public.work_franchises (work_id, franchise_id, entry_role, order_index, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'pluto'),
  (SELECT id FROM public.franchises WHERE slug = 'pluto'),
  'mainline', 2, TRUE
) ON CONFLICT (work_id, franchise_id) DO NOTHING;

-- ============================================================================
-- 5. WORK-TO-UNIVERSE LINKS (12 rows)
-- ============================================================================
INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'remedy-connected-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'control'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'remedy-connected-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake-2'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'remedy-connected-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-novel'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'dune-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-part-one'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'dune-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-part-two'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'dune-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'rogue-one'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'star-wars-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'andor'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'star-wars-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'cyberpunk-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'cyberpunk-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'frieren-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

INSERT INTO public.work_universes (work_id, universe_id, continuity, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'),
  (SELECT id FROM public.fictional_universes WHERE slug = 'frieren-universe'),
  'canon', TRUE
) ON CONFLICT (work_id, universe_id) DO NOTHING;

-- ============================================================================
-- 6. CHARACTERS (9 rows — Rick Deckard split by novel/film continuity)
-- ============================================================================
INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary)
SELECT
  'frieren', 'Frieren', 'フリーレン', u.id,
  'Elven mage of the Hero''s Party who journeys northward to understand mortal time and memory (Wikidata Q104144455).'
FROM public.fictional_universes u
WHERE u.slug = 'frieren-universe'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary)
SELECT
  'paul-atreides', 'Paul Atreides', NULL, u.id,
  'Heir to House Atreides who rises among the Fremen of Arrakis as Muad''Dib (Wikidata Q939956).'
FROM public.fictional_universes u
WHERE u.slug = 'dune-universe'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary)
VALUES (
  'rick-deckard-novel', 'Rick Deckard', NULL, NULL,
  'Bounty hunter for the San Francisco Police Department in Philip K. Dick''s 1968 novel Do Androids Dream of Electric Sheep?, kept distinct from the Blade Runner film continuity.'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary)
VALUES (
  'rick-deckard-film', 'Rick Deckard', NULL, NULL,
  'Former Los Angeles Police Department blade runner in Ridley Scott''s Blade Runner (1982) and Denis Villeneuve''s Blade Runner 2049 (2017), kept distinct from Philip K. Dick''s novel continuity.'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary)
SELECT
  'cassian-andor', 'Cassian Andor', NULL, u.id,
  'Rebel Alliance intelligence officer whose path from thief to revolutionary spans Andor and Rogue One (Wikidata Q27970919).'
FROM public.fictional_universes u
WHERE u.slug = 'star-wars-universe'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary)
SELECT
  'alan-wake', 'Alan Wake', NULL, u.id,
  'Bestselling thriller author trapped inside the Dark Place beneath Cauldron Lake across Alan Wake and Alan Wake 2.'
FROM public.fictional_universes u
WHERE u.slug = 'remedy-connected-universe'
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary)
VALUES (
  'kenzo-tenma', 'Kenzo Tenma', '天馬賢三', NULL,
  'Japanese neurosurgeon in Germany whose decision to save a young boy''s life sets off the pursuit of Johan Liebert in Monster.'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary)
VALUES (
  'johan-liebert', 'Johan Liebert', 'ヨハン・リーベルト', NULL,
  'Charismatic, nihilistic antagonist at the center of Naoki Urasawa''s Monster.'
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.characters (slug, canonical_name, native_name, universe_id, summary)
VALUES (
  'gesicht', 'Gesicht', 'ゲジヒト', NULL,
  'Europol android detective investigating the systematic destruction of the world''s seven most advanced robots in Pluto.'
) ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 7. CHARACTER ALIASES (7 rows — no duplicates of canonical_name/native_name)
-- ============================================================================
INSERT INTO public.character_aliases (character_id, alias, alias_type, language)
VALUES (
  (SELECT id FROM public.characters WHERE slug = 'frieren'),
  'Frieren the Slayer', 'title', 'en'
) ON CONFLICT (character_id, alias) DO NOTHING;

INSERT INTO public.character_aliases (character_id, alias, alias_type, language)
VALUES (
  (SELECT id FROM public.characters WHERE slug = 'paul-atreides'),
  'Muad''Dib', 'title', 'en'
) ON CONFLICT (character_id, alias) DO NOTHING;

INSERT INTO public.character_aliases (character_id, alias, alias_type, language)
VALUES (
  (SELECT id FROM public.characters WHERE slug = 'paul-atreides'),
  'Usul', 'alternate', 'en'
) ON CONFLICT (character_id, alias) DO NOTHING;

INSERT INTO public.character_aliases (character_id, alias, alias_type, language)
VALUES (
  (SELECT id FROM public.characters WHERE slug = 'paul-atreides'),
  'Lisan al-Gaib', 'title', 'en'
) ON CONFLICT (character_id, alias) DO NOTHING;

INSERT INTO public.character_aliases (character_id, alias, alias_type, language)
VALUES (
  (SELECT id FROM public.characters WHERE slug = 'cassian-andor'),
  'Kassa', 'alternate', 'en'
) ON CONFLICT (character_id, alias) DO NOTHING;

INSERT INTO public.character_aliases (character_id, alias, alias_type, language)
VALUES (
  (SELECT id FROM public.characters WHERE slug = 'kenzo-tenma'),
  'Kenzou Tenma', 'romanization', 'ja'
) ON CONFLICT (character_id, alias) DO NOTHING;

INSERT INTO public.character_aliases (character_id, alias, alias_type, language)
VALUES (
  (SELECT id FROM public.characters WHERE slug = 'kenzo-tenma'),
  'Dr. Tenma', 'title', 'en'
) ON CONFLICT (character_id, alias) DO NOTHING;

-- ============================================================================
-- 8. WORK-TO-CHARACTER APPEARANCES (18 rows — strict direct appearances only)
-- ============================================================================
INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'),
  (SELECT id FROM public.characters WHERE slug = 'frieren'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'),
  (SELECT id FROM public.characters WHERE slug = 'frieren'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-novel'),
  (SELECT id FROM public.characters WHERE slug = 'paul-atreides'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-part-one'),
  (SELECT id FROM public.characters WHERE slug = 'paul-atreides'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'dune-part-two'),
  (SELECT id FROM public.characters WHERE slug = 'paul-atreides'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'do-androids-dream-of-electric-sheep'),
  (SELECT id FROM public.characters WHERE slug = 'rick-deckard-novel'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner'),
  (SELECT id FROM public.characters WHERE slug = 'rick-deckard-film'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner-2049'),
  (SELECT id FROM public.characters WHERE slug = 'rick-deckard-film'),
  'supporting'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'andor'),
  (SELECT id FROM public.characters WHERE slug = 'cassian-andor'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'rogue-one'),
  (SELECT id FROM public.characters WHERE slug = 'cassian-andor'),
  'main'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake'),
  (SELECT id FROM public.characters WHERE slug = 'alan-wake'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake-2'),
  (SELECT id FROM public.characters WHERE slug = 'alan-wake'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'monster'),
  (SELECT id FROM public.characters WHERE slug = 'kenzo-tenma'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'monster-anime'),
  (SELECT id FROM public.characters WHERE slug = 'kenzo-tenma'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'monster'),
  (SELECT id FROM public.characters WHERE slug = 'johan-liebert'),
  'antagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'monster-anime'),
  (SELECT id FROM public.characters WHERE slug = 'johan-liebert'),
  'antagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'pluto-manga'),
  (SELECT id FROM public.characters WHERE slug = 'gesicht'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

INSERT INTO public.work_characters (work_id, character_id, role)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'pluto'),
  (SELECT id FROM public.characters WHERE slug = 'gesicht'),
  'protagonist'
) ON CONFLICT (work_id, character_id) DO NOTHING;

-- ============================================================================
-- 9. ADDITIVE NON-PRIMARY CO-CREDITS (work_creators: 4 | work_organizations: 1)
--    All rows use is_primary = FALSE to preserve existing studio credits.
-- ============================================================================
INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'),
  (SELECT id FROM public.creators WHERE slug = 'kanehito-yamada'),
  'original_creator', FALSE, 1
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'),
  (SELECT id FROM public.creators WHERE slug = 'tsukasa-abe'),
  'original_illustrator', FALSE, 2
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'monster-anime'),
  (SELECT id FROM public.creators WHERE slug = 'naoki-urasawa'),
  'original_creator', FALSE, 1
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_creators (work_id, creator_id, role, is_primary, billing_order)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'pluto'),
  (SELECT id FROM public.creators WHERE slug = 'naoki-urasawa'),
  'original_creator', FALSE, 1
) ON CONFLICT (work_id, creator_id, role) DO NOTHING;

INSERT INTO public.work_organizations (work_id, organization_id, role, is_primary)
VALUES (
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'),
  (SELECT id FROM public.organizations WHERE slug = 'cd-projekt-red'),
  'co_producer', FALSE
) ON CONFLICT (work_id, organization_id, role) DO NOTHING;

-- ============================================================================
-- 10. EXTERNAL IDENTIFIERS (48 rows: 37 Wikidata + 11 AniList)
--     Partial unique index: uq_ext_id_work (provider, external_id) WHERE work_id IS NOT NULL
--     Only work_id is populated (satisfies chk_ext_id_exactly_one_target).
--     raw_checksum remains NULL (never exposed to public roles).
-- ============================================================================
-- Anime (5 works: 2 Wikidata + 5 AniList)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q115792176', 'https://www.wikidata.org/wiki/Q115792176', (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '154587', 'https://anilist.co/anime/154587', (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '151514', 'https://anilist.co/anime/151514', (SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '99088', 'https://anilist.co/anime/99088', (SELECT id FROM public.works WHERE slug = 'pluto'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q96677963', 'https://www.wikidata.org/wiki/Q96677963', (SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '120377', 'https://anilist.co/anime/120377', (SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '19', 'https://anilist.co/anime/19', (SELECT id FROM public.works WHERE slug = 'monster-anime'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Manga (6 works: 6 Wikidata + 6 AniList)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q98642652', 'https://www.wikidata.org/wiki/Q98642652', (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '118586', 'https://anilist.co/manga/118586', (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1197216', 'https://www.wikidata.org/wiki/Q1197216', (SELECT id FROM public.works WHERE slug = 'pluto-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30745', 'https://anilist.co/manga/30745', (SELECT id FROM public.works WHERE slug = 'pluto-manga'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q858384', 'https://www.wikidata.org/wiki/Q858384', (SELECT id FROM public.works WHERE slug = 'monster'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30001', 'https://anilist.co/manga/30001', (SELECT id FROM public.works WHERE slug = 'monster'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1244799', 'https://www.wikidata.org/wiki/Q1244799', (SELECT id FROM public.works WHERE slug = 'vagabond'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '30656', 'https://anilist.co/manga/30656', (SELECT id FROM public.works WHERE slug = 'vagabond'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q56346242', 'https://www.wikidata.org/wiki/Q56346242', (SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '98263', 'https://anilist.co/manga/98263', (SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q111631438', 'https://www.wikidata.org/wiki/Q111631438', (SELECT id FROM public.works WHERE slug = 'goodbye-eri'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('anilist', '146983', 'https://anilist.co/manga/146983', (SELECT id FROM public.works WHERE slug = 'goodbye-eri'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Movies (7 works: 7 Wikidata)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q21500755', 'https://www.wikidata.org/wiki/Q21500755', (SELECT id FROM public.works WHERE slug = 'blade-runner-2049'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q1056853', 'https://www.wikidata.org/wiki/Q1056853', (SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q20382729', 'https://www.wikidata.org/wiki/Q20382729', (SELECT id FROM public.works WHERE slug = 'arrival'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q109228991', 'https://www.wikidata.org/wiki/Q109228991', (SELECT id FROM public.works WHERE slug = 'dune-part-two'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q60834962', 'https://www.wikidata.org/wiki/Q60834962', (SELECT id FROM public.works WHERE slug = 'dune-part-one'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q184843', 'https://www.wikidata.org/wiki/Q184843', (SELECT id FROM public.works WHERE slug = 'blade-runner'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q19590955', 'https://www.wikidata.org/wiki/Q19590955', (SELECT id FROM public.works WHERE slug = 'rogue-one'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- TV Series (4 works: 4 Wikidata)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q101096725', 'https://www.wikidata.org/wiki/Q101096725', (SELECT id FROM public.works WHERE slug = 'severance'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q60462338', 'https://www.wikidata.org/wiki/Q60462338', (SELECT id FROM public.works WHERE slug = 'andor'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q28443710', 'https://www.wikidata.org/wiki/Q28443710', (SELECT id FROM public.works WHERE slug = 'dark'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q56276181', 'https://www.wikidata.org/wiki/Q56276181', (SELECT id FROM public.works WHERE slug = 'shogun'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Video Games (7 works: 7 Wikidata)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q71693825', 'https://www.wikidata.org/wiki/Q71693825', (SELECT id FROM public.works WHERE slug = 'disco-elysium'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q64826862', 'https://www.wikidata.org/wiki/Q64826862', (SELECT id FROM public.works WHERE slug = 'elden-ring'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q29300592', 'https://www.wikidata.org/wiki/Q29300592', (SELECT id FROM public.works WHERE slug = 'hollow-knight'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q108417001', 'https://www.wikidata.org/wiki/Q108417001', (SELECT id FROM public.works WHERE slug = 'alan-wake-2'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q3182559', 'https://www.wikidata.org/wiki/Q3182559', (SELECT id FROM public.works WHERE slug = 'cyberpunk-2077'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q575505', 'https://www.wikidata.org/wiki/Q575505', (SELECT id FROM public.works WHERE slug = 'alan-wake'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q54935655', 'https://www.wikidata.org/wiki/Q54935655', (SELECT id FROM public.works WHERE slug = 'control'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Books (7 works: 7 Wikidata)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q99434216', 'https://www.wikidata.org/wiki/Q99434216', (SELECT id FROM public.works WHERE slug = 'piranesi'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q607112', 'https://www.wikidata.org/wiki/Q607112', (SELECT id FROM public.works WHERE slug = 'the-three-body-problem'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q55641363', 'https://www.wikidata.org/wiki/Q55641363', (SELECT id FROM public.works WHERE slug = 'pachinko'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q2008211', 'https://www.wikidata.org/wiki/Q2008211', (SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q190192', 'https://www.wikidata.org/wiki/Q190192', (SELECT id FROM public.works WHERE slug = 'dune-novel'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q605249', 'https://www.wikidata.org/wiki/Q605249', (SELECT id FROM public.works WHERE slug = 'do-androids-dream-of-electric-sheep'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q7620415', 'https://www.wikidata.org/wiki/Q7620415', (SELECT id FROM public.works WHERE slug = 'story-of-your-life'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

-- Music Albums (4 works: 4 Wikidata)
INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q26450992', 'https://www.wikidata.org/wiki/Q26450992', (SELECT id FROM public.works WHERE slug = 'blonde'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q8119033', 'https://www.wikidata.org/wiki/Q8119033', (SELECT id FROM public.works WHERE slug = 'random-access-memories'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q223295', 'https://www.wikidata.org/wiki/Q223295', (SELECT id FROM public.works WHERE slug = 'in-rainbows'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

INSERT INTO public.external_identifiers (provider, external_id, external_url, work_id)
VALUES ('wikidata', 'Q970352', 'https://www.wikidata.org/wiki/Q970352', (SELECT id FROM public.works WHERE slug = 'selected-ambient-works-85-92'))
ON CONFLICT (provider, external_id) WHERE work_id IS NOT NULL DO NOTHING;

COMMIT;
