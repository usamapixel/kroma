export interface CuratedArtwork {
  slug: string;
  src: string;
  alt: string;
  credit: string;
  license: string;
  objectPosition?: string;
}

/**
 * Legacy local museum/NASA stand-in artwork has been intentionally cleared.
 * Authentic official artwork is sourced from public.media_assets in Supabase
 * and validated via src/lib/artwork-validation.ts.
 */
export const ARTWORK_MAP: Record<string, CuratedArtwork> = {};

export function getArtworkForSlug(slug: string): CuratedArtwork | undefined {
  return ARTWORK_MAP[slug];
}
