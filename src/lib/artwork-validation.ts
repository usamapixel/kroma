/**
 * Reusable validation for authentic media artwork URLs and metadata.
 *
 * Ensures KROMA only accepts official posters, covers, and publisher/CDN artwork
 * from allowlisted sources — never local legacy stand-ins, stock photos, museum
 * paintings, search-engine thumbnails, or AI-generated imagery.
 */

export const ALLOWED_ARTWORK_HOSTS: readonly string[] = [
  "image.tmdb.org",
  "s4.anilist.co",
  "covers.openlibrary.org",
  "coverartarchive.org",
  "is1-ssl.mzstatic.com",
  "shared.fastly.steamstatic.com",
  "cdn.cloudflare.steamstatic.com",
  "image.api.playstation.com",
  "cdn1.epicgames.com",
  "images.igdb.com",
  "upload.wikimedia.org",
];

/** Exact suffix matches allowed in addition to exact hostnames above. */
export const ALLOWED_ARTWORK_HOST_SUFFIXES: readonly string[] = [
  ".archive.org",
];

/** Hosts and URL substrings that must always be rejected. */
export const BLOCKED_ARTWORK_PATTERNS: readonly string[] = [
  "unsplash.com",
  "images.unsplash.com",
  "pexels.com",
  "openverse.org",
  "openaccess-cdn.clevelandart.org",
  "clevelandart.org",
  "images-assets.nasa.gov",
  "nasa.gov",
  "gstatic.com",
  "googleusercontent.com",
  "bing.com",
  "th.bing.com",
  "replicate.delivery",
  "oaidalleapiprodscus.blob.core.windows.net",
  "cdn.midjourney.com",
  "mj-gallery.com",
  "stability.ai",
  "civitai.com",
  "lexica.art",
];

function isAllowedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (ALLOWED_ARTWORK_HOSTS.includes(host)) return true;
  return ALLOWED_ARTWORK_HOST_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) && host.length > suffix.length
  );
}

/**
 * Returns true only when `url` is a valid HTTPS URL pointing to an allowlisted
 * authentic media artwork CDN and not matching any blocked host or pattern.
 */
export function isAllowedAuthenticArtworkUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/artwork/")) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;

  const host = parsed.hostname.toLowerCase();
  const full = trimmed.toLowerCase();

  for (const blocked of BLOCKED_ARTWORK_PATTERNS) {
    if (host === blocked || host.endsWith(`.${blocked}`) || full.includes(blocked)) {
      return false;
    }
  }

  return isAllowedHost(host);
}

export interface ArtworkMetadataInput {
  url: string;
  altText: string;
  sourceName: string;
  creditLine: string;
}

export interface ArtworkValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateArtworkMetadata(
  input: ArtworkMetadataInput
): ArtworkValidationResult {
  if (!isAllowedAuthenticArtworkUrl(input.url)) {
    return {
      valid: false,
      reason: `Disallowed or invalid artwork URL: ${input.url}`,
    };
  }
  if (!input.altText || input.altText.trim().length < 4) {
    return { valid: false, reason: "Missing or too-short altText" };
  }
  if (!input.sourceName || !input.sourceName.trim()) {
    return { valid: false, reason: "Missing sourceName" };
  }
  if (!input.creditLine || !input.creditLine.trim()) {
    return { valid: false, reason: "Missing creditLine" };
  }
  return { valid: true };
}
