export interface CuratedArtwork {
  slug: string;
  src: string;
  alt: string;
  credit: string;
  license: string;
  objectPosition?: string;
}

export const ARTWORK_MAP: Record<string, CuratedArtwork> = {
  "frieren-beyond-journeys-end": {
    slug: "frieren-beyond-journeys-end",
    src: "/artwork/frieren-beyond-journeys-end.jpg",
    alt: "Misty alpine meadow and northern valley",
    credit: "Openverse / Wikimedia CC0",
    license: "CC0 / PD",
  },
  "orb-on-the-movements-of-the-earth": {
    slug: "orb-on-the-movements-of-the-earth",
    src: "/artwork/orb-on-the-movements-of-the-earth.jpg",
    alt: "Antique celestial chart and astronomical study",
    credit: "Master of the E-Series Tarocchi (Italia...",
    license: "CMA CC0",
  },
  "pluto": {
    slug: "pluto",
    src: "/artwork/pluto.jpg",
    alt: "Rain-slicked city street beneath dusk light",
    credit: "Openverse / Wikimedia CC0",
    license: "CC0 / PD",
  },
  "cyberpunk-edgerunners": {
    slug: "cyberpunk-edgerunners",
    src: "/artwork/cyberpunk-edgerunners.jpg",
    alt: "Rain-washed neon signage in Tokyo at night",
    credit: "Openverse / Wikimedia CC0",
    license: "CC0 / PD",
  },
  "vagabond": {
    slug: "vagabond",
    src: "/artwork/vagabond.jpg",
    alt: "Utagawa Hiroshige, Driving Rain at Shōno (c. 1833)",
    credit: "Utagawa Hiroshige (Japanese, 1797–1858)",
    license: "CMA CC0",
  },
  "monster": {
    slug: "monster",
    src: "/artwork/monster.jpg",
    alt: "European stone bridge in nocturnal shadow",
    credit: "Aegidius Sadeler (Flemish, c. 1570–1629)",
    license: "CMA CC0",
  },
  "witch-hat-atelier": {
    slug: "witch-hat-atelier",
    src: "/artwork/witch-hat-atelier.jpg",
    alt: "Illuminated archival manuscript folio",
    credit: "Cleveland Museum of Art",
    license: "CMA CC0",
  },
  "goodbye-eri": {
    slug: "goodbye-eri",
    src: "/artwork/goodbye-eri.jpg",
    alt: "Gelatin silver study of light and memory",
    credit: "Frederic Edwin Church (American, 1826–1...",
    license: "CMA CC0",
  },
  "blade-runner-2049": {
    slug: "blade-runner-2049",
    src: "/artwork/blade-runner-2049.jpg",
    alt: "J. M. W. Turner, Burning of the Houses of Lords and Commons (1834)",
    credit: "Joseph Mallord William Turner (British, 1775",
    license: "CMA CC0",
  },
  "in-the-mood-for-love": {
    slug: "in-the-mood-for-love",
    src: "/artwork/in-the-mood-for-love.jpg",
    alt: "Crimson interior study of longing and quiet distance",
    credit: "Edgar Degas (French, 1834–1917)",
    license: "CMA CC0",
  },
  "arrival": {
    slug: "arrival",
    src: "/artwork/arrival.jpg",
    alt: "Minimalist fog study across muted horizon",
    credit: "Frank Wilcox (American, 1887–1964)",
    license: "CMA CC0",
  },
  "dune-part-two": {
    slug: "dune-part-two",
    src: "/artwork/dune-part-two.jpg",
    alt: "Sculpted desert dunes cast in stark shadow",
    credit: "NASA Image Library",
    license: "PUBLIC DOMAIN",
  },
  "severance": {
    slug: "severance",
    src: "/artwork/severance.jpg",
    alt: "Symmetrical minimalist architectural corridor",
    credit: "Openverse / Wikimedia CC0",
    license: "CC0 / PD",
  },
  "andor": {
    slug: "andor",
    src: "/artwork/andor.jpg",
    alt: "Monumental architectural geometry and light",
    credit: "Hubert Robert (French, 1733–1808)",
    license: "CMA CC0",
  },
  "dark": {
    slug: "dark",
    src: "/artwork/dark.jpg",
    alt: "Dense pine forest obscured by cold morning fog",
    credit: "Openverse / Wikimedia CC0",
    license: "CC0 / PD",
  },
  "shogun": {
    slug: "shogun",
    src: "/artwork/shogun.jpg",
    alt: "Edo-period Japanese architectural painting",
    credit: "Nukina Kaioku (Japanese, 1778–1863)",
    license: "CMA CC0",
  },
  "disco-elysium": {
    slug: "disco-elysium",
    src: "/artwork/disco-elysium.jpg",
    alt: "Weathered harbor coast under low maritime fog",
    credit: "Openverse / Wikimedia CC0",
    license: "CC0 / PD",
  },
  "elden-ring": {
    slug: "elden-ring",
    src: "/artwork/elden-ring.jpg",
    alt: "Gothic stone arches and ruin study",
    credit: "Domenico Quaglio (German, 1787–1837)",
    license: "CMA CC0",
  },
  "hollow-knight": {
    slug: "hollow-knight",
    src: "/artwork/hollow-knight.jpg",
    alt: "Subterranean stone vault lit by quiet reflections",
    credit: "Hubert Robert (French, 1733–1808)",
    license: "CMA CC0",
  },
  "alan-wake-2": {
    slug: "alan-wake-2",
    src: "/artwork/alan-wake-2.jpg",
    alt: "Moonlit woodland framed in deep nocturnal shadow",
    credit: "Du Jin (Chinese, 1446–c. 1519)",
    license: "CMA CC0",
  },
  "piranesi": {
    slug: "piranesi",
    src: "/artwork/piranesi.jpg",
    alt: "Francesco Piranesi, Neoclassical architectural study",
    credit: "Francesco Piranesi (Italian, 1758–1810)",
    license: "CMA CC0",
  },
  "the-three-body-problem": {
    slug: "the-three-body-problem",
    src: "/artwork/the-three-body-problem.jpg",
    alt: "Deep-space observatory imagery of distant stars",
    credit: "NASA Image Library",
    license: "PUBLIC DOMAIN",
  },
  "pachinko": {
    slug: "pachinko",
    src: "/artwork/pachinko.jpg",
    alt: "Katsushika Hokusai, South Wind, Clear Sky (c. 1830)",
    credit: "Katsushika Hokusai (Japanese, 1760–1849)",
    license: "CMA CC0",
  },
  "the-left-hand-of-darkness": {
    slug: "the-left-hand-of-darkness",
    src: "/artwork/the-left-hand-of-darkness.jpg",
    alt: "Frozen mountain ridge in pale winter light",
    credit: "Adolphe Braun (French, 1812–1877)",
    license: "CMA CC0",
  },
  "blonde": {
    slug: "blonde",
    src: "/artwork/blonde.jpg",
    alt: "Claude Monet, The Red Kerchief (c. 1868–73)",
    credit: "Claude Monet (French, 1840–1926)",
    license: "CMA CC0",
  },
  "random-access-memories": {
    slug: "random-access-memories",
    src: "/artwork/random-access-memories.jpg",
    alt: "Modernist study of warmth, glow, and nocturnal energy",
    credit: "George Bellows (American, 1882–1925)",
    license: "CMA CC0",
  },
  "in-rainbows": {
    slug: "in-rainbows",
    src: "/artwork/in-rainbows.jpg",
    alt: "Luminous chromatic pastel study of color and warmth",
    credit: "Odilon Redon (French, 1840–1916)",
    license: "CMA CC0",
  },
  "selected-ambient-works-85-92": {
    slug: "selected-ambient-works-85-92",
    src: "/artwork/selected-ambient-works-85-92.jpg",
    alt: "Nocturnal blue ambient seascape study",
    credit: "James McNeill Whistler (American, 1834–1903)",
    license: "CMA CC0",
  },
};

export function getArtworkForSlug(slug: string): CuratedArtwork | undefined {
  return ARTWORK_MAP[slug];
}
