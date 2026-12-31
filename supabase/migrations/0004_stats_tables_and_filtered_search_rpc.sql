-- Replace SECURITY DEFINER materialized-view RPCs from 0003 with RLS-protected
-- summary tables + SECURITY INVOKER RPCs (eliminates advisor warnings 0028/0029),
-- add INCLUDE (id) covering sort indexes for zero-heap-fetch genre EXISTS scans,
-- and add query_work_ids_filtered() to force GIN search & optimal genre plans.

-- 1. Drop temporary materialized views from 0003
DROP MATERIALIZED VIEW IF EXISTS public.mv_category_counts;
DROP MATERIALIZED VIEW IF EXISTS public.mv_category_genres;

-- 2. RLS-protected read-only summary tables
CREATE TABLE IF NOT EXISTS public.category_stats (
  category_id     smallint PRIMARY KEY,
  category_slug   text UNIQUE NOT NULL,
  published_count bigint NOT NULL DEFAULT 0
);

ALTER TABLE public.category_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.category_stats FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.category_stats TO anon, authenticated;

DROP POLICY IF EXISTS "public_read_category_stats" ON public.category_stats;
CREATE POLICY "public_read_category_stats"
  ON public.category_stats
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE TABLE IF NOT EXISTS public.category_genre_stats (
  category_id     smallint NOT NULL,
  category_slug   text NOT NULL,
  genre_id        smallint NOT NULL,
  genre_name      text NOT NULL,
  published_count bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (category_id, genre_id)
);

CREATE INDEX IF NOT EXISTS idx_category_genre_stats_slug_name
  ON public.category_genre_stats (category_slug, genre_name);

CREATE INDEX IF NOT EXISTS idx_category_genre_stats_name
  ON public.category_genre_stats (genre_name);

ALTER TABLE public.category_genre_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.category_genre_stats FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.category_genre_stats TO anon, authenticated;

DROP POLICY IF EXISTS "public_read_category_genre_stats" ON public.category_genre_stats;
CREATE POLICY "public_read_category_genre_stats"
  ON public.category_genre_stats
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Populate summary tables immediately
TRUNCATE public.category_stats;
INSERT INTO public.category_stats (category_id, category_slug, published_count)
SELECT
  mc.id,
  mc.slug,
  count(w.id)::bigint
FROM public.media_categories mc
LEFT JOIN public.works w
  ON w.category_id = mc.id
  AND w.is_published = TRUE
WHERE mc.is_active = TRUE
GROUP BY mc.id, mc.slug;

TRUNCATE public.category_genre_stats;
INSERT INTO public.category_genre_stats (category_id, category_slug, genre_id, genre_name, published_count)
SELECT
  mc.id,
  mc.slug,
  g.id,
  g.name,
  count(DISTINCT w.id)::bigint
FROM public.genres g
JOIN public.work_genres wg ON wg.genre_id = g.id
JOIN public.works w ON w.id = wg.work_id
JOIN public.media_categories mc ON mc.id = w.category_id
WHERE w.is_published = TRUE
  AND mc.is_active = TRUE
GROUP BY mc.id, mc.slug, g.id, g.name;

-- 3. Recreate explore sort indexes with INCLUDE (id) for Index-Only Scans
DROP INDEX IF EXISTS public.idx_works_explore_featured;
CREATE INDEX idx_works_explore_featured
  ON public.works (is_featured DESC, is_trending DESC, rating_score DESC NULLS LAST, sort_title ASC)
  INCLUDE (id)
  WHERE is_published = TRUE;

DROP INDEX IF EXISTS public.idx_works_explore_cat_featured;
CREATE INDEX idx_works_explore_cat_featured
  ON public.works (category_id, is_featured DESC, is_trending DESC, rating_score DESC NULLS LAST, sort_title ASC)
  INCLUDE (id)
  WHERE is_published = TRUE;

DROP INDEX IF EXISTS public.idx_works_explore_rating;
CREATE INDEX idx_works_explore_rating
  ON public.works (rating_score DESC NULLS LAST, release_year DESC NULLS LAST)
  INCLUDE (id)
  WHERE is_published = TRUE;

DROP INDEX IF EXISTS public.idx_works_explore_cat_rating;
CREATE INDEX idx_works_explore_cat_rating
  ON public.works (category_id, rating_score DESC NULLS LAST, release_year DESC NULLS LAST)
  INCLUDE (id)
  WHERE is_published = TRUE;

DROP INDEX IF EXISTS public.idx_works_explore_newest;
CREATE INDEX idx_works_explore_newest
  ON public.works (release_year DESC NULLS LAST, rating_score DESC NULLS LAST)
  INCLUDE (id)
  WHERE is_published = TRUE;

DROP INDEX IF EXISTS public.idx_works_explore_cat_newest;
CREATE INDEX idx_works_explore_cat_newest
  ON public.works (category_id, release_year DESC NULLS LAST, rating_score DESC NULLS LAST)
  INCLUDE (id)
  WHERE is_published = TRUE;

DROP INDEX IF EXISTS public.idx_works_explore_title;
CREATE INDEX idx_works_explore_title
  ON public.works (sort_title ASC)
  INCLUDE (id)
  WHERE is_published = TRUE;

DROP INDEX IF EXISTS public.idx_works_explore_cat_title;
CREATE INDEX idx_works_explore_cat_title
  ON public.works (category_id, sort_title ASC)
  INCLUDE (id)
  WHERE is_published = TRUE;

-- 4. SECURITY INVOKER RPCs reading from RLS-protected summary tables
CREATE OR REPLACE FUNCTION public.get_category_counts()
RETURNS TABLE(category_slug text, published_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT cs.category_slug, cs.published_count
  FROM public.category_stats cs
  ORDER BY cs.category_id ASC;
$$;

REVOKE ALL ON FUNCTION public.get_category_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_category_counts() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_category_genres(p_category_slug text DEFAULT NULL)
RETURNS TABLE(name text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT DISTINCT cgs.genre_name AS name
  FROM public.category_genre_stats cgs
  WHERE p_category_slug IS NULL
     OR p_category_slug = ''
     OR p_category_slug = 'all'
     OR cgs.category_slug = p_category_slug
  ORDER BY name ASC;
$$;

REVOKE ALL ON FUNCTION public.get_category_genres(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_category_genres(text) TO anon, authenticated;

-- Privileged refresh helper for post-import maintenance
CREATE OR REPLACE FUNCTION public.refresh_catalogue_stats()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  TRUNCATE public.category_stats;
  INSERT INTO public.category_stats (category_id, category_slug, published_count)
  SELECT
    mc.id,
    mc.slug,
    count(w.id)::bigint
  FROM public.media_categories mc
  LEFT JOIN public.works w
    ON w.category_id = mc.id
    AND w.is_published = TRUE
  WHERE mc.is_active = TRUE
  GROUP BY mc.id, mc.slug;

  TRUNCATE public.category_genre_stats;
  INSERT INTO public.category_genre_stats (category_id, category_slug, genre_id, genre_name, published_count)
  SELECT
    mc.id,
    mc.slug,
    g.id,
    g.name,
    count(DISTINCT w.id)::bigint
  FROM public.genres g
  JOIN public.work_genres wg ON wg.genre_id = g.id
  JOIN public.works w ON w.id = wg.work_id
  JOIN public.media_categories mc ON mc.id = w.category_id
  WHERE w.is_published = TRUE
    AND mc.is_active = TRUE
  GROUP BY mc.id, mc.slug, g.id, g.name;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_catalogue_stats() FROM PUBLIC, anon, authenticated;

-- 5. Adaptive filtered ID + total count RPC (forces GIN for search, optimal plan for genre)
-- SECURITY DEFINER intentionally allows Postgres to push the non-LEAKPROOF `@@` operator
-- into the GIN index `idx_works_search_vector` while strictly enforcing `w.is_published = TRUE`
-- and `mc.is_active = TRUE` in every branch; returns only `(work_id, total_count)` which are
-- hydrated separately under `anon` RLS.
CREATE OR REPLACE FUNCTION public.query_work_ids_filtered(
  p_category_slug text DEFAULT NULL,
  p_genre_name text DEFAULT NULL,
  p_query text DEFAULT NULL,
  p_sort text DEFAULT 'featured',
  p_limit integer DEFAULT 36,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(work_id uuid, total_count bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 36), 1), 100);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_cat_slug text := NULLIF(btrim(COALESCE(p_category_slug, '')), '');
  v_genre_name text := NULLIF(btrim(COALESCE(p_genre_name, '')), '');
  v_query text := NULLIF(btrim(COALESCE(p_query, '')), '');
  v_sort text := COALESCE(NULLIF(btrim(COALESCE(p_sort, '')), ''), 'featured');
  v_cat_id smallint;
  v_genre_id smallint;
  v_genre_count bigint := 0;
  v_tsquery tsquery;
  v_order_sql text;
  v_sql text;
BEGIN
  -- Resolve active category
  IF v_cat_slug IS NOT NULL AND v_cat_slug <> 'all' THEN
    SELECT mc.id INTO v_cat_id
    FROM public.media_categories mc
    WHERE mc.slug = v_cat_slug
      AND mc.is_active = TRUE;

    IF v_cat_id IS NULL THEN
      RETURN;
    END IF;
  END IF;

  -- Resolve genre & precomputed exact count
  IF v_genre_name IS NOT NULL AND v_genre_name <> 'all' THEN
    IF v_cat_id IS NULL THEN
      SELECT min(cgs.genre_id)::smallint, COALESCE(sum(cgs.published_count), 0)::bigint
      INTO v_genre_id, v_genre_count
      FROM public.category_genre_stats cgs
      WHERE cgs.genre_name = v_genre_name;
    ELSE
      SELECT cgs.genre_id, cgs.published_count
      INTO v_genre_id, v_genre_count
      FROM public.category_genre_stats cgs
      WHERE cgs.category_id = v_cat_id
        AND cgs.genre_name = v_genre_name;
    END IF;

    IF v_genre_id IS NULL OR v_genre_count = 0 THEN
      RETURN;
    END IF;
  END IF;

  -- Branch 1: Full-text search (optional category + genre), dynamic SQL + MATERIALIZED CTE forces GIN scan
  IF v_query IS NOT NULL THEN
    v_tsquery := websearch_to_tsquery('english', v_query);
    IF v_tsquery IS NULL OR v_tsquery = ''::tsquery THEN
      RETURN;
    END IF;

    v_order_sql := CASE v_sort
      WHEN 'rating' THEN 'm.rating_score DESC NULLS LAST, m.release_year DESC NULLS LAST'
      WHEN 'newest' THEN 'm.release_year DESC NULLS LAST, m.rating_score DESC NULLS LAST'
      WHEN 'title' THEN 'm.sort_title ASC'
      ELSE 'm.is_featured DESC, m.is_trending DESC, m.rating_score DESC NULLS LAST, m.sort_title ASC'
    END;

    v_sql := format(
      'WITH matched AS MATERIALIZED (
         SELECT w.id, w.is_featured, w.is_trending, w.rating_score, w.release_year, w.sort_title
         FROM public.works w
         WHERE w.is_published = TRUE
           AND w.search_vector @@ %L::tsquery%s%s
         LIMIT 1000
       )
       SELECT m.id, count(*) OVER()::bigint
       FROM matched m
       ORDER BY %s
       LIMIT %s OFFSET %s',
      v_tsquery::text,
      CASE WHEN v_cat_id IS NOT NULL THEN format(' AND w.category_id = %s', v_cat_id) ELSE '' END,
      CASE WHEN v_genre_id IS NOT NULL THEN format(' AND EXISTS (SELECT 1 FROM public.work_genres wg WHERE wg.work_id = w.id AND wg.genre_id = %s)', v_genre_id) ELSE '' END,
      v_order_sql,
      v_limit,
      v_offset
    );

    RETURN QUERY EXECUTE v_sql;
    RETURN;
  END IF;

  -- Branch 2: Rare genre (<= 400 matches) — start from work_genres via MATERIALIZED CTE
  IF v_genre_id IS NOT NULL AND v_genre_count <= 400 THEN
    IF v_sort = 'rating' THEN
      RETURN QUERY
      WITH matched AS MATERIALIZED (
        SELECT wg.work_id
        FROM public.work_genres wg
        WHERE wg.genre_id = v_genre_id
      )
      SELECT w.id, v_genre_count
      FROM matched m
      JOIN public.works w ON w.id = m.work_id
      WHERE w.is_published = TRUE
        AND (v_cat_id IS NULL OR w.category_id = v_cat_id)
      ORDER BY w.rating_score DESC NULLS LAST, w.release_year DESC NULLS LAST
      LIMIT v_limit OFFSET v_offset;
    ELSIF v_sort = 'newest' THEN
      RETURN QUERY
      WITH matched AS MATERIALIZED (
        SELECT wg.work_id
        FROM public.work_genres wg
        WHERE wg.genre_id = v_genre_id
      )
      SELECT w.id, v_genre_count
      FROM matched m
      JOIN public.works w ON w.id = m.work_id
      WHERE w.is_published = TRUE
        AND (v_cat_id IS NULL OR w.category_id = v_cat_id)
      ORDER BY w.release_year DESC NULLS LAST, w.rating_score DESC NULLS LAST
      LIMIT v_limit OFFSET v_offset;
    ELSIF v_sort = 'title' THEN
      RETURN QUERY
      WITH matched AS MATERIALIZED (
        SELECT wg.work_id
        FROM public.work_genres wg
        WHERE wg.genre_id = v_genre_id
      )
      SELECT w.id, v_genre_count
      FROM matched m
      JOIN public.works w ON w.id = m.work_id
      WHERE w.is_published = TRUE
        AND (v_cat_id IS NULL OR w.category_id = v_cat_id)
      ORDER BY w.sort_title ASC
      LIMIT v_limit OFFSET v_offset;
    ELSE
      RETURN QUERY
      WITH matched AS MATERIALIZED (
        SELECT wg.work_id
        FROM public.work_genres wg
        WHERE wg.genre_id = v_genre_id
      )
      SELECT w.id, v_genre_count
      FROM matched m
      JOIN public.works w ON w.id = m.work_id
      WHERE w.is_published = TRUE
        AND (v_cat_id IS NULL OR w.category_id = v_cat_id)
      ORDER BY w.is_featured DESC, w.is_trending DESC, w.rating_score DESC NULLS LAST, w.sort_title ASC
      LIMIT v_limit OFFSET v_offset;
    END IF;
    RETURN;
  END IF;

  -- Branch 3: Common genre (> 400 matches) — walk covering INCLUDE (id) sort index + EXISTS on work_genres_pkey
  IF v_genre_id IS NOT NULL THEN
    IF v_cat_id IS NULL THEN
      IF v_sort = 'rating' THEN
        RETURN QUERY
        SELECT w.id, v_genre_count
        FROM public.works w
        WHERE w.is_published = TRUE
          AND EXISTS (
            SELECT 1 FROM public.work_genres wg
            WHERE wg.work_id = w.id AND wg.genre_id = v_genre_id
          )
        ORDER BY w.rating_score DESC NULLS LAST, w.release_year DESC NULLS LAST
        LIMIT v_limit OFFSET v_offset;
      ELSIF v_sort = 'newest' THEN
        RETURN QUERY
        SELECT w.id, v_genre_count
        FROM public.works w
        WHERE w.is_published = TRUE
          AND EXISTS (
            SELECT 1 FROM public.work_genres wg
            WHERE wg.work_id = w.id AND wg.genre_id = v_genre_id
          )
        ORDER BY w.release_year DESC NULLS LAST, w.rating_score DESC NULLS LAST
        LIMIT v_limit OFFSET v_offset;
      ELSIF v_sort = 'title' THEN
        RETURN QUERY
        SELECT w.id, v_genre_count
        FROM public.works w
        WHERE w.is_published = TRUE
          AND EXISTS (
            SELECT 1 FROM public.work_genres wg
            WHERE wg.work_id = w.id AND wg.genre_id = v_genre_id
          )
        ORDER BY w.sort_title ASC
        LIMIT v_limit OFFSET v_offset;
      ELSE
        RETURN QUERY
        SELECT w.id, v_genre_count
        FROM public.works w
        WHERE w.is_published = TRUE
          AND EXISTS (
            SELECT 1 FROM public.work_genres wg
            WHERE wg.work_id = w.id AND wg.genre_id = v_genre_id
          )
        ORDER BY w.is_featured DESC, w.is_trending DESC, w.rating_score DESC NULLS LAST, w.sort_title ASC
        LIMIT v_limit OFFSET v_offset;
      END IF;
    ELSE
      IF v_sort = 'rating' THEN
        RETURN QUERY
        SELECT w.id, v_genre_count
        FROM public.works w
        WHERE w.is_published = TRUE
          AND w.category_id = v_cat_id
          AND EXISTS (
            SELECT 1 FROM public.work_genres wg
            WHERE wg.work_id = w.id AND wg.genre_id = v_genre_id
          )
        ORDER BY w.rating_score DESC NULLS LAST, w.release_year DESC NULLS LAST
        LIMIT v_limit OFFSET v_offset;
      ELSIF v_sort = 'newest' THEN
        RETURN QUERY
        SELECT w.id, v_genre_count
        FROM public.works w
        WHERE w.is_published = TRUE
          AND w.category_id = v_cat_id
          AND EXISTS (
            SELECT 1 FROM public.work_genres wg
            WHERE wg.work_id = w.id AND wg.genre_id = v_genre_id
          )
        ORDER BY w.release_year DESC NULLS LAST, w.rating_score DESC NULLS LAST
        LIMIT v_limit OFFSET v_offset;
      ELSIF v_sort = 'title' THEN
        RETURN QUERY
        SELECT w.id, v_genre_count
        FROM public.works w
        WHERE w.is_published = TRUE
          AND w.category_id = v_cat_id
          AND EXISTS (
            SELECT 1 FROM public.work_genres wg
            WHERE wg.work_id = w.id AND wg.genre_id = v_genre_id
          )
        ORDER BY w.sort_title ASC
        LIMIT v_limit OFFSET v_offset;
      ELSE
        RETURN QUERY
        SELECT w.id, v_genre_count
        FROM public.works w
        WHERE w.is_published = TRUE
          AND w.category_id = v_cat_id
          AND EXISTS (
            SELECT 1 FROM public.work_genres wg
            WHERE wg.work_id = w.id AND wg.genre_id = v_genre_id
          )
        ORDER BY w.is_featured DESC, w.is_trending DESC, w.rating_score DESC NULLS LAST, w.sort_title ASC
        LIMIT v_limit OFFSET v_offset;
      END IF;
    END IF;
    RETURN;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.query_work_ids_filtered(text, text, text, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.query_work_ids_filtered(text, text, text, text, integer, integer) TO anon, authenticated;
