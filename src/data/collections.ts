import type { CuratedCollection } from "@/types/media";

export const CURATED_COLLECTIONS: CuratedCollection[] = [
  {
    id: "architectures-of-memory",
    title: "Architectures of Memory",
    subtitle: "Film · Series · Book · Game",
    description:
      "Spaces built to trap, edit, or preserve who we were—from endless flooded halls to rain-soaked office corridors.",
    curatorNote:
      "Each work treats architecture as an emotional instrument, blurring rooms with recollection.",
    accentHex: "#38BDF8",
    itemSlugs: [
      "blade-runner-2049",
      "severance",
      "piranesi",
      "disco-elysium",
    ],
  },
  {
    id: "neon-and-melancholy",
    title: "Neon & Melancholy",
    subtitle: "Anime · Film · Music · Game",
    description:
      "Late-night stories glowing under sodium lamps, crimson rain, and analog tape haze.",
    curatorNote:
      "Pair any two of these after midnight and you'll feel the same pulse of longing across mediums.",
    accentHex: "#F472B6",
    itemSlugs: [
      "cyberpunk-edgerunners",
      "in-the-mood-for-love",
      "blonde",
      "alan-wake-2",
    ],
  },
  {
    id: "mythic-worlds-quiet-wonder",
    title: "Mythic Worlds & Quiet Wonder",
    subtitle: "Anime · Manga · Game · Book",
    description:
      "Expansive realms rendered with patience—where silence between adventures carries as much weight as legend.",
    curatorNote:
      "Proof that worldbuilding shines brightest when it leaves room for curiosity and grief.",
    accentHex: "#E5B567",
    itemSlugs: [
      "frieren-beyond-journeys-end",
      "witch-hat-atelier",
      "elden-ring",
      "the-left-hand-of-darkness",
    ],
  },
];
