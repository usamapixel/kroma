-- ============================================================================
-- KROMA — Phase B, Stage 2: Curated AI-Discovered Parallels Seed
-- File:    supabase/seeds/0003_curated_ai_parallels_seed.sql
-- Prereq:  supabase/migrations/0001_initial_schema.sql
--          supabase/seeds/0001_curated_28_works_seed.sql
--          supabase/seeds/0002_curated_verified_connections_seed.sql
-- Target:  PostgreSQL 15+ (Supabase) — Execute manually in Supabase SQL Editor
--
-- SAFETY & REVIEW NOTES:
--   • Strictly separate from supabase/migrations/ (no schema, RLS, or grant edits).
--   • Wrapped in a single atomic BEGIN ... COMMIT transaction.
--   • ZERO destructive or mutating statements (no DROP, TRUNCATE, DELETE, UPDATE).
--   • Idempotent: uses ON CONFLICT DO NOTHING, enforcing BOTH:
--       - UNIQUE (source_work_id, target_work_id, similarity_type)
--       - uq_ai_connections_undirected (LEAST/GREATEST, similarity_type)
--   • Never inserts into ai_work_embeddings or ai_pipeline_runs.
--   • Honest provenance: model_name = 'curated-seed-v1', pipeline_run_id = NULL,
--     review_status = 'published'.
--   • confidence_score is an editorial affinity estimate mapped to KROMA UI bands
--     (0.850–1.000 High Affinity, 0.700–0.849 Strong Parallel, <0.700 Exploratory Match),
--     NOT a calibrated AI model probability.
--   • AI parallels are strictly non-canonical and NEVER represent official links.
--   • Zero overlap with the 14 verified_connections or 4 shared-entity groups.
--
-- EXPECTED NEW ROW COUNT (1 table touched = 16 new rows total):
--   • public.ai_connections : 16  (all review_status = 'published')
--       - similar_worldbuilding : 4
--       - similar_themes        : 3
--       - similar_atmosphere    : 3
--       - similar_storytelling  : 2
--       - character_archetypes  : 2
--       - narrative_parallels   : 2
--       - High Affinity (0.850–1.000) : 5
--       - Strong Parallel (0.700–0.849): 9
--       - Exploratory Match (<0.700)  : 2
-- ============================================================================

BEGIN;

-- 1. Blade Runner 2049 <-> Pluto (similar_themes, 0.870 High Affinity)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'blade-runner-2049'),
  (SELECT id FROM public.works WHERE slug = 'pluto'),
  'similar_themes',
  0.870,
  'Both center artificial investigators (replicant Officer K; Europol android Gesicht) whose homicide cases uncover suppressed memories, war trauma, and the question of whether synthetic beings experience authentic grief.',
  '{"shared_motifs":["Artificial detectives","Suppressed memory & grief","Synthetic personhood"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 2. Severance <-> Control (similar_worldbuilding, 0.865 High Affinity)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'severance'),
  (SELECT id FROM public.works WHERE slug = 'control'),
  'similar_worldbuilding',
  0.865,
  'Both unfold inside secretive, retro-modernist institutions (Lumon''s severed floor; the Federal Bureau of Control''s Oldest House) where stark architecture, analog terminals, and corporate ritual conceal ontological anomalies.',
  '{"shared_motifs":["Midcentury brutalist bureaucracy","Retro analog office tech","Institutional anomalies"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 3. Severance <-> Piranesi (similar_worldbuilding, 0.860 High Affinity)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'severance'),
  (SELECT id FROM public.works WHERE slug = 'piranesi'),
  'similar_worldbuilding',
  0.860,
  'Both confine amnesiac protagonists inside pristine, self-contained interior labyrinths whose physical boundaries enforce memory compartmentalization and dependence on an unseen authority.',
  '{"shared_motifs":["Amnesiac confinement","Self-contained labyrinths","Architecture enforcing isolation"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 4. Elden Ring <-> Hollow Knight (similar_worldbuilding, 0.860 High Affinity)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'elden-ring'),
  (SELECT id FROM public.works WHERE slug = 'hollow-knight'),
  'similar_worldbuilding',
  0.860,
  'Both construct fallen kingdoms (The Lands Between; Hallownest) under decaying divine or monarchic orders whose history is pieced together indirectly through environmental ruins, relics, and solitary exploration.',
  '{"shared_motifs":["Post-collapse kingdoms","Item-fragment lore","Solitary non-linear exploration"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 5. Frieren: Beyond Journey's End <-> Witch Hat Atelier (similar_worldbuilding, 0.850 High Affinity)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'),
  (SELECT id FROM public.works WHERE slug = 'witch-hat-atelier'),
  'similar_worldbuilding',
  0.850,
  'Both treat magic as a learnable, tactile craft grounded in patient apprenticeship and curiosity (Frieren and Fern; Qifrey and Coco), balancing pastoral wonder against darker institutional stakes.',
  '{"shared_motifs":["Methodical spell-craft","Quiet mentorship","Everyday wonder vs. hidden peril"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 6. Goodbye, Eri <-> Alan Wake 2 (similar_storytelling, 0.830 Strong Parallel)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'goodbye-eri'),
  (SELECT id FROM public.works WHERE slug = 'alan-wake-2'),
  'similar_storytelling',
  0.830,
  'Both use broken medium frames—camcorder footage and edited film in Goodbye, Eri; manuscript revisions and live-action splices in Alan Wake 2—to depict creators rewriting loss until fiction overtakes reality.',
  '{"shared_motifs":["Metafictional media frames","Rewriting grief through art","Blurred truth and fiction"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 7. Alan Wake 2 <-> Dark (similar_storytelling, 0.810 Strong Parallel)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'alan-wake-2'),
  (SELECT id FROM public.works WHERE slug = 'dark'),
  'similar_storytelling',
  0.810,
  'Both build supernatural mysteries around nested loops across mirrored realities (the Dark Place''s spiral drafts; Winden''s 33-year cycles) in rain-soaked, forest-ringed towns where protagonists sustain the very loop they investigate.',
  '{"shared_motifs":["Interlocking causal loops","Mirrored realities","Forested small-town mysteries"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 8. Arrival <-> The Left Hand of Darkness (similar_themes, 0.810 Strong Parallel)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'arrival'),
  (SELECT id FROM public.works WHERE slug = 'the-left-hand-of-darkness'),
  'similar_themes',
  0.810,
  'Both center non-militarized first contact on a single human intermediary whose understanding is reshaped through patience and empathy—distinguishing Arrival''s linguist Dr. Louise Banks, who decodes an alien written language, from The Left Hand of Darkness''s diplomatic envoy Genly Ai, who navigates an unfamiliar planetary society.',
  '{"shared_motifs":["Linguistic & diplomatic envoys","Non-militarized first contact","Perception reshaped by empathy"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 9. The Three-Body Problem <-> Orb: On the Movements of the Earth (similar_themes, 0.810 Strong Parallel)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'the-three-body-problem'),
  (SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'),
  'similar_themes',
  0.810,
  'Both turn astronomy and fundamental physics into high-stakes thrillers about scientific inquiry persisting under suppression—contrasting The Three-Body Problem''s fictional alien Sophon interference (alongside ideological persecution) with Orb''s historical 15th-century inquisitorial bans on heliocentrism.',
  '{"shared_motifs":["Suppressed cosmology","Persecuted astronomers","Scientific truth as thriller"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 10. Disco Elysium <-> Blade Runner 2049 (character_archetypes, 0.805 Strong Parallel)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'disco-elysium'),
  (SELECT id FROM public.works WHERE slug = 'blade-runner-2049'),
  'character_archetypes',
  0.805,
  'Both follow burnt-out investigators (Harry Du Bois; Officer K) working inside crumbling urban systems whose central case forces them to dismantle personal illusions and confront emotional dissociation.',
  '{"shared_motifs":["Fractured investigators","Fabricated or erased pasts","Decaying institutional order"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 11. Cyberpunk: Edgerunners <-> Blade Runner (similar_atmosphere, 0.800 Strong Parallel)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'cyberpunk-edgerunners'),
  (SELECT id FROM public.works WHERE slug = 'blade-runner'),
  'similar_atmosphere',
  0.800,
  'Both set intimate tragedies of bodily modification and foreshortened lifespans inside vertically stratified, neon-lit megacities dominated by corporate towers (Night City; 2019 Los Angeles).',
  '{"shared_motifs":["Rain-and-neon megacities","Corporate verticality","Shortened synthetic lifespans"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 12. Shōgun <-> Dune (narrative_parallels, 0.800 Strong Parallel)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'shogun'),
  (SELECT id FROM public.works WHERE slug = 'dune-novel'),
  'narrative_parallels',
  0.800,
  'Both examine high-stakes feudal survival by separating outsider cultural translation (John Blackthorne learning feudal Japanese codes; Paul Atreides adapting to Fremen customs) from the long-horizon political strategies of leaders (Lord Toranaga; House Atreides and rival Imperial houses) masked behind ritualized court etiquette.',
  '{"shared_motifs":["Courtly statecraft","Outsider cultural translation","Asymmetric long-game strategy"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 13. Andor <-> Orb: On the Movements of the Earth (narrative_parallels, 0.790 Strong Parallel)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'andor'),
  (SELECT id FROM public.works WHERE slug = 'orb-on-the-movements-of-the-earth'),
  'narrative_parallels',
  0.790,
  'Both portray underground defiance against entrenched orthodoxy (the Galactic Empire; inquisitorial dogma) as a fragile relay kept alive only as flawed, ordinary individuals pass their convictions forward at fatal cost.',
  '{"shared_motifs":["Clandestine resistance","Relay of ordinary sacrifices","Authoritarian orthodoxy"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 14. In the Mood for Love <-> Blonde (similar_atmosphere, 0.760 Strong Parallel)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'in-the-mood-for-love'),
  (SELECT id FROM public.works WHERE slug = 'blonde'),
  'similar_atmosphere',
  0.760,
  'Both shape romantic memory around absence and restraint—Wong Kar-wai''s framed doorways and rehearsed goodbyes parallel Blonde''s sparse, drumless negative space and fragmented recollections of unfinished love.',
  '{"shared_motifs":["Withheld intimacy","Sparse negative space","Reconstructed romantic regret"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 15. Vagabond <-> Frieren: Beyond Journey's End (character_archetypes, 0.680 Exploratory Match)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'vagabond'),
  (SELECT id FROM public.works WHERE slug = 'frieren-beyond-journeys-end'),
  'character_archetypes',
  0.680,
  'Across very different eras and genres, both follow solitary masters of immense skill measuring legendary prowess against aging companions, quiet labor, and what endures beyond conquest.',
  '{"shared_motifs":["Solitary wandering masters","Questioning legendary strength","Mortality & quiet reflection"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

-- 16. Piranesi <-> Hollow Knight (similar_atmosphere, 0.675 Exploratory Match)
INSERT INTO public.ai_connections (
  source_work_id,
  target_work_id,
  similarity_type,
  confidence_score,
  explanation,
  evidence_signals,
  model_name,
  pipeline_run_id,
  review_status
) VALUES (
  (SELECT id FROM public.works WHERE slug = 'piranesi'),
  (SELECT id FROM public.works WHERE slug = 'hollow-knight'),
  'similar_atmosphere',
  0.675,
  'Despite distinct mediums and genres, both evoke reverent, solitary wonder through a quiet wanderer charting vast, echoing, water-washed architectural ruins of a vanished order.',
  '{"shared_motifs":["Abandoned monumental halls","Rain-and-tide stillness","Reverent solitary wonder"]}'::jsonb,
  'curated-seed-v1',
  NULL,
  'published'
) ON CONFLICT DO NOTHING;

COMMIT;
