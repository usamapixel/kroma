-- Scale KROMA to 70,000+ published works within Supabase anon statement_timeout (3s).
-- Additive partial/composite indexes for home, explore, and related-works queries,
-- plus private materialized views behind SECURITY DEFINER RPCs for instant counts & genres.

-- 1. Partial indexes for Home (/) featured & trending shelves
CREATE INDEX IF NOT EXISTS idx_works_featured_published
  ON public.works (rating_score DESC NULLS LAST, release_year DESC NULLS LAST)
  WHERE is_published = TRUE AND is_featured = TRUE;

CREATE INDEX IF NOT EXISTS idx_works_trending_published
  ON public.works (rating_score DESC NULLS LAST, release_year DESC NULLS LAST)
  WHERE is_published = TRUE AND is_trending = TRUE;

-- 2. Composite sort indexes for /explore (all categories & per-category)
CREATE INDEX IF NOT EXISTS idx_works_explore_featured
  ON public.works (is_featured DESC, is_trending DESC, rating_score DESC NULLS LAST, sort_title ASC)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_works_explore_cat_featured
  ON public.works (category_id, is_featured DESC, is_trending DESC, rating_score DESC NULLS LAST, sort_title ASC)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_works_explore_rating
  ON public.works (rating_score DESC NULLS LAST, release_year DESC NULLS LAST)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_works_explore_cat_rating
  ON public.works (category_id, rating_score DESC NULLS LAST, release_year DESC NULLS LAST)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_works_explore_newest
  ON public.works (release_year DESC NULLS LAST, rating_score DESC NULLS LAST)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_works_explore_cat_newest
  ON public.works (category_id, release_year DESC NULLS LAST, rating_score DESC NULLS LAST)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_works_explore_title
  ON public.works (sort_title ASC)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_works_explore_cat_title
  ON public.works (category_id, sort_title ASC)
  WHERE is_published = TRUE;

-- 3. Private materialized views for instant category counts & category genres
CREATE MATERIALIZED VIEW IF NOT EXISTS public.mv_category_counts AS
SELECT
  mc.id AS category_id,
  mc.slug AS category_slug,
  count(w.id)::bigint AS published_count
FROM public.media_categories mc
LEFT JOIN public.works w
  ON w.category_id = mc.id
  AND w.is_published = TRUE
WHERE mc.is_active = TRUE
GROUP BY mc.id, mc.slug;

CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_category_counts_id
  ON public.mv_category_counts (category_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_category_counts_slug
  ON public.mv_category_counts (category_slug);

REVOKE ALL ON public.mv_category_counts FROM PUBLIC, anon, authenticated;

CREATE MATERIALIZED VIEW IF NOT EXISTS public.mv_category_genres AS
SELECT DISTINCT
  mc.slug AS category_slug,
  g.name AS genre_name
FROM public.genres g
JOIN public.work_genres wg ON wg.genre_id = g.id
JOIN public.works w ON w.id = wg.work_id
JOIN public.media_categories mc ON mc.id = w.category_id
WHERE w.is_published = TRUE
  AND mc.is_active = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_category_genres_pair
  ON public.mv_category_genres (category_slug, genre_name);

CREATE INDEX IF NOT EXISTS idx_mv_category_genres_name
  ON public.mv_category_genres (genre_name);

REVOKE ALL ON public.mv_category_genres FROM PUBLIC, anon, authenticated;

-- 4. Security-hardened RPCs reading from private materialized views
CREATE OR REPLACE FUNCTION public.get_category_counts()
RETURNS TABLE(category_slug text, published_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT mv.category_slug, mv.published_count
  FROM public.mv_category_counts mv
  ORDER BY mv.category_id ASC;
$$;

REVOKE ALL ON FUNCTION public.get_category_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_category_counts() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_category_genres(p_category_slug text DEFAULT NULL)
RETURNS TABLE(name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT mv.genre_name AS name
  FROM public.mv_category_genres mv
  WHERE p_category_slug IS NULL
     OR p_category_slug = ''
     OR p_category_slug = 'all'
     OR mv.category_slug = p_category_slug
  ORDER BY name ASC;
$$;

REVOKE ALL ON FUNCTION public.get_category_genres(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_category_genres(text) TO anon, authenticated;

-- 5. Privileged refresh helper for post-import maintenance
CREATE OR REPLACE FUNCTION public.refresh_catalogue_stats()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_category_counts;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_category_genres;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_catalogue_stats() FROM PUBLIC, anon, authenticated;
