export type KromaCategory =
  | "movies"
  | "tv-series"
  | "anime"
  | "manga"
  | "comics"
  | "books"
  | "audiobooks"
  | "music"
  | "video-games"
  | "podcasts";

export interface CategoryMeta {
  id: KromaCategory;
  label: string;
  prefix: string;
  accentClass: string;
  badgeClass: string;
  aspectClass: string;
}

export const KROMA_CATEGORIES: Record<KromaCategory, CategoryMeta> = {
  movies: { id: "movies", label: "Movies", prefix: "FLM", accentClass: "text-amber-400", badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30", aspectClass: "aspect-[2/3]" },
  "tv-series": { id: "tv-series", label: "TV Series", prefix: "TVS", accentClass: "text-sky-400", badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30", aspectClass: "aspect-[2/3]" },
  anime: { id: "anime", label: "Anime", prefix: "ANM", accentClass: "text-rose-400", badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30", aspectClass: "aspect-[2/3]" },
  manga: { id: "manga", label: "Manga", prefix: "MNG", accentClass: "text-fuchsia-400", badgeClass: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30", aspectClass: "aspect-[2/3]" },
  comics: { id: "comics", label: "Comics", prefix: "CMX", accentClass: "text-orange-400", badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/30", aspectClass: "aspect-[2/3]" },
  books: { id: "books", label: "Books", prefix: "BOK", accentClass: "text-emerald-400", badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30", aspectClass: "aspect-[2/3]" },
  audiobooks: { id: "audiobooks", label: "Audiobooks", prefix: "AUD", accentClass: "text-teal-400", badgeClass: "bg-teal-500/15 text-teal-300 border-teal-500/30", aspectClass: "aspect-square" },
  music: { id: "music", label: "Music", prefix: "MUS", accentClass: "text-violet-400", badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30", aspectClass: "aspect-square" },
  "video-games": { id: "video-games", label: "Video Games", prefix: "GME", accentClass: "text-lime-400", badgeClass: "bg-lime-500/15 text-lime-300 border-lime-500/30", aspectClass: "aspect-[3/4]" },
  podcasts: { id: "podcasts", label: "Podcasts", prefix: "POD", accentClass: "text-cyan-400", badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30", aspectClass: "aspect-square" },
};

export const KROMA_CATEGORY_LIST: CategoryMeta[] = Object.values(KROMA_CATEGORIES);

export interface KromaWorkSummary {
  slug: string;
  title: string;
  edition_code: string;
  category: KromaCategory;
  subtype?: string | null;
  release_year?: number | null;
  creator_name?: string | null;
  cover_url?: string | null;
  audio_preview_url?: string | null;
  connection_count?: number;
}
