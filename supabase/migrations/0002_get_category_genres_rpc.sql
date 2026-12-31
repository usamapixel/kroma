-- Scale-safe distinct genre lookup for /explore across 70,000+ works.
-- Avoids PostgREST nested join serialization and 1,000-row truncation.

CREATE OR REPLACE FUNCTION public.get_category_genres(p_category_slug text DEFAULT NULL)
RETURNS TABLE(name text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT DISTINCT g.name
  FROM public.genres g
  JOIN public.work_genres wg ON wg.genre_id = g.id
  JOIN public.works w ON w.id = wg.work_id
  JOIN public.media_categories mc ON mc.id = w.category_id
  WHERE w.is_published = TRUE
    AND (
      p_category_slug IS NULL
      OR p_category_slug = ''
      OR p_category_slug = 'all'
      OR mc.slug = p_category_slug
    )
  ORDER BY g.name ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_category_genres(text) TO anon, authenticated;
