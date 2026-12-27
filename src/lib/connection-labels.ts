import type { SharedEntityKind } from "@/types/media";

interface RelationLabelSpec {
  outgoing: string;
  incoming: string;
  badgeCode: string;
  isSymmetric: boolean;
}

const VERIFIED_RELATION_LABELS: Record<string, RelationLabelSpec> = {
  adaptation_of: {
    outgoing: "Adaptation of",
    incoming: "Adapted into",
    badgeCode: "ADP",
    isSymmetric: false,
  },
  sequel_to: {
    outgoing: "Sequel to",
    incoming: "Followed by",
    badgeCode: "SEQ",
    isSymmetric: false,
  },
  prequel_to: {
    outgoing: "Prequel to",
    incoming: "Preceded by",
    badgeCode: "PRE",
    isSymmetric: false,
  },
  spinoff_of: {
    outgoing: "Spin-off of",
    incoming: "Spawned spin-off",
    badgeCode: "SPN",
    isSymmetric: false,
  },
  soundtrack_for: {
    outgoing: "Soundtrack for",
    incoming: "Official soundtrack",
    badgeCode: "OST",
    isSymmetric: false,
  },
  remake_of: {
    outgoing: "Remake of",
    incoming: "Remade as",
    badgeCode: "RMK",
    isSymmetric: false,
  },
  documented_influence: {
    outgoing: "Influenced by",
    incoming: "Documented influence on",
    badgeCode: "INF",
    isSymmetric: false,
  },
  same_universe: {
    outgoing: "Same universe",
    incoming: "Same universe",
    badgeCode: "UNI",
    isSymmetric: true,
  },
  shared_character: {
    outgoing: "Shared character",
    incoming: "Shared character",
    badgeCode: "CHR",
    isSymmetric: true,
  },
  companion_work: {
    outgoing: "Companion work",
    incoming: "Companion work",
    badgeCode: "CMP",
    isSymmetric: true,
  },
};

const EVIDENCE_TYPE_LABELS: Record<string, string> = {
  api_relation: "Registry API",
  wikidata_claim: "Wikidata",
  editorial_citation: "Editorial Citation",
  official_credit: "Official Credit",
};

const SHARED_ENTITY_LABELS: Record<
  SharedEntityKind,
  { label: string; badgeCode: string }
> = {
  franchise: { label: "Same Franchise", badgeCode: "FRN" },
  universe: { label: "Shared Universe", badgeCode: "UNI" },
  character: { label: "Shared Character", badgeCode: "CHR" },
  creator: { label: "Same Creator", badgeCode: "CRT" },
  organization: { label: "Same Studio / Publisher", badgeCode: "ORG" },
};

function titleCaseWords(raw: string): string {
  return raw
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function getVerifiedConnectionLabel(
  relationType: string,
  direction: "outgoing" | "incoming"
): { label: string; badgeCode: string; isSymmetric: boolean } {
  const key = relationType.trim().toLowerCase();
  const spec = VERIFIED_RELATION_LABELS[key];
  if (spec) {
    return {
      label: spec.isSymmetric ? spec.outgoing : spec[direction],
      badgeCode: spec.badgeCode,
      isSymmetric: spec.isSymmetric,
    };
  }
  return {
    label: titleCaseWords(relationType) || "Verified connection",
    badgeCode: "VER",
    isSymmetric: false,
  };
}

export function getEvidenceTypeLabel(evidenceType: string): string {
  const key = evidenceType.trim().toLowerCase();
  return EVIDENCE_TYPE_LABELS[key] ?? (titleCaseWords(evidenceType) || "Citation");
}

export function getSharedEntityKindLabel(kind: SharedEntityKind): {
  label: string;
  badgeCode: string;
} {
  return SHARED_ENTITY_LABELS[kind];
}

export function formatEntityDetail(detail?: string): string | undefined {
  if (!detail) return undefined;
  const formatted = titleCaseWords(detail);
  return formatted || undefined;
}

const EXTERNAL_PROVIDER_LABELS: Record<string, string> = {
  wikidata: "Wikidata",
  anilist: "AniList",
  musicbrainz: "MusicBrainz",
  tmdb: "TMDB",
  igdb: "IGDB",
  openlibrary: "Open Library",
  vndb: "VNDB",
  isbn: "ISBN",
  imdb: "IMDb",
  mal: "MyAnimeList",
};

export function getExternalProviderLabel(provider: string): string {
  const key = provider.trim().toLowerCase();
  return EXTERNAL_PROVIDER_LABELS[key] ?? (titleCaseWords(provider) || provider);
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const AI_SIMILARITY_LABELS: Record<
  string,
  { label: string; badgeCode: string }
> = {
  similar_themes: { label: "Similar Themes", badgeCode: "THM" },
  similar_atmosphere: { label: "Similar Atmosphere", badgeCode: "ATM" },
  similar_storytelling: { label: "Similar Storytelling", badgeCode: "STR" },
  character_archetypes: { label: "Character Archetypes", badgeCode: "ARC" },
  similar_worldbuilding: { label: "Similar Worldbuilding", badgeCode: "WLD" },
  narrative_parallels: { label: "Narrative Parallels", badgeCode: "NAR" },
};

const INTERNAL_SIGNAL_KEY_RE =
  /^(pipeline_run_id|run_id|model|prompt|internal|debug|embedding)/i;

export function getAiSimilarityLabel(similarityType: string): {
  label: string;
  badgeCode: string;
} {
  const key = similarityType.trim().toLowerCase();
  const spec = AI_SIMILARITY_LABELS[key];
  if (spec) return spec;
  return {
    label: titleCaseWords(similarityType) || "Thematic Similarity",
    badgeCode: "SIM",
  };
}

export function getConfidenceBand(confidenceScore: number): {
  label: "High Affinity" | "Strong Parallel" | "Exploratory Match";
  tier: "high" | "strong" | "moderate";
} {
  const score = Number.isFinite(confidenceScore) ? confidenceScore : 0;
  if (score >= 0.85) {
    return { label: "High Affinity", tier: "high" };
  }
  if (score >= 0.7) {
    return { label: "Strong Parallel", tier: "strong" };
  }
  return { label: "Exploratory Match", tier: "moderate" };
}

export function extractEvidenceSignals(
  signals: Record<string, unknown> | null | undefined,
  maxItems = 6
): string[] {
  if (!signals || typeof signals !== "object" || maxItems <= 0) {
    return [];
  }

  const seen = new Set<string>();
  const out: string[] = [];

  const pushSignal = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || out.length >= maxItems) return;
    const norm = trimmed.toLowerCase();
    if (seen.has(norm)) return;
    seen.add(norm);
    out.push(trimmed);
  };

  for (const [key, val] of Object.entries(signals)) {
    if (INTERNAL_SIGNAL_KEY_RE.test(key)) continue;
    if (typeof val === "string") {
      pushSignal(val);
    } else if (Array.isArray(val)) {
      for (const entry of val) {
        if (typeof entry === "string") {
          pushSignal(entry);
        }
        if (out.length >= maxItems) break;
      }
    }
    if (out.length >= maxItems) break;
  }

  return out;
}
