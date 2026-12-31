-- Return up to 120 most-populated genres per category (or globally) sorted alphabetically,
-- eliminating 1,370+ sparse single-work tags (~110 KB HTML dropdown bloat) from /explore.
CREATE OR REPLACE FUNCTION public.get_category_genres(p_category_slug text DEFAULT NULL)
RETURNS TABLE(name text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH ranked AS (
    SELECT
      cgs.genre_name AS name,
      sum(cgs.published_count)::bigint AS total_works
    FROM public.category_genre_stats cgs
    WHERE p_category_slug IS NULL
       OR p_category_slug = ''
       OR p_category_slug = 'all'
       OR cgs.category_slug = p_category_slug
    GROUP BY cgs.genre_name
    ORDER BY total_works DESC, cgs.genre_name ASC
    LIMIT 120
  )
  SELECT r.name
  FROM ranked r
  ORDER BY r.name ASC;
$$;

REVOKE ALL ON FUNCTION public.get_category_genres(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_category_genres(text) TO anon, authenticated;
